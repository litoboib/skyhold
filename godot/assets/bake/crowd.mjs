// Read the unpacked copies of the five packed models, before split.mjs separates their pictures.
// Godot reorders vertices on import. Position and UV together identify an original corner,
// so a smaller mesh can borrow the original normals, bone weights and texture exactly.
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier as reduce } from 'meshoptimizer';

function corners(p, indices) {
  const [remap, n] = reduce.compactMesh(indices);
  const data = Buffer.alloc(8 + n * 20 + indices.length * 2);
  data.writeUInt32LE(n);
  data.writeUInt32LE(indices.length, 4);
  remap.forEach((to, i) => {
    if (to >= n) return;
    const point = p.getAttribute('POSITION').getElement(i, []);
    const uv = p.getAttribute('TEXCOORD_0').getElement(i, []);
    [...point, ...uv].forEach((x, j) => data.writeFloatLE(x, 8 + to * 20 + j * 4));
  });
  // Godot's front faces wind clockwise.
  for (let i = 0; i < indices.length; i += 3)
    for (const [offset, j] of [0, 2, 1].entries())
      data.writeUInt16LE(indices[i + j], 8 + n * 20 + 2 * (i + offset));
  return data;
}

export async function crowd(made) {
  await reduce.ready;
  const io = new NodeIO(),
    folder = path.join(made, 'shared/monsters');
  let bytes = 0;
  for (const name of [
    'goblin',
    'goblin-archer',
    'goblin-knight',
    'goblin-powder',
    'goblin-shaman',
  ]) {
    const doc = await io.read(path.join(folder, name + '.glb'));
    const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
    const xyz = p.getAttribute('POSITION').getArray();
    const triangles = Uint32Array.from(p.getIndices().getArray());
    const weld = reduce.generatePositionRemap(xyz, 3);
    const [shadow] = reduce.simplify(
      triangles.map(i => weld[i]),
      xyz,
      3,
      1100 * 3,
      1,
      ['Permissive'],
    );
    // Keep UV seams on the visible copy. A shadow only needs the outline.
    const [body] = reduce.simplifyWithAttributes(
      triangles,
      xyz,
      3,
      p.getAttribute('TEXCOORD_0').getArray(),
      2,
      [0.4, 0.4],
      null,
      2000 * 3,
      1,
    );
    if (shadow.length > 1200 * 3 || body.length > 2000 * 3)
      throw new Error('Could not simplify ' + name);
    const data = Buffer.concat([corners(p, shadow), corners(p, body)]);
    fs.writeFileSync(path.join(folder, name + '-crowd.bin'), data);
    bytes += data.length;
    console.log(name, shadow.length / 3, body.length / 3, data.length);
  }
  if (bytes >= 400000) throw new Error('Goblin crowd exceeds 400 KB');
}
