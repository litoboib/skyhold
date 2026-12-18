// Builds the game's figures from Quaternius' character packs (CC0; the full packs are on the
// repository's art-quaternius release) into art/quaternius-chars:
// - champions: a base body's head, hands, eyes and hair joined to an outfit, all on one skeleton;
// - monsters from the Bestiary;
// - animations from the Universal Animation Library, one small GLB per clip.
// The packs all share one skeleton, so every clip plays on every figure. Models keep only their
// colour textures (512 x 512 WebP), simplified to about TRIS triangles.
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4
//   node scripts/chars3d.mjs <folder with the packs unzipped>
// Then run scripts/pack3d.mjs.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  compactPrimitive,
  mergeDocuments,
  prune,
  resample,
  simplifyPrimitive,
  weld,
  dedup,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const BASE = 'Universal Base Characters[Standard]/Base Characters/Godot - UE/',
  HAIR = 'Universal Base Characters[Standard]/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/',
  OUTFIT = 'Modular Character Outfits - Fantasy[Standard]/Exports/glTF (Godot-Unreal)/Outfits/',
  BEAST = 'Bestiary - Dungeon Monsters Kit[Standard]/Exports/GLB (Godot-Unreal)/',
  UAL = {
    1: 'Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb',
    2: 'Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb',
  },
  TRIS = 2200;

// Figure name → what it is made of: a base body (only its head and hands are kept; the outfit is
// the rest), an outfit and hair; or a beast from the Bestiary.
export const FIGURES = {
  'male-peasant': {
    base: 'Superhero_Male_FullBody',
    outfit: 'Male_Peasant',
    hair: ['Hair_SimpleParted'],
  },
  'female-peasant': {
    base: 'Superhero_Female_FullBody',
    outfit: 'Female_Peasant',
    hair: ['Hair_Buns'],
  },
  // (the Ranger outfits are left out for now: about 280 KB each, mostly their boots, which
  // will not simplify)
  imp: { beast: 'Imp', drop: /Chains/ },
  puglin: { beast: 'Puglin' },
};
// Game clip name → [library, clip].
export const CLIPS = {
  idle: [1, 'Idle_Loop'],
  walk: [1, 'Walk_Loop'],
  run: [1, 'Jog_Fwd_Loop'],
  attack: [1, 'Sword_Attack'],
  shoot: [1, 'Spell_Simple_Shoot'],
  death: [1, 'Death01'],
};

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = process.argv[2],
  out = path.join(root, 'art', 'quaternius-chars');
