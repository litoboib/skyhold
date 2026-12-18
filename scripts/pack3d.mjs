// Packs the 3D art in art/ into js/assets3d.js, so the game (and its single-file build) carries
// it with no files beside it. Run after changing art/:
//   npm i --no-save three@0.170.0 sharp meshoptimizer @gltf-transform/core@4 \
//     @gltf-transform/functions@4 @gltf-transform/extensions@4
//   node scripts/pack3d.mjs
// Everything is squeezed to keep the download small:
// - models are quantized (positions, normals and weights as small integers; three.js reads
//   them as they are, and town3d.js turns kit pieces back into floats before moving them), then
//   compressed with meshopt (the loader unpacks them with the MeshoptDecoder bundled in three.min.js);
// - character skins become WebP (quality 90, which looks the same in the game);
// - animation clips keep only rotations and the hips' position, as 16-bit integers in base64.
// Kit pieces the game never builds with (KIT_SKIP) are left out.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  art = p => path.join(root, 'art', p),
  b64 = f => fs.readFileSync(f).toString('base64'),
  png = f => 'data:image/png;base64,' + b64(f),
  webp = async f =>
    'data:image/webp;base64,' +
    (await sharp(f).webp({ quality: 90 }).toBuffer()).toString('base64');

const KIT_SKIP = new Set([
  'barrels',
  'battlement-corner-outer',
  'floor',
  'ladder',
  'pulley',
  'roof-edge',
  'roof-high-side-corner',
  'wall-detail',
  'wood-floor',
]);

