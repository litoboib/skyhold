// Makes the game's copies of the town models used in Stonebridge's Great Square district
// (js/stonebridgeplaces.js): lighter than the grey box's (fewer triangles, smaller pictures) so a
// phone can draw the square, written to assets/packs/town-<name>.glb. Like the champions' own
// models (scripts/packs.mjs), the installable app downloads them and the single-file game goes
// without (it draws grey shapes in their places). Run after changing a model or the layout:
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 \
//     @gltf-transform/extensions@4
//   node scripts/townpacks.mjs            (or only some: node scripts/townpacks.mjs bench lamp)
// Each model keeps its own size and position (the places in js/stonebridgeplaces.js are for the
// grey box's copy), its colour picture, and the picture of its windows lit up for the evening
// (scripts/townwindows.mjs).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  dedup,
  dequantize,
  meshopt,
  prune,
  quantize,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { glbIO } from './glb.mjs';
import { windowGlow } from './townwindows.mjs';
import { PLACES } from '../js/stonebridgeplaces.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = path.join(root, 'tools', 'greybox'),
  out = path.join(root, 'assets', 'packs'),
  // Triangles and picture size for each kind of model: buildings are big on screen and seen
  // close, so they keep more; props are small. (ART_DIRECTION.md, section 9: a phone's whole
  // view should stay under about 150,000 triangles.) off: how far a corner may move, as a share
  // of the model's size; too far, and thin things such as hanging signs fold up. A model that
  // cannot reach its number of triangles within that keeps more.
  SIZE = {
    building: { tris: 8000, px: 1024, off: 0.014 },
    house: { tris: 3600, px: 1024, off: 0.01 },
    prop: { tris: 2000, px: 512, off: 0.03 },
    // The wooden post and the fence: a dozen of each about the town, a few sticks of wood.
    sticks: { tris: 1100, px: 512, off: 0.03 },
    // Thin or small, and never more than a finger wide on the screen: a quarter of the picture will do.
    small: { tris: 1100, px: 256, off: 0.03 },
    // The same, with loaves and apples to keep round.
    baskets: { tris: 2000, px: 256, off: 0.03 },
    // A bridge carved a finger deep: most of its shape is that.
    carved: { tris: 3000, px: 256, off: 0.004 },
    // Knee-high at most, and dozens of them in view at once.
    stone: { tris: 120, px: 256, off: 0.1 },
    // Already as light as they should be (scripts/bake3d.py).
    // (Half the picture from 26 December 2026: at the town's camera nobody sees the difference, and
    // each takes a quarter of the graphics memory.)
    baked: { tris: 4000, px: 512, off: 0.01 },
    stall: { tris: 3200, px: 512, off: 0.016 },
    // Dark iron cut into hundreds of small pieces: nobody sees its picture slip, so its seams may
    // be joined over.
    lamp: { tris: 2000, px: 512, off: 0.03, seams: true },
    stair: { tris: 5000, px: 1024, off: 0.008 },
  },
  kindOf = n =>
    /^house-/.test(n)
      ? 'house'
      : /^market-stall/.test(n)
        ? 'stall'
        : n === 'lamp'
          ? 'lamp'
          : /^stair-grand/.test(n)
            ? 'stair'
            : /^(tree-|terrace-wall|stair-small)/.test(n)
              ? 'baked'
              : /^(bench|notice-board|flower-box|crystal-lamp|trough|cat-bench|wood-shed|goods-cart|rowing-boat|rose-gate)/.test(
                    n,
                  )
                ? 'prop'
                : /^(pennants|flower-bush)/.test(n)
                  ? 'sticks'
                  : /^(broken-fence|picket|wall-lamp|lantern-post|barrel|potted-shrub|sign-|sack|ladder|flat-rock|tall-rock|mooring-post)/.test(
                        n,
                      )
                    ? 'small'
                    : n === 'mossy-stone'
                      ? 'stone'
                      : n === 'baskets'
                        ? n
                        : n === 'milestone'
                          ? 'carved'
                          : 'building';

// The largest a file may be: a little under the app's limit (tests/budget.test.js: 400 KB).
const LIMIT = 390 * 1024;

await MeshoptSimplifier.ready;
// Meshy's and Tripo's models are cut into many pieces along their picture's seams, and their
// lighting directions (normals) are split at every edge too. Left in, those splits stop the
// simplifier long before its target, and pushing it past them scrambles the picture: stripes on
// Tripo's models, black shards on Meshy's. So the normals are taken off first, the corners that
// then match are joined, and the simplifier weighs how far the picture would slip (UV_WEIGHT) as
// well as how far the shape would move. The normals are worked out again at the end.
const UV_WEIGHT = 1.5,
  CREASE = Math.cos((48 * Math.PI) / 180);
