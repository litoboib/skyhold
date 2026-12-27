// Shrinks each model in art/custom (a GLB, such as one from Tripo or Meshy) into
// assets/packs/<name>.glb, and lists them in js/packs.js. These models are not packed into the
// game: the installable app (dist/app) and `npm start` load them as separate files, and the
// single-file build plays without them (those champions keep the usual body). Run after
// changing art/custom:
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 \
//     @gltf-transform/extensions@4
//   node scripts/packs.mjs
// or, for one file (the tests' model): node scripts/packs.mjs --one <in.glb> <out.glb>
// What it does to each model:
// - textures: only the colour texture is kept (the game's lighting does not use normal, roughness,
//   metal or occlusion maps), at most 1024 x 1024, as WebP;
// - animations: frames that a straight line between their neighbours would give are dropped,
//   and a bone's move or size that never changes is set on the bone instead of kept as a track;
// - shape: duplicate data removed, then quantized and compressed with meshopt, which the game's
//   loader unpacks (the same squeezing as the packed art in js/assets3d.js);
// - its triangle count is checked against the sizes in art/custom/README.md (a warning, not a stop).
import vm from 'node:vm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  dedup,
  meshopt,
  prune,
  quantize,
  resample,
  simplify,
  textureCompress,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { glbIO } from './glb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = path.join(root, 'art', 'custom'),
  out = path.join(root, 'assets', 'packs'),
  // Above this many triangles a model is heavier than any champion or boss should be.
  MOST_TRIS = 10000,
  // Above this many KB the download is heavy for one model.
  MOST_KB = 400,
  // A model with many moves is squeezed a little harder, to stay within MOST_KB: its picture's quality,
  // and how far a bone may stray from its move (a tenth of a degree).
  TIGHT = /** @type {Record<string, { quality: number, tolerance: number }>} */ ({
    'granary-troll': { quality: 72, tolerance: 1e-3 },
    'goblin-warchief': { quality: 68, tolerance: 2e-3 },
    'npc-enchanter-source': { quality: 74, tolerance: 1e-3 },
  }),
  // The widest a model's picture is kept: a goblin is small on the screen, and eight kinds of them
  // at 1024 would take most of a phone's room for pictures.
  WIDE = /** @type {Record<string, number>} */ ({
    ...{ goblin: 512, 'goblin-archer': 512, 'goblin-shaman': 512, 'goblin-knight': 512 },
    'goblin-warchief': 640,
    ...{
      'goblin-bow': 256,
      'goblin-dagger': 128,
      'goblin-sword': 256,
      'goblin-shield': 256,
      'goblin-powder': 512,
      'goblin-ruin': 512,
      'goblin-throne': 512,
      'goblin-greatbanner': 256,
      'goblin-drum': 256,
      'goblin-cleaver': 256,
      'goblin-horn': 128,
      'goblin-tent': 512,
      'goblin-loot': 256,
      'goblin-banner': 256,
      'goblin-campfire': 256,
      'goblin-barricade': 256,
    },
  }),
  // Moves a model lacks, taken from another with the same bones: [whose, which].
  BORROWS = /** @type {Record<string, [string, string][]>} */ ({
    'goblin-archer': [['goblin', 'Idle']],
    'goblin-knight': [['goblin', 'Idle']],
    'goblin-powder': [
      ['goblin', 'Idle'],
      ['goblin', 'Right_Hand_Sword_Slash'],
    ],
  }),
  // Animations a model brings that the game never plays, left out to keep the download small.
  UNUSED = /** @type {Record<string, string[]>} */ ({
    'granary-troll': [
      // (js/trollview.js has the moves he makes.)
      ...['Running', 'Slow_Orc_Walk', 'Female_Throwing_Stance_Charge', 'Shouting_Angrily'],
      ...['Simple_Kick', 'Skill_03'],
    ],
    // The goblin: a jump, a slow charged blow and a second way to stand.
    goblin: ['Basic_Jump', 'Charged_Slash', 'Idle_03'],
    'goblin-archer': ['Walk_Backward_with_Bow_inplace'],
    'goblin-shaman': ['Idle_8', 'mage_soell_cast_8'],
    'goblin-powder': [
      'Carry_Heavy_Object_Walk_inplace',
      'Male_Head_Down_Charge',
      'push_up_to_idle',
    ],
    'goblin-knight': ['Attack', 'Charged_Upward_Slash', 'Double_Combo_Attack'],
    // (js/warchiefview.js has the moves he makes.)
    'goblin-warchief': [
      ...['Axe_Breathe_and_Look_Around', 'Axe_Stance', 'Basic_Jump', 'Chair_Sit_Idle_M'],
      ...['Charged_Slash', 'Charged_Upward_Slash', 'Weapon_Combo_2'],
    ],
    'tank-meshy': ['Left_Slash', 'Walk_Backward_with_Sword_Shield'],
    // The Blacksmith at the smithy in Stonebridge (assets/packs/town-npc-blacksmith.glb) stands
    // and nods: idle and agree.
    'npc-blacksmith-source': ['wait'],
    // The Merchant by his goods cart on the Great Square stands and waves.
    'npc-merchant-source': ['Running', 'Walking', 'Wave_for_Help_4'],
    // The Enchanter before his shop stands and waves.
    'npc-enchanter-source': ['Running', 'Walking', 'Confused_Scratch', 'Dead', 'Funky_Walk'],
  });

