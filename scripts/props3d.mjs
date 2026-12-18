// Takes the furniture the rooms are furnished with, and the weapons champions hold, from Quaternius' Fantasy Props MegaKit (CC0;
// the full pack is on the repository's art-quaternius release) into art/quaternius-props: each
// piece as one GLB with only its colour texture (the game lights with simple materials),
// simplified to at most TRIS triangles, and the pack's four shared "trim" textures as WebP.
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4
//   node scripts/props3d.mjs "<unzipped pack>"   (the folder with Exports/ and Textures/)
// Then run scripts/pack3d.mjs. To use another piece, add its name to PIECES and run both again.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, dedup, prune, simplifyPrimitive, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

export const PIECES = [
  'Bed_Twin1',
  'Bench',
  'Chair_1',
  'Anvil',
  'Table_Large',
  'Workbench',
  'WeaponStand',
  'Bookcase_2',
  'Dummy',
  'Cauldron',
  'Barrel',
  'Crate_Wooden',
  // held by champions (js/town3dfig.js)
  'Sword_Bronze',
  'Axe_Bronze',
  'Pickaxe_Bronze',
  'Shield_Wooden',
];
const TRIS = 400,
  SIZE = 256;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = process.argv[2],
  out = path.join(root, 'art', 'quaternius-props');
if (!src) throw new Error('Give the unzipped pack folder (the one with Exports/ and Textures/).');
fs.mkdirSync(path.join(out, 'Textures'), { recursive: true });
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  used = new Set();
for (const n of PIECES) {
  const doc = await io.read(path.join(src, 'Exports', 'glTF', n + '.gltf')),
    r = doc.getRoot();
  for (const m of r.listMaterials()) {
    m.setNormalTexture(null);
    m.setMetallicRoughnessTexture(null);
    m.setOcclusionTexture(null);
    // One material per texture: the bottles' "vertex" variant shares the props texture.
    m.setName(m.getName().replace(/_Vertex$/, ''));
  }
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives())
      for (const s of p.listSemantics())
        if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(s)) p.setAttribute(s, null);
  for (const t of r.listTextures()) {
    const uri = path.basename(t.getURI());
    if (r.listMaterials().some(m => m.getBaseColorTexture() === t)) {
      used.add(uri);
      // Kept outside the GLB (the game maps the name to the packed WebP).
      t.setImage(new Uint8Array([0])).setURI('Textures/' + uri.replace(/\.png$/, '.webp'));
    } else t.dispose();
  }
  await doc.transform(prune(), dedup(), weld());
  const count = () =>
    r
      .listMeshes()
      .flatMap(m => m.listPrimitives())
      .reduce((a, p) => a + p.getIndices().getCount() / 3, 0);
  const tris = count(),
    ratio = Math.min(1, TRIS / tris);
  if (ratio < 1)
    for (const m of r.listMeshes())
      for (const p of m.listPrimitives()) {
        simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.04 });
        compactPrimitive(p);
      }
  await doc.transform(prune());
  r.listBuffers().forEach((b, i) => i && b.dispose());
  r.listAccessors().forEach(a => a.setBuffer(r.listBuffers()[0]));
  const uris = r.listTextures().map(t => t.getURI()),
    glb = Buffer.from(await io.writeBinary(doc)),
    jl = glb.readUInt32LE(12),
    json = JSON.parse(glb.subarray(20, 20 + jl).toString());
  // Point the images at their texture files instead of the dummy bytes written above.
  json.images = (json.images || []).map((im, i) => {
    delete im.bufferView;
    delete im.mimeType;
    return { ...im, uri: uris[i] };
  });
  fs.writeFileSync(path.join(out, n + '.glb'), rewrite(json, glb.subarray(20 + jl)));
  console.log(`${n}: ${tris} → ${count()} triangles`);
}
for (const f of used)
  await sharp(path.join(src, 'Textures', f))
    .resize(SIZE, SIZE)
    .webp({ quality: 82 })
    .toFile(path.join(out, 'Textures', f.replace(/\.png$/, '.webp')));
fs.copyFileSync(path.join(src, 'License_Standard.txt'), path.join(out, 'License.txt'));
console.log(`${PIECES.length} pieces and ${used.size} textures in art/quaternius-props`);

// A GLB from its JSON and binary chunks.
function rewrite(json, bin) {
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
