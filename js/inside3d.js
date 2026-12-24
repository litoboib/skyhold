// Building interiors in 3D (js/interior.js holds the room, its people and the rules). The room is
// seen from a high, tilted camera, like the town: a cutaway with the front wall knocked down to a
// low sill. Furniture is built from simple shapes by what it is (fires, beds, tables, shelves,
// barrels...). Gameplay stays in room coordinates; a 2D canvas laid over the view carries names,
// speech and the tap ripple. Without WebGL, or with "3D view" off, the 2D room is drawn instead.
import { have } from './core.js';
import { T3S } from './dom.js';
import { FT, FX0, FY0, IH, IW, IWALL } from './interiorroom.js';
import { IN } from './interior.js';
import { T3, gfxLight, t3Free, t3Merge, t3Want } from './town3d.js';
import { T3Q } from './town3dfig.js';
import { d3Flame, d3Tex } from './delve3d.js';

/** @type {Inside3D | null} */
export let I3 = null;
export const I3H = 2.4, // wall height, in 3D units
  I3BACK = 40 * T3S; // the back wall's face (room y = 40)
export const i3Want = () => !!IN && t3Want() && !!T3 && T3.ready;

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
  have(I3);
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
  have(I3);
  if (I3.lights.length >= 4) return;
  const l = new THREE.PointLight(col, power, range, 1.6);
  l.position.set(x, y, z);
  l.userData.base = power;
  I3.scene.add(l);
  I3.lights.push(l);
}

// A piece of Quaternius' furniture (n is p: and its name, packed by scripts/props3d.mjs), fitted to the space
// it stands in: by default sized as the champions are (T3Q) but never past the w × d it was given;
// with fill, stretched to exactly w × d (fill 'x': only along w), and to height h if given. Its base sits at y0. False
// when the piece is not packed, so the drawn shapes stand in.
const I3BOX = new Map();
function i3Kit(g, n, w, d, o = {}) {
  have(T3);
  const parts = T3.kit[n];
  if (!parts) return false;
  let b = I3BOX.get(n);
  if (!b) {
    b = new THREE.Box3();
    parts.forEach(p => {
      p.geo.computeBoundingBox();
      const pb = p.geo.boundingBox;
      if (pb) b.union(pb);
    });
    I3BOX.set(n, b);
  }
  const size = b.getSize(new THREE.Vector3()),
    turn = o.turn ? 1 : 0, // a quarter turn: the piece's x along the room's depth
    bx = turn ? size.z : size.x,
    bz = turn ? size.x : size.z,
    k = Math.min(T3Q * (o.s || 1), w / bx, d / bz),
    sx = o.fill ? w / bx : k,
    sz = o.fill === true ? d / bz : k,
    sy = o.h ? o.h / size.y : o.fill ? Math.min(sx, sz) : k;
  const m4 = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x || 0, o.y0 || 0, o.z || 0),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (turn * Math.PI) / 2),
      new THREE.Vector3(turn ? sz : sx, sy, turn ? sx : sz),
    ),
    // the piece's centre on the floor, at the origin before it is moved
    c = new THREE.Matrix4().makeTranslation(
      -(b.min.x + b.max.x) / 2,
      -b.min.y,
      -(b.min.z + b.max.z) / 2,
    );
  m4.multiply(c);
  parts.forEach(p => {
    const m = new THREE.Mesh(p.geo.clone().applyMatrix4(m4), p.mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  });
  return size.y * sy;
}