const io = await glbIO();
// A bone's move or size that stays the same for a whole animation (most bones only turn) is
// set on the bone once instead, and its track left out: the same look, a smaller download.
// Only when every animation holds it at the same value, so switching clips changes nothing.
function still(doc) {
  const held = new Map();
  for (const a of doc.getRoot().listAnimations())
    for (const c of a.listChannels()) {
      const path = c.getTargetPath(),
        node = c.getTargetNode(),
        out = c.getSampler()?.getOutput();
      if (!node || !out || path === 'rotation' || path === 'weights') continue;
      const v = out.getArray(),
        k = v.length / out.getCount();
      let same = true;
      for (let i = k; i < v.length && same; i++) if (Math.abs(v[i] - v[i % k]) > 1e-5) same = false;
      const key = node.getName() + ' ' + path,
        first = Array.from(v.slice(0, k)),
        h = held.get(key) || { node, path, value: first, ok: true, channels: [] };
      h.ok = h.ok && same && first.every((x, i) => Math.abs(x - h.value[i]) <= 1e-5);
      h.channels.push(c);
      held.set(key, h);
    }
  for (const h of held.values()) {
    if (!h.ok) continue;
    if (h.path === 'translation') h.node.setTranslation(h.value);
    else h.node.setScale(h.value);
    for (const c of h.channels) {
      c.getSampler()?.dispose();
      c.dispose();
    }
  }
}
function trisOf(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) {
      const idx = p.getIndices();
      tris += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
    }
  return tris;
}
// Copies animation `name` of model `from` onto the bones of the same names in doc.
async function borrow(doc, from, name) {
  const other = await io.read(path.join(src, from + '.glb')),
    was = other
      .getRoot()
      .listAnimations()
      .find(a => a.getName() === name),
    bones = new Map(
      doc
        .getRoot()
        .listNodes()
        .map(n => [n.getName(), n]),
    ),
    buffer = doc.getRoot().listBuffers()[0],
    a = doc.createAnimation(name),
    copy = x => doc.createAccessor().setType(x.getType()).setArray(x.getArray().slice()).setNormalized(x.getNormalized()).setBuffer(buffer); // prettier-ignore
  for (const c of was.listChannels()) {
    const node = bones.get(c.getTargetNode()?.getName()),
      s = c.getSampler();
    if (!node || c.getTargetPath() === 'scale') continue;
    if (c.getTargetPath() === 'translation' && !/hips$/i.test(node.getName())) continue;
    const mine = doc.createAnimationSampler().setInterpolation(s.getInterpolation()).setInput(copy(s.getInput())).setOutput(copy(s.getOutput())); // prettier-ignore
    a.addSampler(mine).addChannel(
      doc.createAnimationChannel().setTargetNode(node).setTargetPath(c.getTargetPath()).setSampler(mine), // prettier-ignore
    );
  }
}
// One model, shrunk: the GLB to write and what it holds.
async function shrink(file) {
  const doc = await io.read(file),
    unused = UNUSED[path.basename(file, '.glb')] || [];
  for (const a of doc.getRoot().listAnimations()) if (unused.includes(a.getName())) a.dispose();
  for (const [from, name] of BORROWS[path.basename(file, '.glb')] || [])
    await borrow(doc, from, name);
  still(doc);
  // Only the colour texture is used: the others are dropped before anything is written.
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null);
    m.setOcclusionTexture(null);
    m.setMetallicRoughnessTexture(null);
    m.setEmissiveTexture(null);
  }
  // A model with more triangles than any should have is thinned to that many.
  const tight = TIGHT[path.basename(file, '.glb')],
    wide = WIDE[path.basename(file, '.glb')] ?? 1024,
    has = trisOf(doc),
    thin = has > MOST_TRIS && [
      simplify({ simplifier: MeshoptSimplifier, ratio: MOST_TRIS / has, error: 0.01 }),
    ];
  await doc.transform(
    prune(),
    dedup(),
    ...(thin || []),
    resample(tight ? { tolerance: tight.tolerance } : {}),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [wide, wide],
      quality: tight?.quality ?? 80,
    }),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  const glb = Buffer.from(await io.writeBinary(doc));
  return {
    glb,
    info: {
      kb: Math.round(glb.length / 1024),
      tris: Math.round(trisOf(doc)),
      rigged: doc.getRoot().listSkins().length > 0,
      clips: doc
        .getRoot()
        .listAnimations()
        .map(a => a.getName()),
    },
  };
}
const say = (name, i) => {
  console.log(
    `${name}: ${i.kb} KB, ${i.tris} triangles, ${i.rigged ? 'rigged' : 'not rigged'}` +
      (i.clips.length ? `, animations: ${i.clips.join(', ')}` : ''),
  );
  if (i.tris > MOST_TRIS) console.warn(`  ${name} has more triangles than the art guide's sizes`);
  if (i.kb > MOST_KB) console.warn(`  ${name} is a heavy download (over ${MOST_KB} KB)`);
};
if (process.argv[2] === '--one') {
  const [, , , from, to] = process.argv,
    { glb, info } = await shrink(path.resolve(from));
  fs.writeFileSync(path.resolve(to), glb);
  say(path.basename(to), info);
  process.exit(0);
}
fs.mkdirSync(out, { recursive: true });
// The originals (often tens of MB) are not kept in the project, only the shrunk copies: a
// model whose original is not here keeps its copy and its line in js/packs.js. To remove a
// model, delete assets/packs/<name>.glb and run this again.
const listed = fs.readFileSync(path.join(root, 'js', 'packs.js'), 'utf8'),
  before = vm.runInNewContext(
    '(' + listed.slice(listed.indexOf('PACKS = ') + 8, listed.lastIndexOf('}') + 1) + ')',
  ),
  list = /** @type {Record<string, any>} */ ({}),
  // (*-source.glb are the town's: scripts/townpacks.mjs, or --one for its people.)
  names = fs.existsSync(src) ? fs.readdirSync(src).filter(f => /(?<!-source)\.glb$/.test(f)) : [];
