// Market animals are scenery. They never join the crowd, block a street or enter a save.
import { CARTS } from './stonebridge.js';
import { PLACES } from './stonebridgeplaces.js';
import { clear, blocked } from './stonebridgeblock.js';
import { heightAt } from './stonebridgeground.js';
import { SQ } from './square3d.js';
import { SQF } from './square3dfolk.js';
import { inSight } from './shade3d.js';
import { tfxOn } from './townfx.js';

export function streetPets(/** @type {any} */ scene) {
  // One batch for the whole square. Cull by animal before submitting the moving pieces.
  const batch = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 6, 4),
    new THREE.MeshLambertMaterial(),
    256,
  );
  batch.name = 'Market animals';
  batch.frustumCulled = false;
  batch.receiveShadow = true;
  scene.add(batch);
  const root = new THREE.Group(),
    part = new THREE.Group(),
    tint = new THREE.Color(),
    bounds = new THREE.Sphere();
  const PIGEON = 0.6; // about 33 cm from beak to tail, as pigeons are
  let time = 0;
  function stand(x, y, z, yaw, size = 1) {
    bounds.center.set(x, y + 0.3, z);
    bounds.radius = 1;
    if (!inSight(bounds)) return false;
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    root.scale.setScalar(size);
    root.updateMatrix();
    return true;
  }
  function piece(color, x, y, z, w, h, d, pitch = 0, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.set(pitch, 0, roll);
    part.scale.set(w, h, d);
    part.updateMatrix();
    part.matrix.premultiply(root.matrix);
    batch.setMatrixAt(batch.count, part.matrix);
    batch.setColorAt(batch.count++, tint.setHex(color));
  }
  const cream = 0xffe2af,
    dark = 0x302830;
  function cat(x, y, z, yaw, coat) {
    if (!stand(x, y, z, yaw)) return;
    const sway = Math.sin(time * 1.8 + x) * 0.05;
    piece(coat, 0, 0.19, -0.045, 0.16, 0.225, 0.17);
    piece(cream, 0, 0.21, 0.065, 0.105, 0.18, 0.08);
    piece(coat, 0, 0.42, 0.09, 0.148, 0.135, 0.128);
    for (const side of [-1, 1]) {
      piece(coat, side * 0.088, 0.53, 0.085, 0.05, 0.1, 0.05, 0, -side * 0.16);
      piece(0xffd85a, side * 0.053, 0.43, 0.202, 0.018, 0.015, 0.015);
      piece(cream, side * 0.068, 0.04, 0.11, 0.053, 0.043, 0.075);
    }
    piece(coat, 0.145, 0.065, -0.125, 0.05, 0.05, 0.175);
    piece(cream, 0.165 + sway, 0.066, 0.088, 0.045, 0.045, 0.104);
  }
  // Cask lids on the delivery carts (streetCargo), and the ridge of two stall roofs.
  const perches = CARTS.slice(0, 4)
    .filter((_, i) => i % 3 === 0)
    .map(([x, z, a], i) => {
      const dx = i ? 0.43 : -0.43;
      return [
        x + dx * Math.cos(a) - 1.17 * Math.sin(a),
        0.795,
        z - dx * Math.sin(a) - 1.17 * Math.cos(a),
        a + 2,
        i ? dark : 0xcb6835,
      ];
    });
  for (const [name, ...m] of PLACES.placed) {
    if (name !== 'market-stall' || m[9] < 8 || m[9] > 9) continue;
    perches.push([
      m[9],
      m[10] + m[4] * PLACES.models[name].box[4] - 0.04,
      m[11],
      -1.9,
      m[11] > 8 ? dark : 0xd08b52,
    ]);
  }
  // A hound keeps the same owner when the camera turns. If the corner is tight
  // it waits for a clear approach instead of walking through the wall.
  const dogs = new WeakMap();
  function hounds(dt, moving) {
    let shown = 0;
    for (const [m, f] of SQF.figs) {
      if (!f.g.visible || m.pose || m.stall) continue;
      let dog = dogs.get(m);
      if (!dog || Math.hypot(dog.x - m.x, dog.z - m.z) > 3) {
        const a = f.o.rotation.y + 0.54;
        const x = m.x - Math.sin(a) * 0.93,
          z = m.z - Math.cos(a) * 0.93;
        if (!clear(m.x, m.z, x, z)) continue;
        dog = { x, z, yaw: a, coat: m.x < 0 ? 0x956243 : 0xcd9659 };
        dogs.set(m, dog);
      }
      const dx = m.x - dog.x,
        dz = m.z - dog.z,
        r = Math.hypot(dx, dz);
      const step = Math.min(dt * 2.8, Math.max(0, r - 0.88));
      if (step > 0) {
        const x = dog.x + (dx * step) / r,
          z = dog.z + (dz * step) / r;
        if (clear(dog.x, dog.z, x, z)) {
          dog.x = x;
          dog.z = z;
          dog.yaw = Math.atan2(dx, dz);
        }
      }
      if (++shown > 2) break;
      if (r < 0.48 || !f.o.visible || !stand(dog.x, heightAt(dog.x, dog.z), dog.z, dog.yaw))
        continue;
      const coat = dog.coat,
        stride = moving && step > 0 ? Math.sin(time * 15) * 0.42 : 0;
      piece(coat, 0, 0.34, 0, 0.17, 0.17, 0.35);
      piece(cream, 0, 0.39, 0.215, 0.144, 0.194, 0.122);
      piece(coat, 0, 0.545, 0.27, 0.17, 0.17, 0.17);
      piece(cream, 0, 0.5, 0.417, 0.1, 0.084, 0.113);
      piece(dark, 0, 0.524, 0.514, 0.053, 0.047, 0.04);
      for (const s of [-1, 1]) {
        piece(dark, s * 0.137, 0.532, 0.23, 0.054, 0.145, 0.09, 0, s * 0.21);
        piece(dark, s * 0.073, 0.571, 0.413, 0.024, 0.024, 0.021);
        for (const e of [-1, 1])
          piece(coat, s * 0.09, 0.171, e * 0.193, 0.06, 0.19, 0.065, stride * s * e);
      }
      piece(coat, 0.06 * Math.sin(time * 9), 0.455, -0.352, 0.058, 0.205, 0.052, -0.66);
    }
  }
  const birds = [
    [0, 7],
    [0.65, 7.46],
    [-0.58, 7.6],
    [-1, 6.76],
    [-6, -2],
    [-6.4, -2.48],
    [6, 2],
    [6.57, 1.6],
  ].map(([x, z], i) => ({ x, z, yaw: i * 2.4, flight: 0, dx: 0, dz: 0 }));
  function flock(dt, moving) {
    for (const b of birds) {
      if (blocked(b.x, b.z)) continue;
      const dx = b.x - SQ.x,
        dz = b.z - SQ.z,
        r = Math.hypot(dx, dz);
      if (!moving) b.flight = 0;
      else if (!b.flight && r < 2.35) {
        for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
          const a = Math.atan2(dx, dz) + turn,
            x = Math.sin(a) * 2.8,
            z = Math.cos(a) * 2.8;
          if (!clear(b.x, b.z, b.x + x, b.z + z)) continue;
          b.dx = x;
          b.dz = z;
          b.yaw = a;
          b.flight = 0.001;
          break;
        }
      }
      if (b.flight) {
        b.flight = Math.min(1, b.flight + dt * 1.3);
        if (b.flight === 1) {
          b.x += b.dx;
          b.z += b.dz;
          b.flight = 0;
        }
      }
      const x = b.x + b.flight * b.dx,
        z = b.z + b.flight * b.dz;
      if (!stand(x, heightAt(x, z) + Math.sin(b.flight * Math.PI) * 1.55, z, b.yaw, PIGEON))
        continue;
      const peck = b.flight ? 0 : Math.max(0, Math.sin(time * 3 + b.yaw)) ** 6;
      piece(0x8892a7, 0, 0.134, 0, 0.109, 0.108, 0.195, -0.2);
      piece(0x376468, 0, 0.245 - 0.1 * peck, 0.117 + 0.055 * peck, 0.078, 0.104, 0.077);
      piece(0xf3ad66, 0, 0.232 - 0.112 * peck, 0.203 + 0.055 * peck, 0.03, 0.026, 0.056);
      piece(0x424760, 0, 0.17, -0.175, 0.091, 0.035, 0.123, 0.23);
      for (const s of [-1, 1]) {
        const a = b.flight ? Math.sin(time * 32) * 1.05 : 0;
        if (b.flight)
          piece(
            0xa0aaca,
            s * (0.064 + 0.16 * Math.cos(a)),
            0.174 + 0.16 * Math.sin(a),
            0,
            0.193,
            0.028,
            0.11,
            0,
            s * a,
          );
        else piece(0x555e79, s * 0.082, 0.147, -0.034, 0.047, 0.077, 0.142, 0.22);
      }
    }
  }
  return (/** @type {number} */ dt) => {
    const moving = tfxOn();
    if (moving) time += dt;
    batch.count = 0;
    for (const [x, y, z, yaw, coat] of perches) cat(x, y, z, yaw, coat);
    hounds(dt, moving);
    flock(dt, moving);
    batch.visible = batch.count > 0;
    if (batch.visible) {
      batch.instanceMatrix.needsUpdate = true;
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    }
  };
}
