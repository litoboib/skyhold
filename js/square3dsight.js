// What of Stonebridge is drawn each frame: the many copies of small things drawn as one, and the
// buildings that fade while they stand between the camera and your champion.

import { clearSigns } from './square3dnight.js';
import { SQV, SQ } from './square3d.js';

// The small things that stand all over town. The graphics chip draws every one of a kind in one go
// (the number of separate things to draw is the main cost on phones); a copy that must fade is
// drawn on its own meanwhile.
export const CROWD = /^(bench|lamp|tree-|market-stall|terrace-wall)/;
/** @type {{ meshes: any[], copies: { o: any, at: any, ball: any }[], shown: string }[]} */
export const crowds = [];
export function crowdAdd(scene, model, placed) {
  model.updateMatrixWorld(true);
  const parts = [];
  model.traverse(p => {
    if (p.isMesh) parts.push(p);
  });
  crowds.push({
    meshes: parts.map(p => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, placed.length);
      m.userData.part = p.matrixWorld.clone();
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false; // (crowdDraw picks which copies are in view)
      scene.add(m);
      return m;
    }),
    copies: placed.map(o => ({
      o,
      at: o.matrix.clone(),
      ball: new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()),
    })),
    shown: '',
  });
}
// Which copies are drawn now: those in view, and those whose shadow may fall into it.
export function crowdDraw(cam) {
  cam.updateMatrixWorld();
  const view = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
    ),
    alone = new Set(obstacles.filter(o => o.hidden).map(o => o.root)),
    at = new THREE.Matrix4();
  for (const c of crowds) {
    const now = c.copies.filter(p => {
      p.o.visible = alone.has(p.o);
      return (
        !p.o.visible &&
        (Math.hypot(p.ball.center.x - SQ.look.x, p.ball.center.z - SQ.look.z) <
          SQV.shade + p.ball.radius ||
          view.intersectsSphere(p.ball))
      );
    });
    const shown = now.map(p => c.copies.indexOf(p)).join();
    if (shown === c.shown) continue;
    c.shown = shown;
    for (const m of c.meshes) {
      now.forEach((p, i) => m.setMatrixAt(i, at.multiplyMatrices(p.at, m.userData.part)));
      m.count = now.length;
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
