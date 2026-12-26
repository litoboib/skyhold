// Runs inside today's game (bake.js puts it there): turns what the game has built in three.js into plain
// numbers and pictures that glb.mjs can write down. No rule and no picture of the game is changed.
module.exports = () => {
  const b64 = a => {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const pictures = new Map(),
    paints = new Map();
  // A picture as PNG, and whether its first row is at the top (as GLB files have it).
  const picture = tex => {
    const im = tex.image;
    if (!pictures.has(im)) {
      const c = document.createElement('canvas');
      c.width = im.width;
      c.height = im.height;
      c.getContext('2d').drawImage(im, 0, 0);
      pictures.set(im, { id: pictures.size, png: c.toDataURL('image/png').split(',')[1] });
    }
    return pictures.get(im).id;
  };
  const paint = m => {
    if (!paints.has(m))
      paints.set(m, {
        id: paints.size,
        kind: m.type.replace(/^Mesh|Material$/g, ''),
        color: m.color?.toArray() || [1, 1, 1],
        map: m.map ? picture(m.map) : null,
        emissiveMap: m.emissiveMap ? picture(m.emissiveMap) : null,
        opacity: m.opacity,
        transparent: m.transparent,
        alphaTest: m.alphaTest,
        twoSided: m.side === THREE.DoubleSide,
        vertexColors: m.vertexColors,
        flat: !!m.flatShading,
        depthWrite: m.depthWrite,
        add: m.blending === THREE.AdditiveBlending,
        size: m.size,
      });
    return paints.get(m).id;
  };
  const floats = (a, n = a.itemSize, to = v => v) => {
    const out = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < n; k++) out[i * n + k] = k < a.itemSize ? a.getComponent(i, k) : 1;
    return to(out);
  };
  /** Everything drawn under o, as it stands there; keep(p) says what is wanted. */
  const things = (o, keep = () => true) => {
    const out = [];
    o.updateWorldMatrix(true, true);
    o.traverse(p => {
      if (!(p.isMesh || p.isPoints) || !keep(p)) return;
      const g = p.geometry,
        m = [].concat(p.material)[0],
        a = g.attributes,
        uv = a.uv && floats(a.uv);
      if (uv && m.map) {
        // Pictures drawn by code are stored bottom row first, and may repeat: both go into the corners.
        m.map.updateMatrix();
        const v = new THREE.Vector2();
        for (let i = 0; i < uv.length; i += 2) {
          v.set(uv[i], uv[i + 1]).applyMatrix3(m.map.matrix);
          uv[i] = v.x;
          uv[i + 1] = m.map.flipY ? 1 - v.y : v.y;
        }
      }
      out.push({
        name: p.name || '',
        points: !!p.isPoints,
        order: p.renderOrder,
        cast: p.castShadow,
        take: p.receiveShadow,
        matrix: p.matrixWorld.toArray(),
        paint: paint(m),
        pos: b64(floats(a.position)),
        nor: a.normal && b64(floats(a.normal)),
        uv: uv && b64(uv),
        col: a.color && m.vertexColors ? b64(floats(a.color, 4)) : null,
        index: g.index ? b64(Uint32Array.from(g.index.array)) : null,
      });
    });
    return out;
  };
  window.BAKE = {
    things,
    take: () => ({ paints: [...paints.values()], pictures: [...pictures.values()] }),
  };
};
