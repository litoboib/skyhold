// @ts-nocheck: the 3D views build their state objects step by step, which the type check (npm run types) cannot follow.
// Building interiors in 3D (js/interior.js holds the room, its people and the rules). The room is
// seen from a high, tilted camera, like the town: a cutaway with the front wall knocked down to a
// low sill. Furniture is built from simple shapes by what it is (fires, beds, tables, shelves,
// barrels...). Gameplay stays in room coordinates; a 2D canvas laid over the view carries names,
// speech and the tap ripple. Without WebGL, or with "3D view" off, the 2D room is drawn instead.
let I3 = null;
const I3H = 2.4, // wall height, in 3D units
  I3BACK = 40 * T3S; // the back wall's face (room y = 40)
const i3Want = () => !!IN && t3Want() && !!T3 && T3.ready;

// ---------- materials and shapes ----------
function i3Mat(col, o = {}) {
  return new THREE.MeshLambertMaterial({ color: col, ...o });
}
// A box with its base at y0, centred on (x, z), sizes in 3D units.
function i3Box(g, mat, x, y0, z, w, h, d) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y0 + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
function i3Cyl(g, mat, x, y0, z, rt, rb, h, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y0 + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return m;
}
function i3Ball(g, mat, x, y, z, r, sy = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat);
  m.position.set(x, y, z);
  m.scale.y = sy;
  m.castShadow = true;
  g.add(m);
  return m;
}
// A textured material whose texture repeats once per 3D unit of the geometry it is put on.
function i3TexMesh(geo, name, col, ux, uy) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ux, uv.getY(i) * uy);
  const m = new THREE.Mesh(geo, i3Mat(col, { map: d3Tex(name) }));
  m.receiveShadow = true;
  return m;
}
function i3Flame(g, x, y, z, s) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: d3Flame(),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  sp.scale.set(s * 0.66, s, 1);
  sp.position.set(x, y + s * 0.4, z);
  sp.userData.flame = { y: y + s * 0.4, s };
  g.add(sp);
  I3.flames.push(sp);
  return sp;
}
// Light from a fire, candle or orb: a few of these at most.
function i3Light(x, y, z, col, power, range) {
  if (I3.lights.length >= 4) return;
  const l = new THREE.PointLight(col, power, range, 1.6);
  l.position.set(x, y, z);
  l.userData.base = power;
  I3.scene.add(l);
  I3.lights.push(l);
}

