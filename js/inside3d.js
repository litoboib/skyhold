// Building interiors in 3D (js/interior.js holds the room, its people and the rules). The room is
// seen from a high, tilted camera, like the town: a cutaway with the front wall knocked down to a
// low sill. Furniture is built from simple shapes by what it is (fires, beds, tables, shelves,
// barrels...: js/inside3dpieces.js, from the parts in js/inside3dparts.js). Gameplay stays in room coordinates; a 2D canvas laid over the view carries names,
// speech and the tap ripple. Without WebGL, or with "3D view" off, the 2D room is drawn instead.
import { have } from './core.js';
import { T3S } from './dom.js';
import { FT, FX0, FY0, IH, IW, IWALL } from './interiorroom.js';
import { IN } from './interior.js';
import { T3, t3Want } from './town3d.js';
import { gfxLight } from './town3dgfx.js';
import { t3Merge } from './town3dkit.js';
import { t3Free } from './town3dfree.js';
import { d3Tex } from './delve3d.js';
import { i3Mat, i3Box, i3TexMesh } from './inside3dparts.js';
import { i3Piece } from './inside3dpieces.js';

/** @type {Inside3D | null} */
export let I3 = null;
export const I3H = 2.4, // wall height, in 3D units
  I3BACK = 40 * T3S; // the back wall's face (room y = 40)
export const i3Want = () => !!IN && t3Want() && !!T3 && T3.ready;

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
