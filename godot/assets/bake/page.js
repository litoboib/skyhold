// Runs inside today's game (bake.js puts it there): turns what the game has built in three.js into plain
// numbers and pictures that glb.mjs can write down. No rule and no picture of the game is changed.
module.exports = () => {
  const b64 = a => {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000)
      s += String.fromCharCode(...u.subarray(i, i + 0x8000));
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
  // Things that look the same share one paint, however many copies of it the game keeps (each wall has its
  // own, to fade by itself): Godot stores a picture once for every paint.
  const same = new Map();
  const paint = m => {
    if (!paints.has(m)) {
      const p = {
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
        crisp: m.map?.magFilter === THREE.NearestFilter,
        raw: m.toneMapped === false, // (as it is: neither the film curve nor the haze)
        glow: m.emissive?.clone().multiplyScalar(m.emissiveIntensity).toArray() || null,
      };
      const key = JSON.stringify(p);
      if (!same.has(key)) same.set(key, { id: same.size, ...p });
      paints.set(m, same.get(key));
    }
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
  /** A figure of rigid parts, each fixed to one bone: a mesh for each bone, from where that bone is. */
  const limbs = o => {
    const g = o.geometry.toNonIndexed(),
      bones = o.skeleton.bones,
      out = new THREE.Group();
    bones.forEach((b, i) => {
      const at = new THREE.Vector3().setFromMatrixPosition(o.skeleton.boneInverses[i]).negate(),
        part = new THREE.BufferGeometry(),
        keep = [];
      for (let k = 0; k < g.attributes.position.count; k++)
        if (g.attributes.skinIndex.getX(k) === i) keep.push(k);
      for (const [key, n] of [
        ['position', 3],
        ['normal', 3],
        ['color', g.attributes.color.itemSize],
      ]) {
        const a = new Float32Array(keep.length * n);
        keep.forEach((k, j) => {
          for (let c = 0; c < n; c++)
            a[j * n + c] =
              g.attributes[key].getComponent(k, c) - (key === 'position' ? at.getComponent(c) : 0);
        });
        part.setAttribute(key, new THREE.BufferAttribute(a, n));
      }
      const m = new THREE.Mesh(part, o.material);
      m.name = o.name + '_' + ['root', 'body', 'left', 'right'][i];
      out.add(m);
    });
    return out;
  };
  window.BAKE = {
    things,
    limbs,
    take: () => ({ paints: [...same.values()], pictures: [...pictures.values()] }),
  };
};