// ---------- the room ----------
function i3Build() {
  i3Dispose();
  const scene = new THREE.Scene(),
    R0 = IN.room;
  I3 = {
    IN,
    scene,
    cam: new THREE.PerspectiveCamera(34, 1, 0.5, 80),
    men: new Map(),
    flames: [],
    lights: [],
    fit: '',
    sig: '',
    clock: 0,
  };
  scene.background = new THREE.Color(0x15110e);
  I3.hemi = new THREE.HemisphereLight(0xfff0d8, 0x4a3a2c, 1.5);
  I3.sun = new THREE.DirectionalLight(0xffe8c8, 1.5);
  I3.sun.position.set(2, 9, 14);
  I3.sun.target.position.set(IW * T3S * 0.5, 0, IH * T3S * 0.5);
  gfxLight(I3.sun, 1024);
  const sc = I3.sun.shadow.camera;
  sc.left = sc.bottom = -9;
  sc.right = sc.top = 9;
  sc.near = 1;
  sc.far = 30;
  I3.sun.shadow.bias = -0.0006;
  I3.sun.shadow.normalBias = 0.02;
  scene.add(I3.hemi, I3.sun, I3.sun.target);
  const W = IW * T3S,
    D = IH * T3S,
    wallCol = new THREE.Color(R0.wall).lerp(new THREE.Color(0xffffff), 0.35),
    floorCol = new THREE.Color(R0.floor).lerp(new THREE.Color(0xffffff), 0.45),
    beam = i3Mat(0x4a3424, { map: d3Tex('planks') });
  // Plank floor, tinted to the room's floor colour.
  const floor = i3TexMesh(
    new THREE.PlaneGeometry(W + 0.6, D - I3BACK + 0.3),
    'planks',
    floorCol,
    W + 0.6,
    D - I3BACK + 0.3,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 0, (D + I3BACK) / 2);
  scene.add(floor);
  // Back and side walls in stone, with posts, a top beam and a skirting board.
  const wall = (w, h, x, z, ry) => {
    const m = i3TexMesh(new THREE.BoxGeometry(w, h, 0.3), 'cobblestone', wallCol, w, h);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    m.castShadow = true;
    scene.add(m);
  };
  wall(W + 0.6, I3H, W / 2, I3BACK - 0.15, 0);
  wall(D - I3BACK, I3H, -0.15, (D + I3BACK) / 2, Math.PI / 2);
  wall(D - I3BACK, I3H, W + 0.15, (D + I3BACK) / 2, Math.PI / 2);
  const deco = new THREE.Group();
  i3Box(deco, beam, W / 2, I3H - 0.2, I3BACK + 0.02, W, 0.2, 0.12);
  i3Box(deco, beam, W / 2, 0, I3BACK + 0.02, W, 0.12, 0.06);
  [0.05, W / 2 - 0.9, W / 2 + 0.9, W - 0.05].forEach(x =>
    i3Box(deco, beam, x, 0, I3BACK + 0.06, 0.18, I3H, 0.12),
  );
  [-1, 1].forEach(sd => {
    const x = sd < 0 ? 0.02 : W - 0.02;
    i3Box(deco, beam, x, I3H - 0.2, (D + I3BACK) / 2, 0.12, 0.2, D - I3BACK);
    i3Box(deco, beam, x, 0, (D + I3BACK) / 2, 0.06, 0.12, D - I3BACK);
  });
  // Two lit windows in the back wall (room x 60-100 and 260-300), where the 2D room has them.
  I3.glass = i3Mat(0x000000, { emissive: 0xffe2a8, emissiveIntensity: 0.8 });
  [80, IW - 80].forEach(x => {
    i3Box(deco, beam, x * T3S, 0.95, I3BACK + 0.02, 1.2, 0.95, 0.1);
    i3Box(deco, I3.glass, x * T3S, 1.02, I3BACK + 0.05, 1.0, 0.8, 0.06);
    i3Box(deco, beam, x * T3S, 1.38, I3BACK + 0.09, 0.08, 0.84, 0.04);
    i3Box(deco, beam, x * T3S, 0.9, I3BACK + 0.12, 1.3, 0.08, 0.2);
  });
  // The front wall knocked down to a sill, open at the door, with a mat inside it.
  const sill = i3Mat(wallCol.clone().multiplyScalar(0.8), { map: d3Tex('cobblestone') });
  i3Box(
    deco,
    sill,
    (IW / 2 - 40) * T3S * 0.5 - 0.15,
    0,
    D + 0.15,
    (IW / 2 - 40) * T3S + 0.3,
    0.3,
    0.3,
  );
  i3Box(
    deco,
    sill,
    W - ((IW / 2 - 40) * T3S * 0.5 - 0.15),
    0,
    D + 0.15,
    (IW / 2 - 40) * T3S + 0.3,
    0.3,
    0.3,
  );
  [IW / 2 - 40, IW / 2 + 40].forEach(x =>
    i3Box(deco, beam, x * T3S, 0, D + 0.15, 0.22, 0.55, 0.34),
  );
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(68 * T3S, 18 * T3S), i3Mat(0x7a3a2a));
  mat.rotation.x = -Math.PI / 2;
  mat.position.set(W / 2, 0.01, (IH - 17) * T3S);
  mat.receiveShadow = true;
  deco.add(mat);
  scene.add(deco);
  // The tap ripple and the ring under whatever is selected.
  I3.selRing = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, depthWrite: false }),
  );
  I3.selRing.rotation.x = -Math.PI / 2;
  I3.selRing.renderOrder = 3;
  scene.add(I3.selRing);
  i3Furnish();
}
function i3Dispose() {
  if (T3 && T3.ren.domElement.closest('#inside')) T3.ren.domElement.remove();
  if (!I3) return;
  I3.scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && !o.isSkinnedMesh)
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x.dispose());
  });
  I3 = null;
}
// The furniture, rebuilt whenever a piece is placed, moved or stored.
function i3Furnish() {
  if (I3.furn) {
    I3.scene.remove(I3.furn);
    I3.furn.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    I3.lights.forEach(l => I3.scene.remove(l));
  }
  I3.flames = [];
  I3.lights = [];
  I3.furn = new THREE.Group();
  I3.pieces = [];
  IN.room.props.forEach(q => {
    const g = new THREE.Group();
    g.position.set((q.x + q.w / 2) * T3S, 0, (q.y + q.h / 2) * T3S);
    i3Piece(g, q, q.w * T3S, q.h * T3S);
    g.userData.q = q;
    I3.furn.add(g);
    I3.pieces.push(g);
  });
  I3.grid = i3Grid();
  I3.furn.add(I3.grid);
  I3.scene.add(I3.furn);
  I3.sig = i3Sig();
}
const i3Sig = () => IN.room.props.map(q => q.n + q.x + ',' + q.y).join('|');

