// What stands on the goblin town's closed ground (the owner's models, 27 December 2026): burnt
// corners of houses, hide tents, and yards with a cooking pot, stolen goods and a banner behind a
// barricade. Each takes the place of one ruined house of the map (js/raidmap.js) and fills it, so
// that what stops a champion is what is seen there. Before the town hall stand the warchief's throne,
// banners and drums. Only to be seen: what is solid, and where, is js/townwalls.js's.
// Until the models have come (and in the single file, which has none) js/delve3dtown.js's own ruins
// stand there.
import { have } from './core.js';
import { T3 } from './town3d.js';
import { T3S } from './dom.js';
import { d3Fogged } from './delve3d.js';
import { shadeOwn } from './shade3d.js';
import { inHouse } from './townwalls.js';

const NEEDS = [
  'ruin',
  'tent',
  'loot',
  'banner',
  'campfire',
  'barricade',
  'throne',
  'greatbanner',
  'drum',
];
/** @typedef {{ x: number, y: number, w: number, h: number, rot: number, camp: number }} House */
/** @typedef {'ruin' | 'tent' | 'yard' | 'heap'} Kind */

/** What each house of the map is. One that stands into another is a heap of goods at its far end.
 * @param {House[]} houses @returns {{ kind: Kind, dx: number, dy: number }[]} */
export function goblinHomes(houses) {
  let alone = 0;
  return houses.map((h, i) => {
    const into = houses.find(
      (o, j) =>
        j < i && Math.abs(o.x - h.x) < (o.w + h.w) / 2.2 && Math.abs(o.y - h.y) < (o.h + h.h) / 2.2,
    );
    if (into) return { kind: 'heap', dx: Math.sign(h.x - into.x), dy: Math.sign(h.y - into.y) };
    return {
      kind: /** @type {Kind[]} */ (['ruin', 'tent', 'ruin', 'yard'])[alone++ % 4],
      dx: 0,
      dy: 0,
    };
  });
}
/** Where a spot of house h lies on the map, u and v from -0.5 to 0.5 across and down it.
 * @param {House} h @param {number} u @param {number} v */
const spot = (h, u, v) => {
  const c = Math.cos(h.rot),
    s = Math.sin(h.rot);
  return { x: h.x + u * h.w * c - v * h.h * s, y: h.y + u * h.w * s + v * h.h * c };
};
const POT = { u: -0.2, v: 0.12 }; // a yard's cooking pot
/** The map's fires (two to a house, in the houses' order), moved to where they suit what stands
 * there: under a yard's pot, and at the corners of a tent. Copies: the map stays as it is.
 * @template {{ x: number, y: number }} F @param {{ houses: House[], fires: F[] }} m @returns {F[]} */
export function goblinFires(m) {
  if (!m.houses.length || m.fires.length !== m.houses.length * 2) return m.fires;
  const homes = goblinHomes(m.houses);
  return m.fires.map((f, i) => {
    const h = m.houses[i >> 1],
      { kind } = homes[i >> 1];
    if (kind === 'yard' && !(i % 2)) return { ...f, ...spot(h, POT.u, POT.v) };
    // (A burnt house keeps its own, unless one has strayed off its ground.)
    return kind === 'ruin' && inHouse(h, f.x, f.y)
      ? f
      : { ...f, ...spot(h, i % 2 ? 0.44 : -0.44, 0.42) };
  });
}
/** @typedef {{ at: import('three').Matrix4, ball: import('three').Sphere }} Prop */
/** Puts the props where the made ruins stand, once all of them have come; then, in every picture,
 * draws those in view: all of a kind in one go. @param {any} view */
