// Takes the pieces the town builds with from Quaternius' Medieval Village MegaKit (CC0; the full
// pack is on the repository's art-quaternius release) and keeps them small in art/quaternius-village:
// each piece as one GLB with only its colour texture (no normal or roughness maps: the game
// lights with simple materials), and the colour textures as 256 x 256 (a house is small on a phone screen) WebP.
//   npm i --no-save sharp @gltf-transform/core@4 @gltf-transform/extensions@4
//   node scripts/village3d.mjs "<unzipped pack>/Medieval Village MegaKit[Standard]"
// Then run scripts/pack3d.mjs. To use another piece, add its name to PIECES and run both again.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

export const PIECES = [
  'Wall_Plaster_Straight',
  'Wall_Plaster_Window_Wide_Flat',
  'Wall_Plaster_Door_Flat',
  'Wall_Plaster_WoodGrid',
  'Wall_UnevenBrick_Straight',
  'Wall_UnevenBrick_Window_Wide_Flat',
  'Wall_UnevenBrick_Door_Flat',
  'Window_Wide_Flat1',
  'Door_1_Flat',
  'Corner_Exterior_Wood',
  'Roof_RoundTiles_4x4',
  'Roof_Front_Brick4',
  'Prop_Chimney2',
  'Prop_Crate',
  'Prop_Brick1',
  'Prop_Brick2',
  'Prop_Vine2',
  'Floor_UnevenBrick',
];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  src = process.argv[2],
  out = path.join(root, 'art', 'quaternius-village');
if (!src) throw new Error('Give the unzipped pack folder (the one with glTF/ and Textures/).');
fs.mkdirSync(path.join(out, 'Textures'), { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
  used = new Set();
for (const n of PIECES) {
  const doc = await io.read(path.join(src, 'glTF', n + '.gltf'));
  for (const m of doc.getRoot().listMaterials()) {
    m.setNormalTexture(null);
    m.setMetallicRoughnessTexture(null);
    m.setOcclusionTexture(null);
  }
  for (const t of doc.getRoot().listTextures()) {
    const uri = path.basename(t.getURI());
    if (
      doc
        .getRoot()
        .listMaterials()
        .some(m => m.getBaseColorTexture() === t)
    ) {
      used.add(uri);
      // Kept outside the GLB (the game maps the name to the packed WebP).
      t.setImage(new Uint8Array([0])).setURI('Textures/' + uri.replace(/\.png$/, '.webp'));
    } else t.dispose();
  }
  doc
    .getRoot()
    .listBuffers()
    .forEach((b, i) => i && b.dispose());
  const glb = Buffer.from(await io.writeBinary(doc)),
    jl = glb.readUInt32LE(12),
    json = JSON.parse(glb.subarray(20, 20 + jl).toString());
  // Point the images at their texture files instead of the dummy bytes written above.
  (json.images || []).forEach(im => {
    delete im.bufferView;
    delete im.mimeType;
  });
  json.images = (json.images || []).map((im, i) => ({
    ...im,
    uri: doc.getRoot().listTextures()[i].getURI(),
  }));
  fs.writeFileSync(path.join(out, n + '.glb'), rewrite(json, glb.subarray(20 + jl)));
}
for (const f of used)
  // Most colour textures are in Textures/; the vine leaves sit beside the models.
  await sharp(
    [path.join(src, 'Textures', f), path.join(src, 'glTF', f)].find(p => fs.existsSync(p)),
  )
    .resize(256, 256)
    .webp({ quality: 82 })
    .toFile(path.join(out, 'Textures', f.replace(/\.png$/, '.webp')));
fs.copyFileSync(path.join(src, 'License_Standard.txt'), path.join(out, 'License.txt'));
console.log(`${PIECES.length} pieces and ${used.size} textures in art/quaternius-village`);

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