// One piece of furniture, built inside its group (centred on the piece, w × d its footprint).
function i3Piece(g, q, w, d) {
  const n = q.n.toLowerCase(),
    col = new THREE.Color(q.c || '#8a6648'),
    wood = i3Mat(col.clone().lerp(new THREE.Color(0x8a6648), 0.4), { map: d3Tex('planks') }),
    dark = i3Mat(0x5a4030, { map: d3Tex('planks') }),
    iron = i3Mat(0x55585e),
    stone = i3Mat(0x8a847a, { map: d3Tex('cobblestone') }),
    cloth = i3Mat(col),
    back = -d / 2 + 0.08,
    has = re => re.test(n);
  // A table top on four legs, at height h.
  const table = (h, top = wood) => {
    i3Box(g, top, 0, h - 0.08, 0, w, 0.08, d);
    [-1, 1].forEach(sx =>
      [-1, 1].forEach(sz =>
        i3Box(g, dark, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.08, h - 0.08, 0.08),
      ),
    );
    return h;
  };
  // Things lying on a table or shelf: a few small coloured blocks.
  const clutter = (y, cols, k = 3) => {
    for (let i = 0; i < k; i++) {
      const x = (i / Math.max(1, k - 1) - 0.5) * w * 0.6;
      i3Box(
        g,
        i3Mat(cols[i % cols.length]),
        x,
        y,
        (i % 2 ? 0.08 : -0.06) * d,
        0.16,
        0.08 + (i % 3) * 0.04,
        0.14,
      );
    }
  };
  if (q.solid === false && !has(/rune/)) {
    // A rug, with a woven border.
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cloth);
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.012;
    rug.receiveShadow = true;
    g.add(rug);
    const b = new THREE.Mesh(new THREE.RingGeometry(0.86, 0.9, 4, 1, Math.PI / 4), i3Mat(0xf0d8a8));
    b.rotation.x = -Math.PI / 2;
    b.scale.set(w * 0.72, d * 0.72, 1);
    b.position.y = 0.016;
    g.add(b);
  } else if (has(/hearth|fireplace|forge fire/)) {
    // A stone hearth against the wall with a fire in its mouth.
    const h = has(/forge/) ? 0.7 : 1.3;
    i3Box(g, stone, 0, 0, 0, w, h, d * 0.9);
    i3Box(g, i3Mat(0x1a120e), 0, 0.12, d * 0.3, w * 0.6, h * 0.5, d * 0.32);
    if (!has(/forge/)) i3Box(g, stone, 0, h, -d * 0.15, w * 0.5, I3H - h, d * 0.5);
    i3Box(g, dark, 0, h - 0.02, 0, w + 0.1, 0.1, d * 0.95);
    i3Flame(g, 0, has(/forge/) ? h : 0.12, has(/forge/) ? 0 : d * 0.32, has(/forge/) ? 0.7 : 0.6);
    i3Light(g.position.x, 0.8, g.position.z + d * 0.5, 0xff9a40, 7, 6);
  } else if (has(/brazier/)) {
    [-1, 0, 1].forEach(i =>
      i3Box(g, iron, i * 0.12, 0, Math.abs(i) * 0.08 - 0.04, 0.05, 0.5, 0.05),
    );
    i3Cyl(g, iron, 0, 0.45, 0, w * 0.45, w * 0.25, 0.18);
    i3Flame(g, 0, 0.6, 0, 0.55);
    i3Light(g.position.x, 0.9, g.position.z, 0xff9a40, 5, 5);
  } else if (has(/bunk|cots|rooms|bed/)) {
    // Beds along their long side; the "rooms" of the lodge are a row of them.
    const k = has(/rooms/) ? 2 : 1;
    for (let i = 0; i < k; i++) {
      const bz = (i + 0.5) * (d / k) - d / 2,
        bd = d / k - 0.12;
      i3Box(g, dark, 0, 0, bz, w, 0.28, bd);
      i3Box(g, i3Mat(0xe8dcc4), 0, 0.28, bz, w - 0.1, 0.1, bd - 0.1);
      i3Box(g, cloth, 0, 0.36, bz + bd * 0.12, w - 0.06, 0.06, bd * 0.7);
      i3Box(g, i3Mat(0xf4ecd8), 0, 0.36, bz - bd / 2 + 0.2, w * 0.6, 0.1, 0.24);
      i3Box(g, dark, 0, 0, bz - bd / 2 + 0.03, w, 0.55, 0.06);
    }
    if (has(/bunk/)) {
      [-1, 1].forEach(s => i3Box(g, dark, s * (w / 2 - 0.04), 0, d / 2 - 0.04, 0.06, 1.1, 0.06));
      i3Box(g, dark, 0, 0.85, 0, w, 0.1, d);
      i3Box(g, i3Mat(0xe8dcc4), 0, 0.95, 0, w - 0.1, 0.08, d - 0.1);
      i3Box(g, cloth, 0, 1.03, d * 0.12, w - 0.06, 0.05, d * 0.7);
    }
  } else if (has(/couch|bench/) && !has(/workbench|tinker/)) {
    const soft = has(/couch/) ? cloth : wood;
    i3Box(g, soft, 0, 0, 0.04, w, 0.3, d * 0.8);
    i3Box(g, soft, 0, 0, back + 0.02, w, has(/couch/) ? 0.62 : 0.5, 0.14);
    if (has(/couch/))
      [-1, 1].forEach(s => i3Box(g, soft, s * (w / 2 - 0.07), 0, 0.04, 0.14, 0.42, d * 0.8));
  } else if (has(/chair/)) {
    const cw = w * 0.5,
      cd = d * 0.5;
    i3Box(g, wood, 0, 0.26, 0, cw, 0.06, cd);
    [-1, 1].forEach(sx =>
      [-1, 1].forEach(sz =>
        i3Box(g, dark, sx * (cw / 2 - 0.04), 0, sz * (cd / 2 - 0.04), 0.06, 0.26, 0.06),
      ),
    );
    i3Box(g, wood, 0, 0.32, -cd / 2 + 0.03, cw, 0.42, 0.06);
  } else if (has(/anvil/)) {
    i3Box(g, dark, 0, 0, 0, w * 0.5, 0.25, d * 0.5);
    i3Box(g, iron, 0, 0.25, 0, w * 0.32, 0.14, d * 0.32);
    i3Box(g, iron, 0, 0.39, 0, w * 0.9, 0.12, d * 0.55);
    i3Cyl(g, iron, w * 0.45, 0.39, 0, 0.02, d * 0.25, 0.12, 4);
  } else if (has(/table|desk|workbench|tinker/)) {
    const h = table(has(/desk/) ? 0.48 : 0.5, has(/enchant/) ? i3Mat(0x4a3a6a) : wood);
    if (has(/map|patrol/)) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.7), i3Mat(0xd8c08a));
      p.rotation.x = -Math.PI / 2;
      p.position.y = h + 0.005;
      g.add(p);
    } else if (has(/dining|mess|table$/)) {
      for (let i = 0; i < 3; i++)
        i3Cyl(g, i3Mat(0xd8d0c0), (i - 1) * w * 0.28, h, 0, 0.1, 0.09, 0.03);
      i3Cyl(g, i3Mat(0x8a5a2a), w * 0.12, h, d * 0.2, 0.05, 0.04, 0.14);
    } else if (has(/enchant/)) {
      i3Ball(g, i3Mat(0x6a5aff, { emissive: 0x4a3aff }), 0, h + 0.12, 0, 0.1);
      i3Light(g.position.x, 0.9, g.position.z, 0x8a7aff, 2.5, 3);
    } else clutter(h, ['#8a6a4a', '#b0a080', '#6a7a8a', '#9a3a2a'], has(/herb|harvest/) ? 4 : 3);
    if (has(/herb|harvest/)) clutter(h, ['#4a8a3a', '#c8a030', '#7aa04a'], 4);
  } else if (has(/rack|bow/)) {
    // A rack on the wall: two posts, rails, and weapons leaning on it.
    const tall = Math.max(w, d) > 0.9,
      long = d > w ? 'z' : 'x',
      L = Math.max(w, d);
    for (let i = 0; i < 2; i++) {
      const o = (i - 0.5) * (L - 0.1);
      long === 'z'
        ? i3Box(g, dark, -w / 2 + 0.08, 0, o, 0.08, 1.1, 0.08)
        : i3Box(g, dark, o, 0, back, 0.08, 1.1, 0.08);
    }
    [0.35, 0.85].forEach(y =>
      long === 'z'
        ? i3Box(g, dark, -w / 2 + 0.08, y, 0, 0.06, 0.06, L)
        : i3Box(g, dark, 0, y, back, L, 0.06, 0.06),
    );
    const k = Math.max(2, Math.round(L / 0.28));
    for (let i = 0; i < k; i++) {
      const o = (i / (k - 1) - 0.5) * (L - 0.3),
        bl = i3Box(g, has(/bow/) ? wood : iron, 0, 0.1, 0, 0.04, tall ? 1.0 : 0.8, 0.06);
      if (long === 'z') bl.position.set(-w / 2 + 0.16, 0.55, o);
      else bl.position.set(o, 0.55, back + 0.08);
      bl.rotation[long === 'z' ? 'z' : 'x'] = 0.12;
    }
  } else if (has(/shel|bottles|books|gear|roster|fallen|map/)) {
    // A tall case against the back wall with full shelves, or a board on legs.
    if (has(/roster|fallen|map/)) {
      const st = has(/fallen/) ? stone : dark;
      i3Box(g, st, 0, 0, 0, w * 0.95, has(/fallen/) ? 1.1 : 1.0, 0.16);
      i3Box(
        g,
        has(/fallen/) ? i3Mat(0x6a665e) : i3Mat(0xd8c08a),
        0,
        has(/fallen/) ? 0.25 : 0.35,
        0.09,
        w * 0.75,
        0.6,
        0.02,
      );
      if (has(/fallen/)) {
        i3Box(g, stone, 0, 0, 0.2, w, 0.12, 0.4);
        i3Flame(g, -w * 0.3, 0.12, 0.26, 0.2);
        i3Flame(g, w * 0.3, 0.12, 0.26, 0.2);
      }
    } else {
      const H = has(/gear/) ? 1.0 : 1.6;
      i3Box(g, dark, 0, 0, back, w, H, 0.06);
      [-1, 1].forEach(s => i3Box(g, dark, s * (w / 2 - 0.03), 0, 0, 0.06, H, d * 0.8));
      const rows = Math.floor(H / 0.4),
        cols = has(/bottle/)
          ? ['#3a8a6a', '#8a3a6a', '#3a5a9a', '#c8a030']
          : has(/gear/)
            ? ['#7a7a82', '#9a9aa2', '#5b7fb8']
            : ['#8a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a', '#5a3a6a'];
      for (let r = 0; r <= rows; r++) {
        const y = 0.06 + r * (H / (rows + 0.2));
        i3Box(g, dark, 0, y - 0.04, 0, w - 0.1, 0.04, d * 0.78);
        if (r === rows) break;
        const k = Math.floor((w - 0.16) / 0.11);
        for (let i = 0; i < k; i++) {
          const bh = 0.18 + ((i * 7 + r * 3) % 5) * 0.03,
            m = i3Mat(cols[(i + r) % cols.length]);
          if (has(/bottle/)) i3Cyl(g, m, -w / 2 + 0.13 + i * 0.11, y, 0, 0.035, 0.045, bh * 0.8, 8);
          else i3Box(g, m, -w / 2 + 0.13 + i * 0.11, y, -0.02, 0.08, bh, d * 0.55);
        }
      }
    }
  } else if (has(/armor stand/)) {
    i3Box(g, dark, 0, 0, 0, w * 0.6, 0.06, d * 0.5);
    i3Box(g, dark, 0, 0, 0, 0.06, 1.0, 0.06);
    i3Box(g, iron, 0, 0.55, 0, 0.42, 0.42, 0.24);
    i3Ball(g, iron, 0, 1.08, 0, 0.13);
    [-1, 1].forEach(s => i3Ball(g, iron, s * 0.24, 0.92, 0, 0.09));
  } else if (has(/dummy/)) {
    i3Cyl(g, dark, 0, 0, 0, 0.04, 0.05, 1.1);
    i3Box(g, dark, 0, 0.75, 0, 0.7, 0.06, 0.06);
    i3Cyl(g, i3Mat(0xc8a060), 0, 0.4, 0, 0.17, 0.15, 0.45);
    i3Ball(g, i3Mat(0xc8a060), 0, 1.1, 0, 0.14);
    i3Cyl(g, i3Mat(0x8a3a2a), 0, 0.55, 0.12, 0.08, 0.08, 0.02).rotation.x = Math.PI / 2;
  } else if (has(/cauldron/)) {
    i3Cyl(g, iron, 0, 0.04, 0, w * 0.4, w * 0.3, 0.42, 16);
    const brew = new THREE.Mesh(
      new THREE.CircleGeometry(w * 0.36, 16),
      i3Mat(0x2a8a4a, { emissive: 0x2a8a4a, emissiveIntensity: 0.7 }),
    );
    brew.rotation.x = -Math.PI / 2;
    brew.position.y = 0.44;
    g.add(brew);
    i3Flame(g, 0, -0.02, 0, 0.3);
    i3Light(g.position.x, 0.8, g.position.z, 0x6aff8a, 2.5, 3);
  } else if (has(/barrel|bin/)) {
    i3Cyl(g, wood, 0, 0, 0, Math.min(w, d) * 0.42, Math.min(w, d) * 0.4, 0.55, 14);
    [0.1, 0.42].forEach(y =>
      i3Cyl(g, iron, 0, y, 0, Math.min(w, d) * 0.43, Math.min(w, d) * 0.43, 0.04, 14),
    );
    const top = new THREE.Mesh(
      new THREE.CircleGeometry(Math.min(w, d) * 0.38, 14),
      has(/quench/) ? i3Mat(0x3a5a7a) : has(/ore/) ? i3Mat(0x6a6a72) : wood,
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.53;
    g.add(top);
    if (has(/ore/))
      for (let i = 0; i < 4; i++)
        i3Ball(
          g,
          i3Mat(i % 2 ? 0x8a6a4a : 0x5a5a62),
          (i - 1.5) * 0.12,
          0.55,
          (i % 2) * 0.1 - 0.05,
          0.08,
        );
  } else if (has(/coal/)) {
    const c = i3Mat(0x2a2624);
    for (let i = 0; i < 7; i++)
      i3Ball(g, c, ((i % 3) - 1) * w * 0.25, 0.1, (Math.floor(i / 3) - 1) * d * 0.22, 0.17, 0.7);
    i3Ball(g, c, 0, 0.25, 0, 0.2, 0.8);
  } else if (has(/crate/)) {
    [
      [-0.22, 0, -0.2, 0.42],
      [0.22, 0, -0.15, 0.38],
      [0, 0.38, -0.18, 0.34],
      [0.05, 0, 0.25, 0.34],
    ].forEach(([x, y, z, s]) => {
      i3Box(g, wood, x * w * 1.5, y, z * d * 1.5, s, s, s);
      i3Box(g, dark, x * w * 1.5, y + s * 0.42, z * d * 1.5 + s / 2 + 0.005, s, 0.05, 0.01);
    });
  } else if (has(/hay/)) {
    const hay = i3Mat(0xd8b050);
    i3Box(g, hay, -w * 0.22, 0, 0, w * 0.45, 0.4, d * 0.8);
    i3Box(g, hay, w * 0.24, 0, 0.05, w * 0.42, 0.4, d * 0.7);
    i3Box(g, hay, 0, 0.4, 0, w * 0.45, 0.36, d * 0.7);
  } else if (has(/sack/)) {
    const sk = i3Mat(0xc8b08a);
    for (let i = 0; i < 5; i++)
      i3Ball(
        g,
        sk,
        ((i % 3) - 1) * w * 0.3,
        0.22 + (i > 2 ? 0.3 : 0),
        i > 2 ? 0 : (i % 2) * 0.1,
        0.2,
        1.3,
      );
  } else if (has(/stall/)) {
    // A pen of rails with a cow in it, shown as a few rounded shapes.
    const rails = [
      [0, -d / 2, w, 0],
      [-w / 2, 0, d, 1],
      [w / 2, 0, d, 1],
    ];
    rails.forEach(([x, z, L, r]) =>
      [0.25, 0.55].forEach(y =>
        r ? i3Box(g, wood, x, y, z, 0.06, 0.06, L) : i3Box(g, wood, x, y, z, L, 0.06, 0.06),
      ),
    );
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
    ].forEach(([x, z]) => i3Box(g, dark, x, 0, z, 0.08, 0.7, 0.08));
    const cow = i3Mat(0xf0ece4),
      spot = i3Mat(0x2a2624);
    i3Ball(g, cow, 0, 0.55, 0, 0.32, 0.65).scale.set(1.5, 0.65, 0.9);
    i3Ball(g, spot, 0.12, 0.66, 0.08, 0.12, 0.5);
    i3Ball(g, cow, -0.55, 0.62, 0, 0.14);
    [
      [-0.3, -0.12],
      [-0.3, 0.12],
      [0.3, -0.12],
      [0.3, 0.12],
    ].forEach(([x, z]) => i3Box(g, cow, x, 0, z, 0.07, 0.4, 0.07));
  } else if (has(/ladder/)) {
    [-1, 1].forEach(
      s => (i3Box(g, dark, s * 0.16, 0, back + 0.1, 0.05, I3H, 0.05).rotation.x = -0.1),
    );
    for (let y = 0.25; y < I3H; y += 0.3)
      i3Box(g, wood, 0, y, back + 0.1 + y * 0.1, 0.32, 0.04, 0.04);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), i3Mat(0x0a0806));
    hole.position.set(0, I3H - 0.2, back + 0.02);
    g.add(hole);
  } else if (has(/candle/)) {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * w * 0.18,
        h = 0.1 + (i % 3) * 0.06;
      i3Cyl(g, i3Mat(0xf0e8d0), x, 0, (i % 2) * 0.08, 0.035, 0.035, h, 8);
      i3Flame(g, x, h, (i % 2) * 0.08, 0.14);
    }
    i3Light(g.position.x, 0.5, g.position.z, 0xffc070, 2, 3);
  } else if (has(/flower|plant/)) {
    i3Cyl(g, i3Mat(0x9a5a3a), 0, 0, 0, 0.16, 0.12, 0.25);
    const leaf = i3Mat(0x4a8a3a);
    for (let i = 0; i < 4; i++)
      i3Ball(g, leaf, Math.cos(i * 1.6) * 0.1, 0.38 + i * 0.05, Math.sin(i * 1.6) * 0.1, 0.13);
    if (has(/flower/))
      [0xe86a8a, 0xf0d050, 0xe8e0f0].forEach((c, i) =>
        i3Ball(g, i3Mat(c), Math.cos(i * 2.1) * 0.12, 0.55, Math.sin(i * 2.1) * 0.12, 0.06),
      );
  } else if (has(/statue/)) {
    i3Box(g, stone, 0, 0, 0, w * 0.6, 0.22, d * 0.6);
    const st = i3Mat(0xb0aca0);
    i3Cyl(g, st, 0, 0.22, 0, 0.12, 0.16, 0.6);
    i3Ball(g, st, 0, 0.94, 0, 0.11);
    i3Box(g, st, 0.16, 0.5, 0, 0.05, 0.5, 0.05).rotation.z = -0.3;
  } else if (has(/orb|scry/)) {
    i3Cyl(g, stone, 0, 0, 0, 0.12, 0.18, 0.6, 8);
    I3.orb = i3Ball(
      g,
      i3Mat(0x8ab0ff, {
        emissive: 0x4a70ff,
        emissiveIntensity: 0.9,
        transparent: true,
        opacity: 0.85,
      }),
      0,
      0.78,
      0,
      0.17,
    );
    i3Light(g.position.x, 1, g.position.z, 0x7a9aff, 3, 3.5);
  } else if (has(/rune/)) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.9, 6, 1),
      i3Mat(0x000000, {
        emissive: 0x9a7aff,
        emissiveIntensity: 1,
        transparent: true,
        opacity: 0.85,
      }),
    );
    r.rotation.x = -Math.PI / 2;
    r.scale.set(w * 0.55, d * 0.55, 1);
    r.position.y = 0.015;
    g.add(r);
    I3.rune = r;
  } else if (has(/kitchen/)) {
    i3Box(g, stone, 0, 0, 0, w, 0.5, d);
    i3Box(g, wood, 0, 0.5, 0, w + 0.04, 0.06, d + 0.04);
    i3Cyl(g, iron, 0, 0.56, -d * 0.2, 0.14, 0.12, 0.2);
    i3Box(g, i3Mat(0x8a5a2a), 0, 0.56, d * 0.22, 0.3, 0.03, 0.2);
    i3Flame(g, 0, 0.5, -d * 0.2, 0.22);
  } else if (has(/lantern|lamp/)) {
    i3Box(g, dark, 0, 0, 0, 0.06, 1.0, 0.06);
    i3Box(
      g,
      i3Mat(0x000000, { emissive: 0xffb050, emissiveIntensity: 1.2 }),
      0,
      1.0,
      0,
      0.18,
      0.22,
      0.18,
    );
    i3Light(g.position.x, 1.1, g.position.z, 0xffb050, 2.5, 3.5);
  } else {
    // Anything else: a solid block in its colour.
    i3Box(g, cloth, 0, 0, 0, w * 0.9, 0.45, d * 0.9);
  }
}

