// What of Stonebridge is drawn each frame: the many copies of small things drawn as one, and the
// buildings that fade while they stand between the camera and your champion.

import { clearSigns } from './square3dnight.js';
import { inSight, shadeOwn, shadeSeen } from './shade3d.js';
import { SQ } from './square3d.js';

// The small things that stand all over town. The graphics chip draws every one of a kind in one go
// (the number of separate things to draw is the main cost on phones); a copy that must fade is
// drawn on its own meanwhile.
export const CROWD = /^(bench|lamp|tree-|market-stall|terrace-wall)/;
/** seen: how many of the copies drawn (now, by number) are in view; the rest only cast shadows.
 * @type {{ meshes: any[], copies: { o: any, at: any, ball: any }[], now: number[], seen: number }[]} */
export const crowds = [];
let crowdAt = /** @type {any} */ (null);
export function crowdAdd(scene, model, placed) {
  model.updateMatrixWorld(true);
  const parts = [];
  model.traverse(p => {
    if (p.isMesh) parts.push(p);
  });
  const c = /** @type {typeof crowds[number]} */ ({
    meshes: parts.map(p => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, placed.length);
      m.userData.part = p.matrixWorld.clone();
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false; // (crowdDraw picks which copies are in view)
      m.onBeforeShadow = () => (m.count = c.now.length);
      m.onBeforeRender = () => (m.count = c.seen);
      shadeOwn(m);
      scene.add(m);
      return m;
    }),
    copies: placed.map(o => ({
      o,
      at: o.matrix.clone(),
      ball: new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()),
    })),
    now: [],
    seen: -1,
  });
  crowds.push(c);
}
// Which copies are drawn now: those in view, then those whose shadow alone may fall into it.
export function crowdDraw() {
  crowdAt ||= new THREE.Matrix4();
  const alone = new Set(obstacles.filter(o => o.hidden).map(o => o.root));
  for (const c of crowds) {
    const now = /** @type {number[]} */ ([]),
      shade = /** @type {number[]} */ ([]);
    c.copies.forEach((p, i) => {
      p.o.visible = alone.has(p.o);
      if (p.o.visible) return;
      if (inSight(p.ball)) now.push(i);
      else if (shadeSeen(p.ball)) shade.push(i);
    });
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
export function registerPlace(o, name) {
  if (name.startsWith('stair') || name === 'bench' || name === 'lamp') return;
  const mats = [];
  o.traverse(p => {
    if (p.isMesh) {
      p.material = p.material.clone();
      mats.push(p.material);
    }
  });
  obstacles.push({ box: new THREE.Box3().setFromObject(o), mats, hidden: false, root: o });
}
export function clearSight(cam, y) {
  const eye = new THREE.Vector3(SQ.x, y + 1, SQ.z),
    dir = cam.position.clone().sub(eye);
  const limit = dir.lengthSq(),
    ray = new THREE.Raycaster(eye, dir.normalize()).ray,
    hit = new THREE.Vector3();
  clearSigns(ray);
  for (const obj of obstacles) {
    const hide = (obj.boxes || [obj.box]).some(
      (/** @type {any} */ b) => !!ray.intersectBox(b, hit) && hit.distanceToSquared(eye) < limit,
    );
    if (obj.hidden === hide) continue;
    obj.hidden = hide;
    for (const mat of obj.mats) {
      mat.transparent = hide;
      mat.opacity = hide ? 0.18 : 1;
      mat.depthWrite = !hide;
      mat.needsUpdate = true;
    }
  }
}