if (!src) throw new Error('Give the folder the packs are unzipped in.');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'Textures'), { recursive: true });
fs.mkdirSync(path.join(out, 'Animations'), { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

// A .gltf whose files may be missing (some packs name normal maps that are not there): the
// missing ones are read as empty, which is fine since only colour textures are kept.
async function read(file) {
  if (file.endsWith('.glb')) return io.read(file);
  const json = JSON.parse(fs.readFileSync(file, 'utf8')),
    dir = path.dirname(file),
    resources = {};
  for (const r of [...(json.buffers || []), ...(json.images || [])])
    if (r.uri && !r.uri.startsWith('data:')) {
      const p = path.join(dir, decodeURIComponent(r.uri));
      resources[r.uri] = fs.existsSync(p) ? fs.readFileSync(p) : new Uint8Array([0]);
    }
  return io.readJSON({ json, resources });
}

// Everything in doc's other scenes (merged in from other files) moves onto the first scene's
// skeleton: each skin keeps its own bind pose but points at the first skeleton's bones by name.
function joinSkeletons(doc) {
  const [main, ...rest] = doc.getRoot().listScenes(),
    arm = main.listChildren()[0],
    bones = {};
  arm.traverse(n => (bones[n.getName()] = bones[n.getName()] || n));
  const skins = [];
  for (const n of arm.listChildren()) {
    const k = n.getSkin();
    if (k && !skins.includes(k)) {
      const same = skins.find(o => sameSkin(o, k));
      if (same) n.setSkin(same);
      else skins.push(k);
    }
  }
  for (const sc of rest) {
    for (const top of sc.listChildren())
      for (const n of top.listChildren()) {
        const skin = n.getSkin();
        if (!n.getMesh() || !skin) continue;
        const names = skin.listJoints().map(j => j.getName());
        skin.listJoints().forEach(j => skin.removeJoint(j));
        names.forEach(nm => skin.addJoint(bones[nm]));
        // a skin bound in the same pose as one already there is shared (one copy of the data)
        const same = skins.find(o => sameSkin(o, skin));
        if (same) n.setSkin(same);
        else skins.push(skin);
        arm.addChild(n);
      }
    // the merged files' own skeletons are no longer used
    for (const top of sc.listChildren()) {
      const old = [];
      top.traverse(n => old.push(n));
      old.forEach(n => n.dispose());
    }
    sc.dispose();
  }
}

// Each figure draws in few pieces: every part with the same material and skin becomes one mesh.
// The shirt (the outfit's _Body part) is kept apart as a part named MI_Shirt, so the game can
// colour it; eyes and eyebrows go (too small to see from the game's camera).
function joinParts(doc) {
  const r = doc.getRoot(),
    arm = r.listScenes()[0].listChildren()[0],
    groups = new Map();
  let shirt = null;
  for (const n of r.listNodes()) {
    const m = n.getMesh();
    if (!m) continue;
    if (/Eyes|Eyebrows/.test(n.getName())) {
      n.dispose();
      continue;
    }
    for (const p of m.listPrimitives()) {
      if (/_Body$/.test(n.getName()) && FIGURE_HAS_SHIRT.test(n.getName())) {
        shirt = shirt || p.getMaterial().clone().setName('MI_Shirt');
        p.setMaterial(shirt);
      }
      const key = p.getMaterial().getName() + '|' + r.listSkins().indexOf(n.getSkin());
      if (!groups.has(key)) groups.set(key, { mat: p.getMaterial(), skin: n.getSkin(), prims: [] });
      groups.get(key).prims.push(p);
    }
  }
  const buf = r.listBuffers()[0],
    olds = r.listNodes().filter(n => n.getMesh());
  for (const g of groups.values()) {
    const sems = ['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].filter(sm =>
        g.prims.every(p => p.getAttribute(sm)),
      ),
      out = {},
      idx = [];
    let base = 0;
    for (const sm of sems) out[sm] = [];
    for (const p of g.prims) {
      const n = p.getAttribute('POSITION').getCount();
      for (const sm of sems) {
        const a = p.getAttribute(sm);
        for (let i = 0; i < n; i++) out[sm].push(...a.getElement(i, []));
      }
      for (const i of p.getIndices().getArray()) idx.push(i + base);
      base += n;
    }
    const prim = doc.createPrimitive().setMaterial(g.mat);
    for (const sm of sems) {
      const a = doc
        .createAccessor()
        .setBuffer(buf)
        .setType(
          {
            POSITION: 'VEC3',
            NORMAL: 'VEC3',
            TEXCOORD_0: 'VEC2',
            JOINTS_0: 'VEC4',
            WEIGHTS_0: 'VEC4',
          }[sm],
        )
        .setArray(sm === 'JOINTS_0' ? new Uint16Array(out[sm]) : new Float32Array(out[sm]));
      prim.setAttribute(sm, a);
    }
    prim.setIndices(doc.createAccessor().setBuffer(buf).setArray(new Uint32Array(idx)));
    const node = doc
      .createNode(g.mat.getName())
      .setMesh(doc.createMesh(g.mat.getName()).addPrimitive(prim))
      .setSkin(g.skin);
    arm.addChild(node);
  }
  olds.forEach(n => n.dispose());
}
const FIGURE_HAS_SHIRT = /Peasant/;

// Whether two skins use the same bones in the same bind pose.
function sameSkin(a, b) {
  const ja = a.listJoints(),
    jb = b.listJoints(),
    ma = a.getInverseBindMatrices()?.getArray(),
    mb = b.getInverseBindMatrices()?.getArray();
  if (ja.length !== jb.length || ja.some((j, i) => j !== jb[i]) || !ma || !mb) return false;
  for (let i = 0; i < ma.length; i++) if (Math.abs(ma[i] - mb[i]) > 0.01) return false;
  return true;
}

// Fingers move with their hand: finger bones (40 of the 65) are taken out of every skin and the
// skeleton, which leaves much less to store and animate. Clips skip them too (scripts/pack3d.mjs).
export const FINGER = /^(index|middle|ring|pinky|thumb)_/;
function noFingers(doc) {
  const r = doc.getRoot(),
    done = new Set();
  for (const skin of r.listSkins()) {
    const joints = skin.listJoints(),
      keep = joints.filter(j => !FINGER.test(j.getName())),
      to = joints.map(j => {
        const n = j.getName();
        if (!FINGER.test(n)) return keep.indexOf(j);
        const hand = joints.find(h => h.getName() === (n.endsWith('_l') ? 'hand_l' : 'hand_r'));
        return keep.indexOf(/** @type {any} */ (hand));
      }),
      ibm = skin.getInverseBindMatrices(),
      old = ibm.getArray(),
      mats = new Float32Array(keep.length * 16);
    keep.forEach((j, i) =>
      mats.set(old.subarray(joints.indexOf(j) * 16, joints.indexOf(j) * 16 + 16), i * 16),
    );
    for (const n of r.listNodes())
      if (n.getSkin() === skin && n.getMesh())
        for (const p of n.getMesh().listPrimitives()) {
          const J = p.getAttribute('JOINTS_0');
          if (!J || done.has(J)) continue;
          done.add(J);
          const a = J.getArray();
          for (let i = 0; i < a.length; i++) a[i] = to[a[i]];
        }
    joints.forEach(j => skin.removeJoint(j));
    keep.forEach(j => skin.addJoint(j));
    skin.setInverseBindMatrices(
      doc.createAccessor().setType('MAT4').setArray(mats).setBuffer(ibm.getBuffer()),
    );
  }
  r.listNodes().forEach(n => FINGER.test(n.getName()) && n.dispose());
}

// Keeps only the triangles of mesh node n that move with the head (its face, ears and hair line)
// or a hand (palm and fingers): the outfit covers the rest, and leaves the hands bare.
function headAndHands(n) {
  const joints = n
      .getSkin()
      .listJoints()
      .map(j => j.getName()),
    keep = new Set(
      joints
        .map((nm, i) => (/^(Head|neck_01|hand_[lr])$/.test(nm) || FINGER.test(nm) ? i : -1))
        .filter(i => i >= 0),
    );
  for (const p of n.getMesh().listPrimitives()) {
    const J = p.getAttribute('JOINTS_0'),
      W = p.getAttribute('WEIGHTS_0'),
      idx = p.getIndices().getArray(),
      j = [],
      w = [],
      head = v => {
        J.getElement(v, j);
        W.getElement(v, w);
        let b = 0;
        for (let k = 1; k < 4; k++) if (w[k] > w[b]) b = k;
        return keep.has(j[b]);
      },
      kept = [];
    for (let i = 0; i < idx.length; i += 3)
      if (head(idx[i]) && head(idx[i + 1]) && head(idx[i + 2]))
        kept.push(idx[i], idx[i + 1], idx[i + 2]);
    p.getIndices().setArray(new Uint32Array(kept));
  }
}

const textures = new Map(); // texture file name → source path
for (const [name, f] of Object.entries(FIGURES)) {
  let doc;
  if (f.beast) {
    doc = await read(path.join(src, BEAST, f.beast + '.glb'));
    if (f.drop)
      doc
        .getRoot()
        .listNodes()
        .forEach(n => f.drop.test(n.getName()) && n.dispose());
  } else {
    doc = await read(path.join(src, BASE, f.base + '.gltf'));
    for (const n of doc.getRoot().listNodes())
      if (n.getMesh() && n.getSkin() && !/Eye/.test(n.getName())) {
        if (/Eyebrows/.test(n.getName())) continue;
        headAndHands(n);
      }
    for (const part of [path.join(OUTFIT, f.outfit), ...f.hair.map(h => path.join(HAIR, h))])
      mergeDocuments(doc, await read(path.join(src, part + '.gltf')));
    joinSkeletons(doc);
    if (f.drop)
      doc
        .getRoot()
        .listNodes()
        .forEach(n => f.drop.test(n.getName()) && n.dispose());
  }
  const r = doc.getRoot();
  noFingers(doc);
  // parts bound in the same pose share one skin (one copy of its data)
  const skins = [];
  for (const n of r.listNodes()) {
    const k = n.getSkin();
    if (!k || skins.includes(k)) continue;
    const same = skins.find(o => sameSkin(o, k));
    if (same) n.setSkin(same);
    else skins.push(k);
  }
  r.listAnimations().forEach(a => a.dispose());
  joinParts(doc);
  // Only colour textures (the game's simple lighting uses no others).
  for (const mat of r.listMaterials()) {
    mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
    mat.setEmissiveTexture(null);
  }
  r.listTextures().forEach(
    t => r.listMaterials().some(m => m.getBaseColorTexture() === t) || t.dispose(),
  );
  // Only what the game draws with: positions, normals, one set of texture coordinates, skin.
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives())
      for (const s of p.listSemantics())
        if (!['POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].includes(s))
          p.setAttribute(s, null);
  // no face shapes (the camera is far too high to see an expression)
  for (const m of r.listMeshes()) {
    m.setWeights([]);
    for (const p of m.listPrimitives()) p.listTargets().forEach(t => t.dispose());
  }
  await doc.transform(prune(), dedup(), weld());
  let tris = 0;
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  const ratio = Math.min(1, TRIS / tris);
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives())
      if (ratio < 1) {
        simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.08 });
        compactPrimitive(p);
      }
  for (const t of r.listTextures()) {
    if (!r.listMaterials().some(m => m.getBaseColorTexture() === t)) {
      t.dispose();
      continue;
    }
    const file = (path.basename(t.getURI() || t.getName()) || name).replace(/\.png$/, '') + '.webp';
    textures.set(file, t.getImage());
    t.setImage(new Uint8Array([0])).setURI('Textures/' + file);
  }
  await doc.transform(prune());
  r.listBuffers().forEach((b, i) => i && b.dispose());
  r.listAccessors().forEach(a => a.setBuffer(r.listBuffers()[0]));
  fs.writeFileSync(path.join(out, name + '.glb'), await glbWithUris(doc));
  let after = 0;
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives()) after += p.getIndices().getCount() / 3;
  console.log(`${name}: ${tris} → ${after} triangles`);
}
for (const [file, img] of textures)
  await sharp(Buffer.from(img))
    .resize(512, 512)
    .webp({ quality: 82 })
    .toFile(path.join(out, 'Textures', file));

