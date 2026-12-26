// Writes what page.js took out of the game as GLB files, one per group of things.
import { Document } from '@gltf-transform/core';
import { mat4 } from './sums.mjs';

const bytes = (s, T) => {
  const b = Buffer.from(s, 'base64');
  return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
/**
 * @param {any[]} things from BAKE.things @param {{ paints: any[], pictures: any[] }} kit from BAKE.take
 * Each thing becomes a node of its own, named <name or 'thing'>-<number>; its corners stand where the thing
 * stood (still scenery needs no places of its own).
 */
export function document(things, kit) {
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene('scene'),
    pics = {},
    mats = {},
    notes = {};
  const picture = id =>
    (pics[id] ||= doc
      .createTexture('picture-' + id)
      .setMimeType('image/png')
      .setImage(Buffer.from(kit.pictures[id].png, 'base64')));
  const material = id => {
    if (mats[id]) return mats[id];
    const p = kit.paints[id],
      m = doc.createMaterial('paint-' + id).setBaseColorFactor([...p.color, p.opacity]);
    m.setMetallicFactor(0).setRoughnessFactor(1).setDoubleSided(p.twoSided);
    if (p.map !== null) m.setBaseColorTexture(picture(p.map));
    if (p.emissiveMap !== null)
      m.setEmissiveTexture(picture(p.emissiveMap)).setEmissiveFactor([1, 1, 1]);
    return (mats[id] = m);
  };
  // Flat-sided things: a corner of its own for each side, facing as the side does.
  const flat = (pos, index) => {
    const n = index.length / 3,
      out = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [0, 1, 2].map(k =>
          pos.subarray(index[i * 3 + k] * 3, index[i * 3 + k] * 3 + 3),
        ),
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        l = Math.hypot(...f) || 1;
      for (let k = 0; k < 9; k++) out[i * 9 + k] = f[k % 3] / l;
    }
    return out;
  };
  const spread = (a, n, index) => {
    const out = new Float32Array(index.length * n);
    index.forEach((k, i) => out.set(a.subarray(k * n, k * n + n), i * n));
    return out;
  };
  things.forEach((t, i) => {
    if (kit.paints[t.paint].flat && t.index) {
      const index = bytes(t.index, Uint32Array),
        pos = bytes(t.pos, Float32Array),
        put = a => Buffer.from(a.buffer).toString('base64');
      t = {
        ...t,
        pos: put(spread(pos, 3, index)),
        nor: put(flat(pos, index)),
        uv: t.uv && put(spread(bytes(t.uv, Float32Array), 2, index)),
        col: t.col && put(spread(bytes(t.col, Float32Array), 4, index)),
        index: null,
      };
    }
    const name = `${t.name.replace(/[^\w-]+/g, '-') || 'thing'}-${i}`,
      pos = bytes(t.pos, Float32Array),
      nor = t.nor && bytes(t.nor, Float32Array),
      prim = doc
        .createPrimitive()
        .setMaterial(material(t.paint))
        .setMode(t.points ? 0 : 4),
      put = (key, type, array) =>
        prim.setAttribute(
          key,
          doc.createAccessor().setType(type).setArray(array).setBuffer(buffer),
        );
    mat4.place(t.matrix, pos, nor);
    put('POSITION', 'VEC3', pos);
    if (nor) put('NORMAL', 'VEC3', nor);
    if (t.uv) put('TEXCOORD_0', 'VEC2', bytes(t.uv, Float32Array));
    if (t.col) put('COLOR_0', 'VEC4', bytes(t.col, Float32Array));
    const ix = t.index ? bytes(t.index, Uint32Array) : null;
    if (ix)
      prim.setIndices(
        doc
          .createAccessor()
          .setType('SCALAR')
          .setArray(pos.length / 3 < 65535 ? Uint16Array.from(ix) : ix)
          .setBuffer(buffer),
      );
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
    const { map, emissiveMap, id, ...paint } = kit.paints[t.paint];
    notes[name] = { order: t.order, cast: t.cast, take: t.take, paint };
  });
  return { doc, notes };
}
