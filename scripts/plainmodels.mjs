// The game's own models as another engine can open them: the shrunk copies in assets/packs (and the
// grey box's, tools/greybox) are squeezed in two ways that Godot is reported to refuse
// (EXT_meshopt_compression and KHR_mesh_quantization, docs/proposals/GODOT_MOVE.md). This writes each
// one with neither, the same shape, bones and animations, its pictures as PNG, to dist/models/
// (never committed: some seven times as large). Only a trial in another engine needs it; the game
// itself never reads them. Run:
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 \
//     @gltf-transform/extensions@4
//   node scripts/plainmodels.mjs [folder of GLB files] [where to]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dequantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { glbIO, glbJson } from './glb.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  from = path.resolve(process.argv[2] || path.join(root, 'assets', 'packs')),
  to = path.resolve(process.argv[3] || path.join(root, 'dist', 'models')),
  // What makes a file unreadable elsewhere.
  SQUEEZED = ['EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'];
const io = await glbIO();
const corners = doc =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap(m => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices() || p.getAttribute('POSITION')).getCount(), 0);
const files = fs.readdirSync(from).filter(f => f.endsWith('.glb'));
if (!files.length) throw new Error('No GLB files in ' + from);
if (from === to) throw new Error('The copies need a folder of their own');
fs.mkdirSync(to, { recursive: true });
let total = 0;
for (const f of files) {
  const doc = await io.read(path.join(from, f)),
    before = corners(doc);
  // (Every measure of a corner, also the bones' weights and the places in the picture.)
  await doc.transform(
    dequantize({ pattern: /.*/ }),
    textureCompress({ encoder: sharp, targetFormat: 'png' }),
  );
  for (const e of doc.getRoot().listExtensionsUsed())
    if (SQUEEZED.includes(e.extensionName)) e.dispose();
  const glb = Buffer.from(await io.writeBinary(doc)),
    left = (glbJson(glb).extensionsUsed || []).filter(e => SQUEEZED.includes(e)),
    after = corners(await io.readBinary(glb));
  if (left.length) throw new Error(`${f} still has ${left}`);
  if (after !== before) throw new Error(`${f}: ${after} corners, it had ${before}`);
  fs.writeFileSync(path.join(to, f), glb);
  total += glb.length;
}
console.log(`Wrote ${files.length} models to ${to} (${(total / 1048576).toFixed(1)} MB)`);
