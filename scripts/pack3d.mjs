// Packs the 3D art in art/ into js/assets3d.js, so the game (and its single-file build) carries
// it with no files beside it. Run after changing art/:
//   npm i --no-save three@0.170.0 sharp meshoptimizer @gltf-transform/core@4 \
//     @gltf-transform/functions@4 @gltf-transform/extensions@4
//   node scripts/pack3d.mjs
// Everything is squeezed to keep the download small:
// - models are quantized (positions, normals and weights as small integers; three.js reads
//   them as they are, and town3dart.js turns kit pieces back into floats before moving them), then
//   compressed with meshopt (the loader unpacks them with the MeshoptDecoder bundled in three.min.js);
// - character skins become WebP (quality 90, which looks the same in the game), and the kit's
//   textures WebP that loses nothing;
// - animation clips keep only rotations and the hips' position, as 16-bit integers in base64.
// Kit pieces the game never builds with (KIT_SKIP) are left out.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { dedup, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { glbBin, glbIO, glbJson, glbWrite } from './glb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  art = p => path.join(root, 'art', p),
  b64 = f => fs.readFileSync(f).toString('base64'),
  // The kit's small PNG textures as WebP that loses nothing (every pixel the same, the colour under
  // see-through ones too): a tenth smaller. They keep their .png names, which the models ask for.
  png = async f =>
    'data:image/webp;base64,' +
    (await sharp(f).webp({ lossless: true, effort: 6, exact: true }).toBuffer()).toString('base64'),
  webp = async f =>
    'data:image/webp;base64,' +
    (await sharp(f).webp({ quality: 90 }).toBuffer()).toString('base64');

const KIT_SKIP = new Set(
  (
    'barrels battlement battlement-corner-outer column-wood detail-barrel detail-crate ' +
    'detail-crate-ropes detail-crate-small fence-wood floor ladder overhang pulley roof-edge ' +
    'roof-high-side-corner structure-pole structure-poles structure-wall-cross tower tower-base ' +
    'tower-edge tower-paint tower-top tree-shrub wall-detail wall-fortified-gate ' +
    'wall-fortified-window wood-floor'
  ).split(' '),
);
// Textures only those pieces use.
const TEX_SKIP = ['barrel.png', 'cobblestonePainted.png', 'fence.png', 'water.png'];

// Quantizes a model. Textures stay outside it, named as before (the game maps the names to
// A3D.tex), so the packed models do not each carry their own copy.
const io = await glbIO();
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
  return glbWrite(json, glbBin(out));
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
// positions in millimetres. town3dart.js reads them back with the same scales.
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
            // (Kenney's figures fall by HipsCtrl: without its place the dead lie in the air)
            .filter(
              t =>
                /quaternion$/.test(t.name) ||
                /^(Hips|pelvis)\.position$/.test(t.name) ||
                (t.name === 'HipsCtrl.position' && path.basename(file) === 'death.glb'),
            )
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

// Quaternius' art is not kept in the repository (its licence lets a game use it, not hand the
// files on): it is made here from the packs by `npm run art -- <folder>`. Without it, stop: a
// game file packed now would lose the figures and the furniture.
for (const dir of ['quaternius-props', 'quaternius-chars'])
  if (!fs.existsSync(art(dir + '/Textures')))
    throw new Error(
      `art/${dir} is not here: download the packs from quaternius.com and run "npm run art -- <folder>" (README: 3D art)`,
    );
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
  kit: { ...(await glbs('kenney-fantasy')), ...props },
  tex: {
    ...Object.fromEntries(
      await Promise.all(
        fs
          .readdirSync(art('kenney-fantasy/Textures'))
          .filter(f => !TEX_SKIP.includes(f))
          .map(async f => ['Textures/' + f, await png(art('kenney-fantasy/Textures/' + f))]),
      ),
    ),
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
  // Shapes for single champions made by scripts/custom3d.mjs (small: positions only). Full
  // models (GLB files in art/custom) are not packed here: scripts/packs.mjs keeps them as files
  // of their own, which the installable app downloads.
  custom: fs.existsSync(art('custom'))
    ? Object.fromEntries(
        fs
          .readdirSync(art('custom'))
          .filter(f => f.endsWith('.json'))
          .map(f => [f.replace('.json', ''), JSON.parse(fs.readFileSync(art('custom/' + f)))]),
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
  '// Generated by scripts/pack3d.mjs from art/ (Kenney, CC0; Quaternius, its own licence: art/quaternius-chars/License.txt; and art/custom). Do not edit by hand.\n' +
  'const A3D = ' +
  JSON.stringify(A3D) +
  ';\n';
fs.writeFileSync(path.join(root, 'js', 'assets3d.js'), out);
console.log(`Wrote js/assets3d.js (${(out.length / 1024).toFixed(0)} KB)`);