// ---------- the room ----------
export function i3Build() {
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
  const glass = I3.glass;
  [80, IW - 80].forEach(x => {
    i3Box(deco, beam, x * T3S, 0.95, I3BACK + 0.02, 1.2, 0.95, 0.1);
    i3Box(deco, glass, x * T3S, 1.02, I3BACK + 0.05, 1.0, 0.8, 0.06);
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
  t3Merge(deco);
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
export function i3Dispose() {
  if (T3 && T3.ren.domElement.closest('#inside')) T3.ren.domElement.remove();
  if (!I3) return;
  // Everything drawn carries a geometry and material(s) to free; figures share theirs.
  t3Free(I3.scene);
  I3 = null;
}
// The furniture, rebuilt whenever a piece is placed, moved or stored.
export function i3Furnish() {
  have(I3);
  if (I3.furn) {
    I3.scene.remove(I3.furn);
    t3Free(I3.furn);
    const scene = I3.scene;
    I3.lights.forEach(l => scene.remove(l));
  }
  I3.flames = [];
  I3.lights = [];
  const furn = (I3.furn = new THREE.Group()),
    /** @type {import('three').Object3D[]} */
    pieces = (I3.pieces = []);
  IN.room.props.forEach(q => {
    const g = new THREE.Group();
    g.position.set((q.x + q.w / 2) * T3S, 0, (q.y + q.h / 2) * T3S);
    i3Piece(g, q, q.w * T3S, q.h * T3S);
    t3Merge(g);
    g.userData.q = q;
    furn.add(g);
    pieces.push(g);
  });
  I3.grid = i3Grid();
  I3.furn.add(I3.grid);
  I3.scene.add(I3.furn);
  I3.sig = i3Sig();
}
export const i3Sig = () => IN.room.props.map(q => q.n + q.x + ',' + q.y).join('|');

// What each piece of furniture looks like, by its name: the first entry whose test fits builds
// it (a regular expression tests the lower-case name). A test that places a model piece
// (i3Kit) builds it as it tests; when the model is missing, the drawn version after it is used.
/** @type {[RegExp | ((p: I3P) => unknown), (p: I3P) => void][]} */
const I3PIECES = [
  [
    ({ q, has }) => q.solid === false && !has(/rune/),
    ({ g, w, d, cloth }) => {
      // A rug, with a woven border.
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cloth);
      rug.rotation.x = -Math.PI / 2;
      rug.position.y = 0.012;
      rug.receiveShadow = true;
      g.add(rug);
      const b = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 0.9, 4, 1, Math.PI / 4),
        i3Mat(0xf0d8a8),
      );
      b.rotation.x = -Math.PI / 2;
      b.scale.set(w * 0.72, d * 0.72, 1);
      b.position.y = 0.016;
      g.add(b);
    },
  ],
  [
    /hearth|fireplace|forge fire/,
    ({ g, w, d, dark, stone, has }) => {
      // A stone hearth against the wall with a fire in its mouth.
      const h = has(/forge/) ? 0.7 : 1.3;
      i3Box(g, stone, 0, 0, 0, w, h, d * 0.9);
      i3Box(g, i3Mat(0x1a120e), 0, 0.12, d * 0.3, w * 0.6, h * 0.5, d * 0.32);
      if (!has(/forge/)) i3Box(g, stone, 0, h, -d * 0.15, w * 0.5, I3H - h, d * 0.5);
      i3Box(g, dark, 0, h - 0.02, 0, w + 0.1, 0.1, d * 0.95);
      i3Flame(g, 0, has(/forge/) ? h : 0.12, has(/forge/) ? 0 : d * 0.32, has(/forge/) ? 0.7 : 0.6);
      i3Light(g.position.x, 0.8, g.position.z + d * 0.5, 0xff9a40, 7, 6);
    },
  ],
  [
    /brazier/,
    ({ g, w, iron }) => {
      [-1, 0, 1].forEach(i =>
        i3Box(g, iron, i * 0.12, 0, Math.abs(i) * 0.08 - 0.04, 0.05, 0.5, 0.05),
      );
      i3Cyl(g, iron, 0, 0.45, 0, w * 0.45, w * 0.25, 0.18);
      i3Flame(g, 0, 0.6, 0, 0.55);
      i3Light(g.position.x, 0.9, g.position.z, 0xff9a40, 5, 5);
    },
  ],
  [
    /bunk|cots|rooms|bed/,
    ({ g, w, d, dark, cloth, has }) => {
      // Beds along their long side; the "rooms" of the lodge are a row of them.
      const k = has(/rooms/) ? 2 : 1;
      for (let i = 0; i < k; i++) {
        const bz = (i + 0.5) * (d / k) - d / 2,
          bd = d / k - 0.12;
        if (i3Kit(g, 'p:Bed_Twin1', w, bd, { z: bz })) continue;
        i3Box(g, dark, 0, 0, bz, w, 0.28, bd);
        i3Box(g, i3Mat(0xe8dcc4), 0, 0.28, bz, w - 0.1, 0.1, bd - 0.1);
        i3Box(g, cloth, 0, 0.36, bz + bd * 0.12, w - 0.06, 0.06, bd * 0.7);
        i3Box(g, i3Mat(0xf4ecd8), 0, 0.36, bz - bd / 2 + 0.2, w * 0.6, 0.1, 0.24);
        i3Box(g, dark, 0, 0, bz - bd / 2 + 0.03, w, 0.55, 0.06);
      }
      if (has(/bunk/) && i3Kit(g, 'p:Bed_Twin1', w, d, { y0: 0.78 }))
        [-1, 1].forEach(sx =>
          [-1, 1].forEach(sz =>
            i3Box(g, dark, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.07, 0.82, 0.07),
          ),
        );
      else if (has(/bunk/)) {
        [-1, 1].forEach(s => i3Box(g, dark, s * (w / 2 - 0.04), 0, d / 2 - 0.04, 0.06, 1.1, 0.06));
        i3Box(g, dark, 0, 0.85, 0, w, 0.1, d);
        i3Box(g, i3Mat(0xe8dcc4), 0, 0.95, 0, w - 0.1, 0.08, d - 0.1);
        i3Box(g, cloth, 0, 1.03, d * 0.12, w - 0.06, 0.05, d * 0.7);
      }
    },
  ],
  [
    ({ has }) => has(/couch|bench/) && !has(/workbench|tinker/),
    ({ g, w, d, wood, cloth, back, has }) => {
      const soft = has(/couch/) ? cloth : wood;
      if (!has(/couch/) && i3Kit(g, 'p:Bench', w, d, { fill: true, h: 0.4 })) return;
      i3Box(g, soft, 0, 0, 0.04, w, 0.3, d * 0.8);
      i3Box(g, soft, 0, 0, back + 0.02, w, has(/couch/) ? 0.62 : 0.5, 0.14);
      if (has(/couch/))
        [-1, 1].forEach(s => i3Box(g, soft, s * (w / 2 - 0.07), 0, 0.04, 0.14, 0.42, d * 0.8));
    },
  ],
  // (a turned chair would face the wall; the drawn one stands in when the piece is missing)
  [({ g, w, d, has }) => has(/chair/) && i3Kit(g, 'p:Chair_1', w, d), () => {}],
  [
    /chair/,
    ({ g, w, d, wood, dark }) => {
      const cw = w * 0.5,
        cd = d * 0.5;
      i3Box(g, wood, 0, 0.26, 0, cw, 0.06, cd);
      [-1, 1].forEach(sx =>
        [-1, 1].forEach(sz =>
          i3Box(g, dark, sx * (cw / 2 - 0.04), 0, sz * (cd / 2 - 0.04), 0.06, 0.26, 0.06),
        ),
      );
      i3Box(g, wood, 0, 0.32, -cd / 2 + 0.03, cw, 0.42, 0.06);
    },
  ],
  // (the smith's anvil, a little large so it reads from the high camera)
  [({ g, w, d, has }) => has(/anvil/) && i3Kit(g, 'p:Anvil', w, d, { s: 1.4 }), () => {}],
  [
    /anvil/,
    ({ g, w, d, dark, iron }) => {
      i3Box(g, dark, 0, 0, 0, w * 0.5, 0.25, d * 0.5);
      i3Box(g, iron, 0, 0.25, 0, w * 0.32, 0.14, d * 0.32);
      i3Box(g, iron, 0, 0.39, 0, w * 0.9, 0.12, d * 0.55);
      i3Cyl(g, iron, w * 0.45, 0.39, 0, 0.02, d * 0.25, 0.12, 4);
    },
  ],
  [
    /table|desk|workbench|tinker/,
    ({ g, w, d, wood, has, table, clutter }) => {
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
    },
  ],
  // (a stand of swords and spears)
  [
    ({ g, w, d, has }) => has(/weapon rack/) && i3Kit(g, 'p:WeaponStand', w, d, { turn: d > w }),
    () => {},
  ],
  [
    /rack|bow/,
    ({ g, w, d, wood, dark, iron, back, has }) => {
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
    },
  ],
  // (stretched along the wall it stands against)
  [
    ({ g, w, d, has }) =>
      has(/bookshel/) && i3Kit(g, 'p:Bookcase_2', w, d, { fill: 'x', h: 1.7, z: -d / 2 + 0.16 }),
    () => {},
  ],
  [
    /shel|bottles|books|gear|roster|fallen|map/,
    ({ g, w, d, dark, stone, back, has }) => {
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
        // One material per colour, shared, so the shelf's items merge into a few meshes.
        const mats = cols.map(c => i3Mat(c));
        for (let r = 0; r <= rows; r++) {
          const y = 0.06 + r * (H / (rows + 0.2));
          i3Box(g, dark, 0, y - 0.04, 0, w - 0.1, 0.04, d * 0.78);
          if (r === rows) break;
          const k = Math.floor((w - 0.16) / 0.11);
          for (let i = 0; i < k; i++) {
            const bh = 0.18 + ((i * 7 + r * 3) % 5) * 0.03,
              m = mats[(i + r) % cols.length];
            if (has(/bottle/))
              i3Cyl(g, m, -w / 2 + 0.13 + i * 0.11, y, 0, 0.035, 0.045, bh * 0.8, 8);
            else i3Box(g, m, -w / 2 + 0.13 + i * 0.11, y, -0.02, 0.08, bh, d * 0.55);
          }
        }
      }
    },
  ],
  [
    /armor stand/,
    ({ g, w, d, dark, iron }) => {
      i3Box(g, dark, 0, 0, 0, w * 0.6, 0.06, d * 0.5);
      i3Box(g, dark, 0, 0, 0, 0.06, 1.0, 0.06);
      i3Box(g, iron, 0, 0.55, 0, 0.42, 0.42, 0.24);
      i3Ball(g, iron, 0, 1.08, 0, 0.13);
      [-1, 1].forEach(s => i3Ball(g, iron, s * 0.24, 0.92, 0, 0.09));
    },
  ],
  // (a straw dummy on its post)
  [({ g, w, d, has }) => has(/dummy/) && i3Kit(g, 'p:Dummy', w, d), () => {}],
  [
    /dummy/,
    ({ g, dark }) => {
      i3Cyl(g, dark, 0, 0, 0, 0.04, 0.05, 1.1);
      i3Box(g, dark, 0, 0.75, 0, 0.7, 0.06, 0.06);
      i3Cyl(g, i3Mat(0xc8a060), 0, 0.4, 0, 0.17, 0.15, 0.45);
      i3Ball(g, i3Mat(0xc8a060), 0, 1.1, 0, 0.14);
      i3Cyl(g, i3Mat(0x8a3a2a), 0, 0.55, 0.12, 0.08, 0.08, 0.02).rotation.x = Math.PI / 2;
    },
  ],
  [
    /cauldron/,
    ({ g, w, d, iron }) => {
      const top = i3Kit(g, 'p:Cauldron', w, d, { s: 1.2 });
      if (!top) i3Cyl(g, iron, 0, 0.04, 0, w * 0.4, w * 0.3, 0.42, 16);
      const brew = new THREE.Mesh(
        new THREE.CircleGeometry(w * 0.36, 16),
        i3Mat(0x2a8a4a, { emissive: 0x2a8a4a, emissiveIntensity: 0.7 }),
      );
      if (top) brew.scale.setScalar((top * 0.5) / (w * 0.36));
      brew.rotation.x = -Math.PI / 2;
      brew.position.y = top ? top * 0.85 : 0.44;
      g.add(brew);
      i3Flame(g, 0, -0.02, 0, 0.3);
      i3Light(g.position.x, 0.8, g.position.z, 0x6aff8a, 2.5, 3);
    },
  ],
  // (a closed barrel; the smith's quench barrel stays open, with water in it)
  [({ g, w, d, has }) => has(/barrel/) && !has(/quench/) && i3Kit(g, 'p:Barrel', w, d), () => {}],
  [
    /barrel|bin/,
    ({ g, w, d, wood, iron, has }) => {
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
    },
  ],
  [
    /coal/,
    ({ g, w, d }) => {
      const c = i3Mat(0x2a2624);
      for (let i = 0; i < 7; i++)
        i3Ball(g, c, ((i % 3) - 1) * w * 0.25, 0.1, (Math.floor(i / 3) - 1) * d * 0.22, 0.17, 0.7);
      i3Ball(g, c, 0, 0.25, 0, 0.2, 0.8);
    },
  ],
  [
    ({ has }) => has(/crate/) && T3 && T3.kit['p:Crate_Wooden'],
    ({ g, w, d }) => {
      // A few crates, one stacked on another.
      const c = Math.min(w, d) * 0.5;
      i3Kit(g, 'p:Crate_Wooden', c, c, { x: -w * 0.22, z: -d * 0.18 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.9, c * 0.9, { x: w * 0.24, z: -d * 0.14 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.8, c * 0.8, { x: w * 0.1, z: d * 0.24 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.75, c * 0.75, { x: -w * 0.2, z: -d * 0.18, y0: c * 0.9 });
    },
  ],
  [
    /crate/,
    ({ g, w, d, wood, dark }) => {
      [
        [-0.22, 0, -0.2, 0.42],
        [0.22, 0, -0.15, 0.38],
        [0, 0.38, -0.18, 0.34],
        [0.05, 0, 0.25, 0.34],
      ].forEach(([x, y, z, s]) => {
        i3Box(g, wood, x * w * 1.5, y, z * d * 1.5, s, s, s);
        i3Box(g, dark, x * w * 1.5, y + s * 0.42, z * d * 1.5 + s / 2 + 0.005, s, 0.05, 0.01);
      });
    },
  ],
  [
    /hay/,
    ({ g, w, d }) => {
      const hay = i3Mat(0xd8b050);
      i3Box(g, hay, -w * 0.22, 0, 0, w * 0.45, 0.4, d * 0.8);
      i3Box(g, hay, w * 0.24, 0, 0.05, w * 0.42, 0.4, d * 0.7);
      i3Box(g, hay, 0, 0.4, 0, w * 0.45, 0.36, d * 0.7);
    },
  ],
  [
    /sack/,
    ({ g, w }) => {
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
    },
  ],
  [
    /stall/,
    ({ g, w, d, wood, dark }) => {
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
    },
  ],
  [
    /ladder/,
    ({ g, wood, dark, back }) => {
      [-1, 1].forEach(
        s => (i3Box(g, dark, s * 0.16, 0, back + 0.1, 0.05, I3H, 0.05).rotation.x = -0.1),
      );
      for (let y = 0.25; y < I3H; y += 0.3)
        i3Box(g, wood, 0, y, back + 0.1 + y * 0.1, 0.32, 0.04, 0.04);
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), i3Mat(0x0a0806));
      hole.position.set(0, I3H - 0.2, back + 0.02);
      g.add(hole);
    },
  ],
  [
    /candle/,
    ({ g, w }) => {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * w * 0.18,
          h = 0.1 + (i % 3) * 0.06;
        i3Cyl(g, i3Mat(0xf0e8d0), x, 0, (i % 2) * 0.08, 0.035, 0.035, h, 8);
        i3Flame(g, x, h, (i % 2) * 0.08, 0.14);
      }
      i3Light(g.position.x, 0.5, g.position.z, 0xffc070, 2, 3);
    },
  ],
  [
    /flower|plant/,
    ({ g, has }) => {
      i3Cyl(g, i3Mat(0x9a5a3a), 0, 0, 0, 0.16, 0.12, 0.25);
      const leaf = i3Mat(0x4a8a3a);
      for (let i = 0; i < 4; i++)
        i3Ball(g, leaf, Math.cos(i * 1.6) * 0.1, 0.38 + i * 0.05, Math.sin(i * 1.6) * 0.1, 0.13);
      if (has(/flower/))
        [0xe86a8a, 0xf0d050, 0xe8e0f0].forEach((c, i) =>
          i3Ball(g, i3Mat(c), Math.cos(i * 2.1) * 0.12, 0.55, Math.sin(i * 2.1) * 0.12, 0.06),
        );
    },
  ],
  [
    /statue/,
    ({ g, w, d, stone }) => {
      i3Box(g, stone, 0, 0, 0, w * 0.6, 0.22, d * 0.6);
      const st = i3Mat(0xb0aca0);
      i3Cyl(g, st, 0, 0.22, 0, 0.12, 0.16, 0.6);
      i3Ball(g, st, 0, 0.94, 0, 0.11);
      i3Box(g, st, 0.16, 0.5, 0, 0.05, 0.5, 0.05).rotation.z = -0.3;
    },
  ],
  [
    /orb|scry/,
    ({ g, stone }) => {
      i3Cyl(g, stone, 0, 0, 0, 0.12, 0.18, 0.6, 8);
      have(I3);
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
    },
  ],
  [
    /rune/,
    ({ g, w, d }) => {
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
      have(I3);
      I3.rune = r;
    },
  ],
  [
    /kitchen/,
    ({ g, w, d, wood, iron, stone }) => {
      i3Box(g, stone, 0, 0, 0, w, 0.5, d);
      i3Box(g, wood, 0, 0.5, 0, w + 0.04, 0.06, d + 0.04);
      i3Cyl(g, iron, 0, 0.56, -d * 0.2, 0.14, 0.12, 0.2);
      i3Box(g, i3Mat(0x8a5a2a), 0, 0.56, d * 0.22, 0.3, 0.03, 0.2);
      i3Flame(g, 0, 0.5, -d * 0.2, 0.22);
    },
  ],
  [
    /lantern|lamp/,
    ({ g, dark }) => {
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
    },
  ],
];
/**
 * What a piece's builder is given: its group g, the piece q (from IN.room.props), its footprint
 * w x d, its colour, ready materials, the back edge's z, has(re) to test its name, and helpers.
 * @typedef {import('three').MeshLambertMaterial} I3Mat
 * @typedef {{ g: import('three').Group, q: any, w: number, d: number, col: import('three').Color,
 *   wood: I3Mat, dark: I3Mat, iron: I3Mat, stone: I3Mat, cloth: I3Mat, back: number,
 *   has: (re: RegExp) => boolean, table: (h: number, top?: I3Mat) => number,
 *   clutter: (y: number, cols: string[], k?: number) => void }} I3P
 */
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
    if (
      top === wood &&
      i3Kit(g, has(/workbench|tinker/) ? 'p:Workbench' : 'p:Table_Large', w, d, { fill: true, h })
    )
      return h;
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
  const p = { g, q, w, d, col, wood, dark, iron, stone, cloth, back, has, table, clutter };
  for (const [test, build] of I3PIECES)
    if (test instanceof RegExp ? has(test) : test(p)) return build(p);
  // Anything else: a solid block in its colour.
  i3Box(g, cloth, 0, 0, 0, w * 0.9, 0.45, d * 0.9);
}

// The build grid on the floor, the door's keep-clear patch and outlines of placed furniture.
function i3Grid() {
  have(I3);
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
  /** @type {NonNullable<Inside3D['outlines']>} */
  const outlines = (I3.outlines = []);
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
    outlines.push(ln);
  });
  return g;
}
