// Makes the game's copies of the town models used in Stonebridge's Great Square district
// (js/stonebridgeplaces.js): lighter than the grey box's (fewer triangles, smaller pictures) so a
// phone can draw the square, written to assets/packs/town-<name>.glb. Like the champions' own
// models (scripts/packs.mjs), the installable app downloads them and the single-file game goes
// without (it draws grey shapes in their places). Run after changing a model or the layout:
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 \
//     @gltf-transform/extensions@4
//   node scripts/townpacks.mjs
// Each model keeps its own size and position (the places in js/stonebridgeplaces.js are for the
// grey box's copy), and only its colour picture.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  dedup,
  meshopt,
  prune,
  quantize,
  simplify,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { glbIO } from './glb.mjs';
import { PLACES } from '../js/stonebridgeplaces.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = path.join(root, 'tools', 'greybox'),
  out = path.join(root, 'assets', 'packs'),
  // Triangles and picture size for each kind of model: buildings are big on screen and seen
  // close, so they keep more; props are small. (ART_DIRECTION.md, section 9: a phone's whole
  // view should stay under about 150,000 triangles.)
  SIZE = {
    building: { tris: 8000, px: 1024 },
    house: { tris: 2500, px: 1024 },
    prop: { tris: 2000, px: 512 },
    stair: { tris: 5000, px: 1024 },
  },
  kindOf = n =>
    /^house-/.test(n)
      ? 'house'
      : /^stair-grand/.test(n)
        ? 'stair'
        : /^(bench|lamp|market-stall|tree-|notice-board|terrace-wall|stair-small)/.test(n)
          ? 'prop'
          : 'building';

await MeshoptSimplifier.ready;
// Meshy's and Tripo's models are cut into many pieces along their picture's seams. The
// simplifier leaves seams alone, so some models stop above their target (the tavern at 22,000
// triangles). Letting it close them over seams ('Permissive') reaches every target, but it
// scrambles the picture of a model cut into hundreds of tiny pieces, which Tripo's are: their
// stalls and walls came out as stripes. So each model is first made the careful way, and only
// one that would then break the size limit for a file is made the permissive way.
const permissive = {
  ...MeshoptSimplifier,
  simplify: (idx, pos, stride, target, error, flags = []) =>
    MeshoptSimplifier.simplify(idx, pos, stride, target, error, [...flags, 'Permissive']),
};
await MeshoptDecoder.ready;
// The grey box's models are already squeezed with meshopt: reading them needs its decoder.
const io = (await glbIO()).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(out, { recursive: true });
let total = 0;
for (const name of Object.keys(PLACES.models)) {
  const size = SIZE[kindOf(name)],
    file0 = path.join(src, name + '.glb');
  let doc = await io.read(file0);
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
  await doc.transform(prune(), dedup(), weld());
  const base = await io.writeBinary(doc);
  // The picture, as large as it may be and still keep the file within the app's limit for one
  // model (tests/budget.test.js: 400 KB), with a little room.
  const make = async simplifier => {
    const copy = await io.readBinary(base);
    if (before > size.tris)
      await copy.transform(simplify({ simplifier, ratio: size.tris / before, error: 0.06 }));
    await copy.transform(prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
    const shape = await io.writeBinary(copy);
    for (const px of [size.px, 768, 512, 384]) {
      if (px > size.px) continue;
      const pic = await io.readBinary(shape);
      await pic.transform(
        textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [px, px], quality: 78 }),
      );
      const glb = Buffer.from(await io.writeBinary(pic));
      if (glb.length <= 380 * 1024) return { glb, doc: pic };
    }
    return null;
  };
  let made = await make(MeshoptSimplifier),
    way = 'careful';
  if (!made) {
    made = await make(permissive);
    way = 'permissive';
  }
  if (!made) throw new Error(name + ': over the size limit even made the permissive way');
  const glb = made.glb;
  doc = made.doc;
  const file = path.join(out, 'town-' + name + '.glb');
  fs.writeFileSync(file, glb);
  total += glb.length;
  console.log(
    `town-${name}: ${Math.round(before)} -> ${Math.round(count())} triangles, ${Math.round(glb.length / 1024)} KB, ${way}`,
  );
}
console.log(
  `${Object.keys(PLACES.models).length} town models, ${Math.round(total / 1024)} KB in all`,
);