for (const f of fs.readdirSync(out).filter(f => f.endsWith('.glb'))) {
  const name = f.replace(/\.glb$/, '');
  if (!names.includes(f) && before[name]) list[name] = before[name];
}
for (const f of names) {
  const name = f.replace(/\.glb$/, '');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
    throw new Error(`${f}: name it in lower case with dashes, like warrior-tripo.glb`);
  const { glb, info } = await shrink(path.join(src, f));
  fs.writeFileSync(path.join(out, f), glb);
  list[name] = info;
  say(name, info);
}
const prettier = await import('prettier'),
  listFile = path.join(root, 'js', 'packs.js'),
  style = await prettier.resolveConfig(listFile);
fs.writeFileSync(
  listFile,
  await prettier.format(
    '// Generated by scripts/packs.mjs from art/custom. Do not edit by hand.\n' +
      '// Models loaded as separate files (assets/packs/<name>.glb), not packed into the game.\n' +
      '/** @type {Record<string, {kb: number, tris: number, rigged: boolean, clips: string[]}>} */\n' +
      `export const PACKS = ${JSON.stringify(list, null, 2)};\n`,
    { ...style, filepath: listFile },
  ),
);
const n = Object.keys(list).length;
console.log(`Wrote js/packs.js (${n} model${n === 1 ? '' : 's'})`);
