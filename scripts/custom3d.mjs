// Shrinks a big, unrigged model (a GLB with one mesh, such as a generated sculpt) into
// art/custom/<name>.json for the game: simplified to about <tris> triangles, positions stored as
// 16-bit numbers within the model's bounds, indices as 16-bit. pack3d.mjs then packs it.
//   npm i --no-save meshoptimizer@0.22.0 && node scripts/custom3d.mjs <model.glb> <name> [tris]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MeshoptSimplifier } from 'meshoptimizer';

const [src, name, tris = '8000'] = process.argv.slice(2);
if (!src || !name) throw new Error('usage: node scripts/custom3d.mjs <model.glb> <name> [tris]');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  d = fs.readFileSync(src),
  jl = d.readUInt32LE(12),
  j = JSON.parse(d.subarray(20, 20 + jl).toString()),
  bin = d.subarray(20 + jl + 8);
const read = i => {
  const a = j.accessors[i],
    bv = j.bufferViews[a.bufferView],
    off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0),
    C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[
      a.componentType
    ],
    n = a.count * { VEC3: 3, SCALAR: 1 }[a.type];
  return new C(bin.buffer.slice(off, off + n * C.BYTES_PER_ELEMENT));
};
const prim = j.meshes[0].primitives[0],
  pos = read(prim.attributes.POSITION),
  idx = Uint32Array.from(read(prim.indices));
await MeshoptSimplifier.ready;
const [out] = MeshoptSimplifier.simplify(idx, pos, 3, Math.floor(+tris) * 3, 0.05, []);
// Keep only the vertices still used, then store them in 16 bits across the bounds.
const map = new Map(),
  P = [];
const I = Uint16Array.from(out, v => {
  if (!map.has(v)) {
    map.set(v, P.length / 3);
    P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
  }
  return map.get(v);
});
if (P.length / 3 > 65535) throw new Error('too many vertices left: ask for fewer triangles');
const min = [0, 1, 2].map(k => Math.min(...P.filter((_, i) => i % 3 === k))),
  max = [0, 1, 2].map(k => Math.max(...P.filter((_, i) => i % 3 === k))),
  Q = Int16Array.from(P, (v, i) =>
    Math.round(((v - min[i % 3]) / (max[i % 3] - min[i % 3] || 1)) * 65535 - 32768),
  ),
  b64 = a => Buffer.from(a.buffer).toString('base64'),
  res = { min, max, p: b64(Q), i: b64(I) },
  file = path.join(root, 'art', 'custom', name + '.json');
fs.writeFileSync(file, JSON.stringify(res));
console.log(`${idx.length / 3} → ${I.length / 3} triangles, ${P.length / 3} vertices: ${file}`);