export function goblinDress(view) {
  if (view.ruins && NEEDS.every(n => T3?.rigs?.['goblin-' + n])) dress(view);
  if (view.props) inView(view);
}
/** @param {any} view */
function dress(view) {
  have(T3);
  have(T3.rigs);
  const old = view.ruins,
    rigs = T3.rigs,
    /** @type {Record<string, Prop[]>} */
    list = Object.fromEntries(NEEDS.map(n => [n, []]));
  view.ruins = null;
  /** One prop on house h: at (u, v) of it, so wide, tall and deep, turned.
   * @param {string} n @param {House} h @param {number} u @param {number} v
   * @param {[number, number, number]} size @param {number} [turn] */
  const put = (n, h, u, v, size, turn = 0) => {
    const own = rigs['goblin-' + n],
      p = spot(h, u, v),
      tall = 1.15 / own.s, // (js/town3dart.js measures every pack to 1.15 tall)
      at = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x * T3S, 0, p.y * T3S),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn - h.rot),
        new THREE.Vector3(...size),
      ),
      mid = new THREE.Vector3(0, tall / 2, 0).applyMatrix4(at);
    at.multiply(new THREE.Matrix4().makeTranslation(-own.cx, -own.y0, -own.cz));
    // (1: how far its shadow may reach)
    list[n].push({ at, ball: new THREE.Sphere(mid, Math.max(...size) * 0.75 + 1) });
  };
  const same = (/** @type {number} */ k) => /** @type {[number, number, number]} */ ([k, k, k]);
  goblinHomes(view.R.map.houses).forEach(({ kind, dx, dy }, i) => {
    const h = view.R.map.houses[i],
      w = h.w * T3S,
      d = h.h * T3S;
    if (kind === 'ruin') {
      // (No taller: a goblin behind it must still be seen.)
      put('ruin', h, 0, 0, [w, Math.min(w, 1.9), d / 0.8]);
      if (i % 3 === 0) put('banner', h, -0.42, 0.42, same(1.7));
      else put('loot', h, -0.12, 0.2, same(0.9), i);
    } else if (kind === 'tent') put('tent', h, 0, 0, [w, 3, d / 0.94]);
    else if (kind === 'yard') {
      put('barricade', h, 0, -0.42, [w, w * 0.8, w * 0.8], Math.PI);
      put('campfire', h, POT.u, POT.v, same(1.15));
      put('loot', h, 0.27, 0, same(1.1));
      put('banner', h, 0.44, -0.3, same(1.8));
    } else put('loot', h, dx * 0.22, dy * 0.2, same(1.2), i);
  });
  // The warchief's throne before the town hall, between his banners and his drums.
  const TALL = { throne: 2.3, banner: 2.9, drum: 0.9 };
  for (const o of view.R.map.solid || []) {
    if (o.what === 'hall') continue;
    const size = same(TALL[/** @type {keyof typeof TALL} */ (o.what)]);
    put(
      o.what === 'banner' ? 'greatbanner' : o.what,
      { ...o, rot: 0 },
      0,
      0,
      size,
      o.what === 'drum' ? o.x / 75 : 0,
    );
  }
  view.scene.remove(old);
  old.traverse((/** @type {any} */ x) => {
    x.geometry?.dispose();
    x.material?.dispose();
  });
  view.props = NEEDS.map(n => {
    /** @type {any} */
    let part = null;
    rigs['goblin-' + n].scene.traverse((/** @type {any} */ x) => (part ||= x.isMesh ? x : null));
    const mat = new THREE.MeshLambertMaterial({ map: part.material.map }),
      mesh = new THREE.InstancedMesh(part.geometry, d3Fogged(mat, true), list[n].length);
    for (const p of list[n]) p.at.multiply(part.matrixWorld);
    mesh.name = 'goblin-' + n;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // (inView picks which are drawn)
    shadeOwn(mesh);
    view.scene.add(mesh);
    return { mesh, all: list[n], now: '' };
  });
}
/** Which props the camera sees now. @param {any} view */
function inView(view) {
  view.cam.updateMatrixWorld();
  const sees = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(view.cam.projectionMatrix, view.cam.matrixWorldInverse),
  );
  for (const p of view.props) {
    const seen = p.all.filter((/** @type {Prop} */ o) => sees.intersectsSphere(o.ball)),
      now = seen.map((/** @type {Prop} */ o) => p.all.indexOf(o)).join();
    if (now === p.now && p.mesh.count === seen.length) continue;
    p.now = now;
    seen.forEach((/** @type {Prop} */ o, /** @type {number} */ i) => p.mesh.setMatrixAt(i, o.at));
    p.mesh.count = seen.length;
    p.mesh.visible = seen.length > 0;
    p.mesh.instanceMatrix.needsUpdate = true;
  }
}
