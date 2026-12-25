// The street of the opening in 3D (js/openingstreet.js has its map and its fight): Stonebridge's own
// houses on both sides of a cobbled road by the last light of the day, lamps, and the barricade at
// its north end where others go on fighting. js/delve3d.js calls streetBuild instead of building
// halls. Where the houses have not come (or never will: the single-file game has none), plain ones
// from the kit stand.
import { T3S } from './dom.js';
import { STREET } from './openingdata.js';
import { townModel } from './openingstage.js';
import { cobbleStones, cobbles, solid } from './square3dground.js';
import { gfxLight } from './town3dgfx.js';
import { t3Batch, t3Merge } from './town3dkit.js';
import { t3Free } from './town3dfree.js';

const HALF = Math.PI / 2,
  WEST = STREET.road.x * T3S,
  EAST = (STREET.road.x + STREET.road.w) * T3S;
// Each house: the model, where the middle of its front stands (x, z), which way it faces (radians
// from south), its size, and the kit's stand-in for it ([width, height, depth]).
/** @type {[string, number, number, number, number, [number, number, number]][]} */
const HOUSES = [
  ['house-e', WEST, 5.6, HALF, 3, [3.7, 2.3, 3.6]],
  ['house-c', EAST, 5.6, -HALF, 2.5, [3.7, 2.2, 2.7]],
  ['house-a', WEST, 10.5, HALF, 3.8, [2.4, 2.6, 2.8]],
  ['house-a', EAST, 10.5, -HALF, 3.9, [2.4, 2.6, 2.8]],
  ['house-c', WEST, 15.75, HALF, 3, [4.4, 2.5, 3.2]],
  ['house-e', EAST, 15.75, -HALF, 3.6, [4.4, 2.6, 4.2]],
  ['house-a', WEST - 1.5, 19.4, HALF, 3.6, [2.3, 2.5, 2.6]],
  ['house-e', WEST - 1.5, 22.8, HALF, 3.2, [3.9, 2.5, 3.8]],
  ['house-c', EAST + 1.5, 20.4, -HALF, 3, [4.4, 2.5, 3.2]],
  // Beyond the barricade, and behind the first row.
  ['house-a', WEST, 1.6, HALF, 3.7, [2.3, 2.5, 2.7]],
  ['house-a', EAST, 1.8, -HALF, 3.6, [2.3, 2.5, 2.7]],
  ['house-c', WEST + 1.2, -3.4, 0, 3.2, [4.6, 2.5, 3.2]],
  ['house-a', EAST - 1, -3.6, 0, 3.7, [2.3, 2.5, 2.7]],
  ['house-a', -0.6, 8.2, HALF, 3.7, [2.3, 2.5, 2.7]],
  ['house-a', 20.2, 13.6, -HALF, 3.7, [2.3, 2.5, 2.7]],
];
const LAMPS = [
  [WEST + 0.35, 13.1],
  [EAST - 0.35, 8.6],
  [EAST + 1.1, 18.4],
];
const NAMES = ['house-a', 'house-c', 'house-e', 'lamp'];

/** @type {Record<string, Promise<any>> | null} */
let coming = null;
/** Sends for the houses before the fight, so that they stand when it opens. */
export function streetAhead() {
  coming ||= Object.fromEntries(NAMES.map(n => [n, townModel(n)]));
}