// One GLB per clip: the skeleton and that one animation.
for (const lib of new Set(Object.values(CLIPS).map(c => c[0]))) {
  for (const [name, [l, clip]] of Object.entries(CLIPS)) {
    if (l !== lib) continue;
    const doc = await io.read(path.join(src, UAL[lib])),
      r = doc.getRoot();
    for (const a of r.listAnimations())
      if (a.getName() !== clip) {
        a.listChannels().forEach(c => c.dispose());
        a.listSamplers().forEach(x => x.dispose());
        a.dispose();
      }
    if (!r.listAnimations().length) throw new Error('No clip ' + clip);
    r.listNodes().forEach(n => n.setMesh(null).setSkin(null));
    r.listMeshes().forEach(m => m.dispose());
    r.listSkins().forEach(s => s.dispose());
    r.listMaterials().forEach(m => m.dispose());
    await doc.transform(prune({ keepLeaves: true }), resample());
    fs.writeFileSync(path.join(out, 'Animations', name + '.glb'), await io.writeBinary(doc));
  }
}
fs.copyFileSync(
  path.join(src, BEAST, '..', '..', 'License_Standard.txt'),
  path.join(out, 'License.txt'),
);
console.log(
  `${Object.keys(FIGURES).length} figures, ${textures.size} textures, ${Object.keys(CLIPS).length} clips in art/quaternius-chars`,
);

// A GLB whose images point at files in Textures/ instead of holding the pictures.
async function glbWithUris(doc) {
  const uris = doc
      .getRoot()
      .listTextures()
      .map(t => t.getURI()),
    glb = Buffer.from(await io.writeBinary(doc)),
    jl = glb.readUInt32LE(12),
    json = JSON.parse(glb.subarray(20, 20 + jl).toString());
  json.images = (json.images || []).map((im, i) => {
    delete im.bufferView;
    delete im.mimeType;
    return { ...im, uri: uris[i] };
  });
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const bin = glb.subarray(20 + jl),
    head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + js.length + bin.length, 8);
  head.writeUInt32LE(js.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, js, bin]);
}