function shrink(prim, want, error, seams) {
  const pos = prim.getAttribute('POSITION'),
    uv = prim.getAttribute('TEXCOORD_0'),
    n = pos.getCount(),
    P = new Float32Array(n * 3),
    U = new Float32Array(n * 2),
    el = [];
  for (let i = 0; i < n; i++) {
    P.set(pos.getElement(i, el).slice(0, 3), i * 3);
    U.set(uv.getElement(i, el).slice(0, 2), i * 2);
  }
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(prim.getIndices().getArray()),
    P,
    3,
    U,
    2,
    [UV_WEIGHT, UV_WEIGHT],
    null,
    want * 3,
    error,
    seams ? ['Prune', 'Permissive'] : ['Prune'],
  );
  prim.getIndices().setArray(idx);
}
// A lighting direction for each corner: the mean of the faces that meet there, leaving out those
// more than a crease away, so walls stay flat and domes stay round. No corner is split for it.
function relight(doc, prim) {
  const pos = prim.getAttribute('POSITION'),
    idx = prim.getIndices().getArray(),
    n = pos.getCount(),
    at = [...Array(n)].map((_, i) => pos.getElement(i, [])),
    key = at.map(p => p.map(v => v.toFixed(5)).join()),
    faces = [],
    byPlace = new Map(),
    own = [...Array(n)].map(() => [0, 0, 0]),
    unit = v => {
      const l = Math.hypot(...v) || 1;
      return v.map(x => x / l);
    };
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [at[idx[i]], at[idx[i + 1]], at[idx[i + 2]]],
      u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      // As long as the face is large, so big faces count for more.
      f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      face = { f, u: unit(f) };
    faces.push(face);
    for (let k = 0; k < 3; k++) {
      const v = idx[i + k];
      f.forEach((x, j) => (own[v][j] += x));
      if (!byPlace.has(key[v])) byPlace.set(key[v], []);
      byPlace.get(key[v]).push(face);
    }
  }
  const out = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    const mine = unit(own[v]),
      sum = [0, 0, 0];
    for (const face of byPlace.get(key[v]) || [])
      if (face.u[0] * mine[0] + face.u[1] * mine[1] + face.u[2] * mine[2] > CREASE)
        face.f.forEach((x, j) => (sum[j] += x));
    out.set(sum.some(Boolean) ? unit(sum) : mine, v * 3);
  }
  prim.setAttribute(
    'NORMAL',
    doc.createAccessor().setType('VEC3').setArray(out).setBuffer(doc.getRoot().listBuffers()[0]),
  );
}
await MeshoptDecoder.ready;
// The grey box's models are already squeezed with meshopt: reading them needs its decoder.
const io = (await glbIO()).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(out, { recursive: true });
const names = Object.keys(PLACES.models).filter(
  n => process.argv.length < 3 || process.argv.includes(n),
);
let total = 0;
for (const name of names) {
  const size = SIZE[kindOf(name)],
    file0 = path.join(src, name + '.glb');
  const doc = await io.read(file0);
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null);
    m.setOcclusionTexture(null);
    m.setMetallicRoughnessTexture(null);
    m.setEmissiveTexture(null);
  }
  let tris = 0;
  const count = () => {
    tris = 0;
    for (const mesh of doc.getRoot().listMeshes())
      for (const p of mesh.listPrimitives()) {
        const idx = p.getIndices();
        tris += (idx ? idx.getCount() : p.getAttribute('POSITION').getCount()) / 3;
      }
    return tris;
  };
  const before = count();
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives())
      for (const a of ['NORMAL', 'TANGENT', 'TEXCOORD_1', 'COLOR_0']) p.setAttribute(a, null);
  await doc.transform(prune(), dedup(), dequantize(), weld());
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) {
      if (before > size.tris)
        shrink(p, size.tris * (p.getIndices().getCount() / 3 / before), size.off, size.seams);
      relight(doc, p);
    }
  const after = count(),
    glow = await windowGlow(doc, name);
  if (glow)
    doc
      .getRoot()
      .listMaterials()[0]
      .setEmissiveTexture(doc.createTexture('glow').setImage(glow.image).setMimeType('image/webp'))
      .setEmissiveFactor([1, 1, 1]);
  await doc.transform(prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  // The picture, as large as it may be and still keep the file within the app's limit for one
  // model (tests/budget.test.js: 400 KB), with a little room.
  const shape = await io.writeBinary(doc);
  let glb = null,
    side = 0;
  for (const px of [size.px, 768, 512, 384]) {
    if (px > size.px) continue;
    const pic = await io.readBinary(shape);
    await pic.transform(
      textureCompress({
        encoder: sharp,
        targetFormat: 'webp',
        resize: [px, px],
        quality: 78,
        slots: /^baseColorTexture$/,
      }),
    );
    glb = Buffer.from(await io.writeBinary(pic));
    side = px;
    if (glb.length <= LIMIT) break;
  }
  if (glb.length > LIMIT) throw new Error(name + ': over the size limit');
  const file = path.join(out, 'town-' + name + '.glb');
  fs.writeFileSync(file, glb);
  total += glb.length;
  console.log(
    `town-${name}: ${Math.round(before)} -> ${Math.round(after)} triangles, ${Math.round(glb.length / 1024)} KB, picture ${side}${glow ? `, windows ${(glow.share * 100).toFixed(2)}% (${Math.round(glow.image.length / 1024)} KB)` : ''}`,
  );
}
console.log(`${names.length} town models, ${Math.round(total / 1024)} KB in all`);
