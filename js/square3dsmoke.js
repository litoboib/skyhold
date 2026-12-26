// Smoke from Stonebridge's chimneys: a few soft puffs over each of the nearest fires, all one mesh.
// The inns and the Tavern always have a fire; the Blacksmith once a smithy or forge works there;
// homes by the hour. A puff between the camera and your champion thins out.

import { S } from './core.js';
import { ROWS } from './stonebridge.js';
import { PLACES } from './stonebridgeplaces.js';
import { fireLit } from './stonebridgetrim.js';
import { t3DrawnTex } from './town3dkit.js';
import { tfxOn } from './townfx.js';
import { wxNow } from './weather.js';
import { inSight } from './shade3d.js';
import { SQ } from './square3d.js';

// Each model's chimney top, in the model's own space.
const CHIMNEY = /** @type {Record<string, [number, number, number]>} */ ({
  'house-a': [-0.07, 0.94, -0.3],
  'house-b': [0.78, 0.72, 0.03],
  'house-c': [-0.53, 0.94, 0.15],
  'house-e': [-0.11, 0.94, -0.62],
  inn: [0.69, 0.8, 0.01],
  'budget-inn': [-0.64, 0.86, -0.12],
  tavern: [0.58, 0.64, 0],
  blacksmith: [0.88, 0.73, 0.42],
});
// The most fires that smoke at once, the puffs over each, how long one lasts (seconds), how far it
// climbs, and how thick it is.
const FIRES = 10,
  PUFFS = 6,
  LIFE = 5.5,
  CLIMB = 1.5,
  THICK = 0.55;
const TINT = /** @type {Record<string, number>} */ ({
  dawn: 0xd6c3bb,
  day: 0xd9d6cf,
  dusk: 0xd3ab92,
  night: 0x66718c,
});

/** Every chimney in town: where its top is, and a number of its own (0 to 1). */
function chimneys() {
  const out = /** @type {{ at: any, name: string, own: number }[]} */ ([]),
    add = (/** @type {string} */ name, /** @type {number[]} */ m) => {
      const c = CHIMNEY[name];
      if (!c) return;
      const x = m[0] * c[0] + m[3] * c[1] + m[6] * c[2] + m[9],
        y = m[1] * c[0] + m[4] * c[1] + m[7] * c[2] + m[10],
        z = m[2] * c[0] + m[5] * c[1] + m[8] * c[2] + m[11],
        n = Math.sin(x * 78.233 + z * 12.9898) * 43758.5453;
      out.push({ at: new THREE.Vector3(x, y, z), name, own: n - Math.floor(n) });
    };
  for (const [name, ...m] of PLACES.placed) add(name, m);
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k;
    add('house-a', [c, 0, -s, 0, k, 0, s, 0, c, x, -PLACES.models['house-a'].box[1] * k, z]);
  }
  return out;
}
/** Adds the smoke to the scene; call what it returns each frame. */
export function squareSmoke(/** @type {any} */ scene) {
  const all = chimneys(),
    count = FIRES * PUFFS,
    geo = new THREE.BufferGeometry(),
    at = new THREE.Float32BufferAttribute(new Float32Array(count * 12), 3),
    fade = new THREE.Float32BufferAttribute(new Float32Array(count * 16).fill(1), 4),
    uv = [],
    index = [];
  for (let i = 0; i < count; i++) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  geo.setAttribute('position', at);
  geo.setAttribute('color', fade);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const map = t3DrawnTex(64, 64, g => {
      const soft = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      soft.addColorStop(0, '#ffffffff');
      soft.addColorStop(0.45, '#ffffff99');
      soft.addColorStop(1, '#ffffff00');
      g.fillStyle = soft;
      g.fillRect(0, 0, 64, 64);
    }),
    puffs = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    ),
    right = new THREE.Vector3(),
    up = new THREE.Vector3(),
    p = new THREE.Vector3(),
    ray = new THREE.Raycaster().ray,
    ball = new THREE.Sphere(new THREE.Vector3(), 3);
  puffs.name = 'Chimney smoke';
  puffs.frustumCulled = false; // (only fires in view are in it)
  puffs.renderOrder = 2;
  scene.add(puffs);
  let time = 0;
  return (/** @type {number} */ dt) => {
    if (!tfxOn()) return void (puffs.visible = false);
    time += dt;
    const { phase } = wxNow(),
      far = (/** @type {any} */ c) => (c.at.x - SQ.x) ** 2 + (c.at.z - SQ.z) ** 2,
      near = all
        .filter(c => {
          ball.center.copy(c.at).y += CLIMB / 2;
          return far(c) < 1200 && fireLit(c.name, c.own, phase, S.plots) && inSight(ball);
        })
        .sort((a, b) => far(a) - far(b))
        .slice(0, FIRES);
    puffs.visible = near.length > 0;
    if (!puffs.visible) return;
    puffs.material.color.set(TINT[phase]);
    right.setFromMatrixColumn(SQ.cam.matrixWorld, 0);
    up.setFromMatrixColumn(SQ.cam.matrixWorld, 1);
    ray.origin.copy(SQ.cam.position);
    ray.direction.copy(SQ.look).sub(SQ.cam.position).normalize();
    let k = 0;
    for (const c of near)
      for (let i = 0; i < PUFFS; i++, k++) {
        const life = (time / LIFE + i / PUFFS + c.own) % 1,
          size = 0.22 + 0.62 * life,
          sway = Math.sin(time * 0.7 + c.own * 40 + life * 3) * 0.22 * life;
        // It hangs low and drifts south-east over the roofs: the camera is just above them, and
        // smoke that rose would be out of the picture.
        p.set(
          c.at.x + life * 1.1 + sway,
          c.at.y + Math.sqrt(life) * CLIMB,
          c.at.z + life * 0.9 + sway,
        );
        const clear = Math.min(1, Math.max(0, (ray.distanceToPoint(p) - 1.6) / 1.6)),
          alpha = THICK * Math.min(1, life * 7) * (1 - life) ** 1.2 * clear;
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].forEach(([a, b], j) => {
          at.setXYZ(
            k * 4 + j,
            p.x + (right.x * a + up.x * b) * size,
            p.y + (right.y * a + up.y * b) * size,
            p.z + (right.z * a + up.z * b) * size,
          );
          fade.setW(k * 4 + j, alpha);
        });
      }
    geo.setDrawRange(0, k * 6);
    at.needsUpdate = fade.needsUpdate = true;
  };
}