// A GLB's two chunks: its JSON and its binary data.
const glbJson = b => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
function glbWrite(json, bin) {
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + js.length + bin.length, 8);
  head.writeUInt32LE(js.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, js, bin]);
}
// Quantizes a model. Textures stay outside it, named as before (the game maps the names to
// A3D.tex), so the packed models do not each carry their own copy.
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
await MeshoptEncoder.ready;
async function squeeze(file) {
  const raw = fs.readFileSync(file),
    uris = (glbJson(raw).images || []).map(i => i.uri),
    doc = await io.read(file);
  // One quantization for the whole model, so parts bound to one skeleton can share its skin.
  await doc.transform(
    quantize({ quantizationVolume: 'scene', quantizeNormal: 8 }),
    dedup({ keepUniqueNames: true }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  doc
    .getRoot()
    .listTextures()
    .forEach(t => t.setImage(new Uint8Array([0])));
  const out = Buffer.from(await io.writeBinary(doc)),
    json = glbJson(out);
  (json.images || []).forEach((im, i) => {
    delete im.bufferView;
    delete im.mimeType;
    im.uri = uris[i];
  });
  return glbWrite(json, out.subarray(20 + out.readUInt32LE(12)));
}
async function glbs(dir) {
  const files = fs
    .readdirSync(art(dir))
    .filter(f => f.endsWith('.glb') && !KIT_SKIP.has(f.replace('.glb', '')))
    .sort();
  const out = {};
  for (const f of files)
    out[f.replace(/^character-|\.glb$/g, '')] = (await squeeze(art(path.join(dir, f)))).toString(
      'base64',
    );
  return out;
}

// Numbers as 16-bit integers (v × scale), in base64: times in milliseconds, rotations × 32767,
// positions in millimetres. town3d.js reads them back with the same scales.
const i16 = (a, k) =>
  Buffer.from(Int16Array.from(a, v => Math.round(v * k)).buffer).toString('base64');
function clips(file) {
  const b = fs.readFileSync(file);
  return new Promise((ok, no) =>
    new GLTFLoader().parse(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
      '',
      g => {
        const a = g.animations.find(c => !/Pose/.test(c.name));
        ok({
          d: Math.round(a.duration * 1000) / 1000,
          t: a.tracks
            .filter(t => /quaternion$/.test(t.name) || /^(Hips|pelvis)\.position$/.test(t.name))
            // (Quaternius' figures have no finger bones or bone tips: scripts/chars3d.mjs)
            .filter(t => !/^(index|middle|ring|pinky|thumb)_|_leaf_/.test(t.name))
            .map(t => [
              t.name,
              i16(t.times, 1000),
              i16(t.values, /quaternion$/.test(t.name) ? 32767 : 1000),
            ]),
        });
      },
      no,
    ),
  );
}

// The village pieces (Quaternius, made small by scripts/village3d.mjs) join the kit as 'v:Name',
// and their WebP colour textures join the kit's textures.
const village = fs.existsSync(art('quaternius-village'))
  ? Object.fromEntries(
      Object.entries(await glbs('quaternius-village')).map(([n, v]) => ['v:' + n, v]),
    )
  : {};
// The room furniture (Quaternius' props, made small by scripts/props3d.mjs) joins as 'p:Name'.
const props = fs.existsSync(art('quaternius-props'))
  ? Object.fromEntries(
      Object.entries(await glbs('quaternius-props')).map(([n, v]) => ['p:' + n, v]),
    )
  : {};
// WebP textures in an art folder, keyed 'Textures/<file>' as the models name them.
function webps(dir) {
  return fs.existsSync(art(dir))
    ? Object.fromEntries(
        fs
          .readdirSync(art(dir))
          .map(f => ['Textures/' + f, 'data:image/webp;base64,' + b64(art(dir + '/' + f))]),
      )
    : {};
}
const A3D = {
  kit: { ...(await glbs('kenney-fantasy')), ...village, ...props },
  tex: {
    ...Object.fromEntries(
      fs
        .readdirSync(art('kenney-fantasy/Textures'))
        .map(f => ['Textures/' + f, png(art('kenney-fantasy/Textures/' + f))]),
    ),
    ...webps('quaternius-village/Textures'),
    ...webps('quaternius-props/Textures'),
    ...webps('quaternius-chars/Textures'),
  },
  // Kenney's figures by build (large, medium, ...), Quaternius' as 'q-<name>' (scripts/chars3d.mjs)
  chars: {
    ...(await glbs('kenney-characters/Models')),
    ...(fs.existsSync(art('quaternius-chars'))
      ? Object.fromEntries(
          Object.entries(await glbs('quaternius-chars')).map(([n, v]) => ['q-' + n, v]),
        )
      : {}),
  },
  skins: Object.fromEntries(
    await Promise.all(
      fs
        .readdirSync(art('kenney-characters/Skins'))
        .map(async f => [f.replace('.png', ''), await webp(art('kenney-characters/Skins/' + f))]),
    ),
  ),
  clips: {},
  // Models for single champions (scripts/custom3d.mjs makes these from an uploaded model).
  custom: fs.existsSync(art('custom'))
    ? Object.fromEntries(
        fs
          .readdirSync(art('custom'))
          .filter(f => f.endsWith('.json') || f.endsWith('.glb'))
          .map(f =>
            f.endsWith('.glb')
              ? [f.replace('.glb', ''), { glb: b64(art('custom/' + f)) }]
              : [f.replace('.json', ''), JSON.parse(fs.readFileSync(art('custom/' + f)))],
          ),
      )
    : {},
};
for (const f of fs.readdirSync(art('kenney-characters/Animations')))
  A3D.clips[f.replace('.glb', '')] = await clips(art('kenney-characters/Animations/' + f));
// Quaternius' clips (for the 'q-' figures, whose skeleton they share) as 'q-<name>'.
if (fs.existsSync(art('quaternius-chars/Animations')))
  for (const f of fs.readdirSync(art('quaternius-chars/Animations')))
    A3D.clips['q-' + f.replace('.glb', '')] = await clips(art('quaternius-chars/Animations/' + f));

const out =
  '// Generated by scripts/pack3d.mjs from art/ (Kenney and Quaternius, CC0, and art/custom). Do not edit by hand.\n' +
  'const A3D = ' +
  JSON.stringify(A3D) +
  ';\n';
fs.writeFileSync(path.join(root, 'js', 'assets3d.js'), out);
console.log(`Wrote js/assets3d.js (${(out.length / 1024).toFixed(0)} KB)`);