/** @param {Delve3D} view */
export function streetBuild(view) {
  const scene = view.scene;
  scene.background = new THREE.Color(0x3a3346);
  scene.fog = new THREE.Fog(0x3a3346, 12, 27);
  // The last light of the day, low and warm, over a cool sky.
  if (view.hemi) {
    view.hemi.color.set(0xa9b2ea);
    view.hemi.groundColor.set(0x4a3528);
    view.hemi.intensity = 1.6;
  }
  const sun = new THREE.DirectionalLight(0xffc094, 2.1);
  gfxLight(sun, 1024);
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 1,
    far: 50,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  view.sun = sun;
  if (view.spot) view.spot.visible = false;
  scene.add(sun, sun.target);
  const ground = solid(
    new THREE.PlaneGeometry(48, 48),
    cobbles(48, 0xb0a9a4, cobbleStones()),
    false,
  );
  ground.rotation.x = -HALF;
  ground.position.set((STREET.w * T3S) / 2, 0, 11);
  scene.add(ground, barricade());

  /** @type {{ box: any, mats: any[], hidden: boolean }[]} */
  const walls = [];
  const stands = HOUSES.map(([, x, z, turn, , size]) => {
    const g = kitHouse(x, z, turn, size);
    scene.add(g);
    walls.push(wallOf(g));
    return g;
  });
  streetAhead();
  const mine = /** @type {Record<string, Promise<any>>} */ (coming);
  coming = null; // (what this street has is freed with it)
  for (const name of NAMES)
    void mine[name].then(model => {
      if (!model) return;
      if (view.scene.userData.gone) return t3Free(model);
      if (name === 'lamp') return LAMPS.forEach(([x, z]) => scene.add(put(model, x, z, 0, 1.15)));
      HOUSES.forEach(([n, x, z, turn, k], i) => {
        if (n !== name) return;
        const o = put(model, x, z, turn, k);
        scene.remove(stands[i]);
        t3Free(stands[i]);
        scene.add(o);
        walls[i] = wallOf(o);
      });
    });
  // A house between the camera and the one you are fades, as in the town.
  view.step = look => {
    const from = view.cam.position,
      to = new THREE.Vector3(look.x, 0.8, look.z),
      ray = new THREE.Raycaster(to, from.clone().sub(to).normalize()).ray,
      hit = new THREE.Vector3();
    for (const w of walls) {
      const hide = !!ray.intersectBox(w.box, hit);
      if (hide === w.hidden) continue;
      w.hidden = hide;
      for (const m of w.mats)
        Object.assign(m, {
          transparent: hide,
          opacity: hide ? 0.2 : 1,
          depthWrite: !hide,
          needsUpdate: true,
        });
    }
  };
}
/** A town model with the middle of its front at (x, z), facing turn, its feet on the ground. */
function put(/** @type {any} */ model, x = 0, z = 0, turn = 0, k = 1) {
  const o = model.clone(),
    g = new THREE.Group(),
    box = new THREE.Box3().setFromObject(o);
  // (Its own paint: each fades by itself.)
  o.traverse((/** @type {any} */ m) => m.isMesh && (m.material = m.material.clone()));
  o.position.set(0, -box.min.y, turn ? -box.max.z : 0);
  g.add(o);
  g.scale.setScalar(k);
  g.rotation.y = turn;
  g.position.set(x, 0, z);
  g.updateMatrixWorld(true);
  return g;
}
function wallOf(/** @type {any} */ g) {
  /** @type {any[]} */
  const mats = [];
  g.updateMatrixWorld(true);
  g.traverse((/** @type {any} */ m) => m.isMesh && mats.push(m.material));
  return { box: new THREE.Box3().setFromObject(g), mats, hidden: false };
}
// A plain house from the kit: one row of walls towards the road and one behind it, under a roof.
function kitHouse(
  /** @type {number} */ x,
  /** @type {number} */ z,
  turn = 0,
  [w, h, d] = [2, 2, 2],
) {
  const b = t3Batch(),
    n = Math.max(2, Math.round(w / 1.2)),
    tint = Math.round(x + z) % 2 ? '#7d4438' : '#4d5a78';
  for (let i = 0; i < n; i++)
    for (const back of [0, 1]) {
      const at = [(i - (n - 1) / 2) * (w / n), -d / 4 - (back * d) / 2];
      b.add(
        back ? 'wall' : i === Math.floor(n / 2) ? 'wall-door' : 'wall-window',
        ...[at[0], 0, at[1]],
        back ? 0 : 2,
        [w / n, h * 0.55, d / 2],
      );
      b.add('roof-high-side', at[0], h * 0.55, at[1], back ? 3 : 1, [w / n, h * 0.5, d / 2], tint);
    }
  const g = b.done();
  g.rotation.y = turn;
  g.position.set(x, 0, z);
  return g;
}
// Carts' boards, crates and barrels heaped across the road.
function barricade() {
  const g = new THREE.Group(),
    wood = new THREE.MeshLambertMaterial({ color: 0x7a5636 }),
    dark = new THREE.MeshLambertMaterial({ color: 0x4d3524 }),
    z = STREET.road.y * T3S - 0.35;
  for (let i = 0; i < 9; i++) {
    const x = WEST + 0.35 + i * 0.66,
      s = 0.5 + ((i * 7) % 4) * 0.07,
      crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), i % 3 ? wood : dark);
    crate.position.set(x, s / 2, z + ((i * 5) % 3) * 0.12);
    crate.rotation.y = i * 1.3;
    g.add(crate);
    if (i % 3 === 1) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), dark);
      top.position.set(x + 0.2, s + 0.2, z + 0.1);
      top.rotation.y = i;
      g.add(top);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.2), i % 2 ? wood : dark);
    board.position.set(x, 0.55 + (i % 3) * 0.12, z + 0.42);
    board.rotation.set(0.2, (i % 3) * 0.2 - 0.2, ((i * 3) % 5) * 0.16 - 0.32);
    g.add(board);
  }
  g.traverse((/** @type {any} */ m) => m.isMesh && (m.castShadow = m.receiveShadow = true));
  t3Merge(g);
  return g;
}