// The build grid on the floor, the door's keep-clear patch and outlines of placed furniture.
function i3Grid() {
  const g = new THREE.Group(),
    pts = [],
    y = 0.02;
  for (let x = FX0; x <= IW; x += FT)
    pts.push(x * T3S, y, IWALL * T3S, x * T3S, y, (IH - 40) * T3S);
  for (let z = FY0; z <= IH - 40; z += FT) pts.push(0, y, z * T3S, IW * T3S, y, z * T3S);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(
    new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }),
    ),
  );
  const keep = new THREE.Mesh(
    new THREE.PlaneGeometry(80 * T3S, 40 * T3S),
    new THREE.MeshBasicMaterial({
      color: 0xc83c28,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  keep.rotation.x = -Math.PI / 2;
  keep.position.set((IW / 2) * T3S, 0.022, (IH - 60) * T3S);
  g.add(keep);
  I3.outlines = [];
  IN.room.props.forEach(q => {
    if (!q.decor) return;
    const x0 = q.x * T3S + 0.03,
      x1 = (q.x + q.w) * T3S - 0.03,
      z0 = q.y * T3S + 0.03,
      z1 = (q.y + q.h) * T3S - 0.03,
      lg = new THREE.BufferGeometry().setFromPoints(
        [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
          [x0, z0],
        ].map(([x, z]) => new THREE.Vector3(x, 0.03, z)),
      ),
      ln = new THREE.Line(
        lg,
        new THREE.LineDashedMaterial({ color: 0xffd34d, dashSize: 0.12, gapSize: 0.08 }),
      );
    ln.computeLineDistances();
    ln.userData.d = q.decor;
    g.add(ln);
    I3.outlines.push(ln);
  });
  return g;
}

// ---------- every frame ----------
function i3Draw() {
  if (!I3 || I3.IN !== IN) i3Build();
  if (I3.sig !== i3Sig()) i3Furnish();
  const wrap = document.querySelector('#inside .iwrap'),
    cv = T3.ren.domElement,
    W = wrap.clientWidth,
    H = wrap.clientHeight,
    dpr = gfxDpr();
  if (cv.parentNode !== wrap) wrap.prepend(cv);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    T3.ren.setPixelRatio(dpr);
    T3.ren.setSize(W, H, false);
  }
  const now = performance.now() / 1000,
    dt = Math.min(0.05, I3.clock ? now - I3.clock : 0);
  I3.clock = now;
  // Fit the whole room between the title bar and the panel below.
  const pan = document.getElementById('ipan'),
    bot = Math.max(60, pan && !pan.hidden ? pan.offsetHeight + 20 : 0);
  i3Fit(W, H, 56, bot);
  i3Follow(dt);
  // Fires flicker, the orb and rune circle pulse, windows follow the time of day.
  const t = now;
  I3.flames.forEach((f, i) => {
    const u = f.userData.flame,
      k = 1 + Math.sin(t * 13 + i * 2.3) * 0.08 + Math.sin(t * 7.1 + i) * 0.06;
    f.scale.set(u.s * 0.66 * k, u.s * k, 1);
    f.position.y = u.y + (k - 1) * u.s * 0.3;
  });
  I3.lights.forEach(
    (l, i) =>
      (l.intensity =
        l.userData.base * (0.85 + Math.sin(t * 9 + i * 1.7) * 0.1 + Math.sin(t * 23 + i) * 0.05)),
  );
  if (I3.orb) I3.orb.material.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.3;
  if (I3.rune) {
    I3.rune.rotation.z = t * 0.3;
    I3.rune.material.emissiveIntensity = 0.7 + Math.sin(t * 1.5) * 0.3;
  }
  const ph = typeof wxNow === 'function' ? wxNow().phase : 'day',
    night = ph === 'night' ? 1 : ph === 'dusk' || ph === 'dawn' ? 0.5 : 0;
  I3.glass.emissive.set(night > 0.7 ? 0x2a3a6a : night ? 0xffa860 : 0xffe2a8);
  I3.hemi.intensity = 1.5 - night * 0.6;
  I3.sun.intensity = 1.5 - night * 0.9;
  I3.sun.color.set(night > 0.7 ? 0x8a9ad0 : 0xffe8c8);
  // Build mode: the grid, and the piece being moved picked out.
  I3.grid.visible = !!IN.build;
  I3.outlines.forEach(l => l.material.color.set(l.userData.d === IN.bsel ? 0xffffff : 0xffd34d));
  i3Men(dt);
  // The gold ring under the selected piece of furniture.
  const sq = IN.sel && IN.sel.q;
  I3.selRing.visible = !!sq && !IN.build;
  if (sq) {
    I3.selRing.position.set((sq.x + sq.w / 2) * T3S, 0.03, (sq.y + sq.h / 2) * T3S);
    I3.selRing.scale.set((sq.w * T3S) / 1.6 + 0.2, (sq.h * T3S) / 1.6 + 0.2, 1);
    I3.selRing.material.opacity = 0.6 + Math.sin(t * 5) * 0.3;
  }
  T3.ren.render(I3.scene, I3.cam);
  t3Verify();
  i3Overlay(W, H);
}
// Camera placement: tilted like the town, far enough back that the room fits the free part of
// the screen, and shifted so the room sits in the middle of it.
function i3Fit(W, H, top, bot) {
  const key = [W, H, top, bot].join(',');
  if (I3.fit === key) return;
  I3.fit = key;
  const cam = I3.cam,
    portrait = H > W,
    cx = (IW / 2) * T3S,
    cz = ((IH + 40) / 2) * T3S,
    pts = [
      [0, 0, I3BACK],
      [IW * T3S, 0, I3BACK],
      [0, I3H, I3BACK],
      [IW * T3S, I3H, I3BACK],
      [0, 0, IH * T3S + 0.3],
      [IW * T3S, 0, IH * T3S + 0.3],
    ].map(p => new THREE.Vector3(...p)),
    room = H - top - bot;
  cam.aspect = W / H;
  cam.fov = portrait ? 34 : 30;
  cam.clearViewOffset();
  const place = dist => {
    cam.position.set(cx, dist * 0.8, cz + dist * 0.6);
    cam.lookAt(cx, 0, cz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    let x0 = 1,
      x1 = -1,
      y0 = 1,
      y1 = -1;
    pts.forEach(p => {
      const v = p.clone().project(cam);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    });
    return { x0, x1, y0, y1 };
  };
  // Grow the distance until the room's width and height fit, with a small margin.
  let dist = 8,
    b = place(dist);
  for (let i = 0; i < 60; i++) {
    const wpx = ((b.x1 - b.x0) / 2) * W,
      hpx = ((b.y1 - b.y0) / 2) * H;
    if (wpx <= W * 0.96 && hpx <= room * 0.98) break;
    dist *= 1.04;
    b = place(dist);
  }
  // Centre it in the free band between the bars.
  const mid = ((1 - (b.y0 + b.y1) / 2) / 2) * H,
    want = top + room / 2;
  cam.setViewOffset(W, H, 0, mid - want, W, H);
  cam.updateProjectionMatrix();
  I3.dist = dist;
}
// Each frame: closer in, following you around the room; the whole room while building.
function i3Follow(dt) {
  const cam = I3.cam,
    cx = (IW / 2) * T3S,
    cz = ((IH + 40) / 2) * T3S,
    z = IN.build ? 1 : 0.72,
    you = IN.you,
    tx =
      cx +
      Math.max(-1, Math.min(1, ((you ? you.x : IW / 2) * T3S - cx) / (cx || 1))) * cx * (1 - z),
    tz = cz + Math.max(-1, Math.min(1, ((you ? you.y : IH / 2) * T3S - cz) / 4)) * 4 * (1 - z),
    k = I3.look ? Math.min(1, dt * 4) : 1;
  I3.look = I3.look || { x: tx, z: tz, d: I3.dist * z };
  I3.look.x += (tx - I3.look.x) * k;
  I3.look.z += (tz - I3.look.z) * k;
  I3.look.d += (I3.dist * z - I3.look.d) * k;
  cam.position.set(I3.look.x, I3.look.d * 0.8, I3.look.z + I3.look.d * 0.6);
  cam.lookAt(I3.look.x, 0, I3.look.z);
  cam.updateMatrixWorld();
}
// Everyone in the room, animated, facing the way they walk; rings under you and whoever you
// have picked.
function i3Men(dt) {
  const seen = new Set();
  IN.men.forEach(m => {
    seen.add(m);
    let f = I3.men.get(m);
    if (!f) {
      const c = m.c || { name: 'Visitor', role: 'support' };
      f = t3Man({ ...m, c: RCOL[c.role] ? c : { ...c, role: Object.keys(RCOL)[0] } }, I3.scene);
      f.c = m.c;
      f.px = m.x;
      f.py = m.y;
      f.yaw = 0;
      I3.men.set(m, f);
    }
    const dx = m.x - f.px,
      dy = m.y - f.py;
    f.px = m.x;
    f.py = m.y;
    if (Math.hypot(dx, dy) > 0.01) f.yaw = Math.atan2(dx, dy);
    else if (IN.sel && IN.sel.m === m && IN.you) f.yaw = Math.atan2(IN.you.x - m.x, IN.you.y - m.y);
    else if (m.mine && IN.sel && IN.sel.m) f.yaw = Math.atan2(IN.sel.m.x - m.x, IN.sel.m.y - m.y);
    let d = f.yaw - f.o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.o.rotation.y += d * Math.min(1, dt * 12);
    f.g.position.set(m.x * T3S, 0, m.y * T3S);
    const want = m.mv ? (m.mine ? 'run' : 'walk') : 'idle';
    if (want !== f.cur) {
      f.act[want].reset().fadeIn(0.15).play();
      f.act[f.cur].fadeOut(0.15);
      f.cur = want;
    }
    f.mixer.update(dt);
    const sel = IN.sel && IN.sel.m === m;
    f.ring.material.color.set(
      m.mine ? '#ffd34d' : sel ? '#ffffff' : m.c ? RCOL[m.c.role] : '#c9bda8',
    );
    f.ring.material.opacity = m.mine || sel ? 0.95 : 0.45;
  });
  I3.men.forEach((f, m) => {
    if (seen.has(m)) return;
    I3.scene.remove(f.g);
    I3.men.delete(m);
  });
}
// Names, speech, piece icons and the tap ripple, on the 2D canvas over the view.
function i3Overlay(W, H) {
  const cv = document.getElementById('icv'),
    dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const g = cv.getContext('2d'),
    v = new THREE.Vector3(),
    scr = (x, y, z) => {
      v.set(x, y, z).project(I3.cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
    };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // A small icon over each piece, so what it is reads at a glance.
  IN.room.props.forEach(q => {
    const ic = q.e || q.icon;
    if (!ic) return;
    const p = scr((q.x + q.w / 2) * T3S, 0.95, (q.y + q.h / 2) * T3S),
      on = IN.sel && IN.sel.q === q;
    g.globalAlpha = on ? 1 : 0.7;
    g.font = (on ? 20 : 13) + 'px ' + EMOJI_FONT;
    g.fillText(ic, p.x, p.y);
  });
  g.globalAlpha = 1;
  I3.scr = [];
  IN.men.forEach(m => {
    const head = scr(m.x * T3S, 1.2, m.y * T3S),
      foot = scr(m.x * T3S, 0, m.y * T3S);
    I3.scr.push({ m, head, foot });
    const nm = m.c ? m.c.name : 'You';
    g.font = '600 11px system-ui, sans-serif';
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 3;
    g.fillStyle = m.mine ? '#ffd34d' : '#fff';
    g.strokeText(nm, head.x, head.y - 6);
    g.fillText(nm, head.x, head.y - 6);
    if (m.say) {
      g.font = '18px ' + EMOJI_FONT;
      g.fillText(m.say.s, head.x + 18, head.y - 20);
    }
  });
  if (IN.tap && IN.tap.t > 0) {
    const c = scr(IN.tap.x * T3S, 0, IN.tap.y * T3S),
      e = scr(IN.tap.x * T3S + 0.4, 0, IN.tap.y * T3S),
      r = Math.max(6, Math.hypot(e.x - c.x, e.y - c.y)) * (1.1 - IN.tap.t);
    g.strokeStyle = `rgba(255,211,77,${IN.tap.t * 2})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(c.x, c.y, r, r * 0.6, 0, 0, 7);
    g.stroke();
  }
  // A soft vignette.
  const vg = g.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.4,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}
// A tap on the screen as a room point: a person (feet to head), then furniture, then the floor.
function i3Pick(px, py) {
  if (!I3) return null;
  if (!IN.build) {
    const seg = (a, b) => {
        const vx = b.x - a.x,
          vy = b.y - a.y,
          t = Math.max(
            0,
            Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)),
          );
        return Math.hypot(a.x + vx * t - px, a.y + vy * t - py);
      },
      near = (I3.scr || [])
        .filter(s => s.m !== IN.you)
        .map(s => ({ s, d: seg(s.foot, s.head) }))
        .filter(a => a.d < 24)
        .sort((a, b) => a.d - b.d)[0];
    if (near) return { x: near.s.m.x, y: near.s.m.y };
  }
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight,
    ray = new THREE.Raycaster();
  // The view is shifted with a view offset, which the ray must follow.
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), I3.cam);
  const hits = ray.intersectObjects(I3.pieces, true);
  for (const h of hits) {
    let o = h.object;
    while (o && !o.userData.q) o = o.parent;
    const q = o && o.userData.q;
    if (!q || (IN.build && !q.decor) || (IN.build && IN.pick)) continue;
    return { x: q.x + q.w / 2, y: q.y + q.h / 2 };
  }
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}
