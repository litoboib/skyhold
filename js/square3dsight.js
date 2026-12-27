// What of Stonebridge is drawn each frame: the many copies of small things drawn as one, and the
// buildings that fade while they stand between the camera and your champion.

import { clearSigns } from './square3dnight.js';
import { inSight, shadeOwn, shadeSeen } from './shade3d.js';
import { HUNG, SMALL } from './stonebridgespots.js';
import { SQ } from './square3d.js';
import { sparse } from './square3dclutter.js';

// The small things that stand all over town. The graphics chip draws every one of a kind in one go
// (the number of separate things to draw is the main cost on phones); a copy that must fade is
// drawn on its own meanwhile. So are the houses: those with lit windows (js/square3dnight.js) in one
// go and those that are dark in another.
const MANY = /^(tree-|market-stall|terrace-wall|house-|stair-small)/;
export const crowded = (/** @type {string} */ name) => MANY.test(name) || slight(name);
// Little and many, low on the ground: they throw no shadow, and Low draws every other one.
const LITTER = /^mossy-stone$/;
// What hangs on a house wall or leans on it: gone while that house is seen through.
const LEANS = /^(wall-lamp|ladder)$/;
// What is too low or too thin to hide anyone: it never fades.
export const slight = (/** @type {string} */ name) => SMALL.test(name) || HUNG.test(name);
/** seen: how many of the copies drawn (now, by number) are in view; the rest only cast shadows.
 * lit: only the copies whose windows are lit, or only the dark ones (null: they have none).
 * @type {{ meshes: any[], copies: { o: any, at: any, ball: any, panes: any, wall?: any }[], now: number[],
 *   seen: number, lit: boolean | null, litter: boolean, hung: boolean }[]} */
export const crowds = [];
let crowdAt = /** @type {any} */ (null);
/** Draws every copy of a model together from now on. Returns the things that do. */
export function crowdAdd(scene, model, placed, name = '') {
  model.updateMatrixWorld(true);
  const parts = partsOf(model);
  const panes = parts.findIndex(p => p.material.emissiveMap),
    copies = placed.map(o => ({
      o,
      at: o.matrix.clone(),
      ball: new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()),
      panes: panes < 0 ? null : partsOf(o)[panes].material,
    }));
  const own = (panes < 0 ? [null] : [false, true]).map(lit =>
    crowd(scene, parts, copies, lit, LITTER.test(name), LEANS.test(name)),
  );
  crowds.push(...own);
  return own.flatMap(c => c.meshes);
}
const partsOf = (/** @type {any} */ o) => {
  const out = /** @type {any[]} */ ([]);
  o.traverse((/** @type {any} */ p) => {
    if (p.isMesh) out.push(p);
  });
  return out;
};
function crowd(
  /** @type {any} */ scene,
  /** @type {any[]} */ parts,
  /** @type {typeof crowds[number]['copies']} */ copies,
  /** @type {boolean | null} */ lit,
  /** @type {boolean} */ litter,
  /** @type {boolean} */ hung,
) {
  const c = /** @type {typeof crowds[number]} */ ({
    meshes: parts.map(p => {
      const paint = lit ? p.material.clone() : p.material,
        m = new THREE.InstancedMesh(p.geometry, paint, copies.length);
      m.userData.part = p.matrixWorld.clone();
      m.castShadow = !litter;
      m.receiveShadow = true;
      m.frustumCulled = false; // (crowdDraw picks which copies are in view)
      m.onBeforeShadow = () => (m.count = c.now.length);
      m.onBeforeRender = () => (m.count = c.seen);
      shadeOwn(m);
      scene.add(m);
      return m;
    }),
    copies,
    now: [],
    seen: -1,
    lit,
    litter,
    hung,
  });
  return c;
}
// Whether the house a lamp hangs on is faded now: the lamp goes with it, or it would float.
export function wallGone(/** @type {typeof crowds[number]['copies'][number]} */ p) {
  if (!p.wall) {
    // (A lantern hangs close by its wall; the middle of a ladder is a step away from it.)
    const far = (/** @type {any} */ o) => (o.box ? o.box.distanceToPoint(p.ball.center) : 9);
    const near = obstacles.reduce((a, b) => (far(b) < far(a) ? b : a), {});
    if (far(near) < 1) p.wall = near;
  }
  return !!p.wall?.hidden;
}
// Which copies are drawn now: those in view, then those whose shadow alone may fall into it.
export function crowdDraw() {
  crowdAt ||= new THREE.Matrix4();
  const low = sparse(),
    alone = new Set(obstacles.filter(o => o.hidden).map(o => o.root));
  for (const c of crowds) {
    const now = /** @type {number[]} */ ([]),
      shade = /** @type {number[]} */ ([]);
    let glow = 0;
    c.copies.forEach((p, i) => {
      p.o.visible = alone.has(p.o);
      if (p.o.visible) return;
      if (c.hung && wallGone(p)) return;
      if (c.litter && low && i % 2) return;
      if (c.lit !== null && c.lit !== p.panes.emissiveIntensity > 0) return;
      if (c.lit) glow = p.panes.emissiveIntensity;
      if (inSight(p.ball)) now.push(i);
      else if (!c.litter && shadeSeen(p.ball)) shade.push(i);
    });
    if (c.lit) for (const m of c.meshes) m.material.emissiveIntensity = glow;
    const seen = now.length;
    now.push(...shade);
    if (seen === c.seen && now.length === c.now.length && now.every((k, i) => k === c.now[i]))
      continue;
    Object.assign(c, { now, seen });
    for (const m of c.meshes) {
      now.forEach((k, i) =>
        m.setMatrixAt(i, crowdAt.multiplyMatrices(c.copies[k].at, m.userData.part)),
      );
      m.visible = !!now.length;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

// Each placement needs its own materials so a single obstructing roof can fade.
export const obstacles = [];
// The forge's shadow goes with it while it fades: its door faces away from the camera, and the smith
// under its roof was a dark shape in the shade of a see-through house (the owner's choice, 26 December
// 2026: the forge only).
const SHADELESS = ['blacksmith'];
export function registerPlace(o, name, wall = false) {
  if (name.startsWith('stair') || slight(name)) return;
  const mats = [],
    shades = /** @type {any[]} */ ([]); // (what throws the shadow that goes)
  o.traverse(p => {
    if (p.isMesh) {
      p.material = p.material.clone();
      mats.push(p.material);
      if (SHADELESS.includes(name) && p.castShadow) shades.push(p);
    }
  });
  const box = new THREE.Box3().setFromObject(o);
  // A diagonal gate's world box can reach several steps into its street.
  // Check the gate in its own coordinates before fading it.
  /** @type {{ inverse: any, box: any } | null} */
  let local = null;
  if (wall) {
    o.geometry.computeBoundingBox();
    local = { inverse: o.matrixWorld.clone().invert(), box: o.geometry.boundingBox };
  }
  obstacles.push({ box, mats, shades, hidden: false, root: o, local });
}
export function clearSight(cam, y) {
  const eye = new THREE.Vector3(SQ.x, y + 1, SQ.z),
    dir = cam.position.clone().sub(eye);
  const limit = dir.lengthSq(),
    ray = new THREE.Raycaster(eye, dir.normalize()).ray,
    hit = new THREE.Vector3();
  clearSigns(ray);
  for (const obj of obstacles) {
    let hide = (obj.boxes || [obj.box]).some(
      (/** @type {any} */ b) => !!ray.intersectBox(b, hit) && hit.distanceToSquared(eye) < limit,
    );
    if (hide && obj.local) {
      const local = ray.clone().applyMatrix4(obj.local.inverse);
      hide =
        !!local.intersectBox(obj.local.box, hit) && hit.distanceToSquared(local.origin) < limit;
    }
    if (obj.hidden === hide) continue;
    obj.hidden = hide;
    // (Bridges and what else comes here by itself keep their shadows: they have no list.)
    for (const p of obj.shades || []) p.castShadow = !hide;
    for (const mat of obj.mats) {
      mat.transparent = hide;
      mat.opacity = hide ? (obj.root?.userData?.fadeOpacity ?? 0.18) : 1;
      mat.depthWrite = !hide;
      mat.needsUpdate = true;
    }
  }
}
