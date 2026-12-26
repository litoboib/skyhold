// Ambient scenes use their own clock. They never take a slot from a speaking NPC.
import { inSight } from './shade3d.js';
import { heightAt } from './stonebridgeground.js';
import { blocked } from './stonebridgeblock.js';
import { wxNow } from './weather.js';
import { tfxOn } from './townfx.js';
import { GAMES, ROUTES } from './stonebridge.js';

// Laid out 1.43 tall; drawn as tall as everyone else in town (1.8).
const TALL = 1.8 / 1.43;

export function streetResidents(/** @type {any} */ scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    new THREE.MeshLambertMaterial(),
    320,
  );
  mesh.name = 'Stonebridge residents';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  const body = new THREE.Group(),
    part = new THREE.Group(),
    tint = new THREE.Color(),
    sphere = new THREE.Sphere();
  let time = 0;
  function visible(x, z, r) {
    sphere.center.set(x, heightAt(x, z) + 0.8 * TALL, z);
    sphere.radius = r;
    return inSight(sphere);
  }
  function piece(c, x, y, z, w, h, d, pitch = 0, roll = 0) {
    part.position.set(x, y, z);
    part.rotation.set(pitch, 0, roll);
    part.scale.set(w, h, d);
    part.updateMatrix();
    mesh.setMatrixAt(mesh.count, part.matrix.premultiply(body.matrix));
    mesh.setColorAt(mesh.count++, tint.setHex(c));
  }
  const boot = 0x372425,
    linen = 0xffdb9d;
  function person(x, z, yaw, coat, kind, stride, lean = 0, lift = 0) {
    if (!visible(x, z, 1.6 * TALL) || blocked(x, z)) return;
    const child = kind === 'child',
      wood = kind === 'wood',
      ale = kind === 'ale';
    const skin = wood || coat === 0x436675 ? 0xb87853 : 0xecac7c;
    body.position.set(x, heightAt(x, z), z);
    body.scale.setScalar(TALL * (child ? 0.67 : 1));
    body.rotation.set(0, yaw, 0);
    body.updateMatrix();
    piece(0x403336, 0, 0.025, 0, 0.61, 0.014, 0.41);
    const bob = 0.025 * Math.abs(stride);
    for (const s of [-1, 1]) {
      const step = s * stride;
      piece(0x514244, s * 0.1, 0.32, 0.085 * step, 0.154, 0.47, 0.16, -step * 0.4);
      piece(boot, s * 0.1, 0.12 + 0.04 * Math.max(0, step), 0.17 * step + 0.025, 0.17, 0.18, 0.23);
    }
    body.rotation.set(0, yaw, lean, 'YXZ');
    body.updateMatrix();
    piece(coat, 0, 0.74 + bob, 0, 0.43, 0.52, 0.34);
    piece(boot, 0, 0.68 + bob, 0, 0.444, 0.08, 0.35);
    piece(linen, 0, 0.985 + bob, 0, 0.36, 0.09, 0.31);
    piece(skin, 0, 1.16 + bob, 0.025, 0.335, 0.31, 0.327);
    piece(boot, 0, 1.285 + bob, -0.012, 0.375, 0.16, 0.36);
    piece(coat, 0, 1.38 + bob, -0.038, 0.39, 0.105, 0.38, 0, 0.13);
    for (const s of [-1, 1]) {
      piece(boot, s * 0.068, 1.17 + bob, 0.18, 0.033, 0.045, 0.035);
      const reach = child ? 0.26 : ale && s < 0 ? -0.17 * stride : 0.285;
      const raised = child ? lift : ale && s > 0 ? 0.12 + lift : 0;
      piece(
        coat,
        s * 0.242,
        0.833 + bob + raised * 0.5,
        reach / 2,
        0.15,
        0.365,
        0.16,
        -Math.atan2(reach, 0.23 - raised),
        s * 0.08,
      );
      piece(skin, s * 0.233, 0.727 + bob + raised, reach, 0.117, 0.13, 0.117);
    }
    if (child) return;
    if (ale) {
      piece(0x91532c, 0.24, 0.906 + bob + lift, 0.36, 0.156, 0.213, 0.156);
      piece(linen, 0.24, 1.02 + bob + lift, 0.36, 0.16, 0.035, 0.16);
    } else if (wood) {
      for (const [y, z] of [
        [0.79, 0.26],
        [0.79, 0.415],
        [0.93, 0.34],
      ]) {
        piece(0x5b341e, 0, y + bob, z, 0.15, 0.78, 0.15, 0, Math.PI / 2);
        for (const s of [-1, 1])
          piece(0xdf9e58, s * 0.39, y + bob, z, 0.127, 0.012, 0.127, 0, Math.PI / 2);
      }
    } else {
      piece(0xb77636, 0, 0.777 + bob, 0.352, 0.443, 0.242, 0.334);
      for (const y of [0.69, 0.85, 0.899]) piece(0x73401c, 0, y + bob, 0.352, 0.46, 0.028, 0.35);
      for (const s of [-1, 0, 1])
        piece(s ? 0xb3321c : 0xe7b549, s * 0.12, 0.922 + bob, 0.36, 0.13, 0.105, 0.127);
    }
  }
  function play(x, z) {
    if (!visible(x, z, 3.6)) return;
    const phase = (time * 0.65 + x + 50.5) % 2,
      u = phase % 1,
      side = phase < 1 ? 1 : -1;
    const rise = 0.205 * Math.cos(u * Math.PI) ** 6;
    for (const s of [-1, 1])
      person(
        x + s * 1.89,
        z,
        (-s * Math.PI) / 2,
        s > 0 ? 0x436675 : 0xae4726,
        'child',
        0.32 * Math.sin(time * 4),
        s * 0.055,
        rise,
      );
    body.position.set(
      x + side * 1.68 * (2 * u - 1),
      heightAt(x, z) + 0.64 * TALL + 4 * u * (1 - u) * 1.27,
      z,
    );
    body.rotation.set(0, 0, time * 4);
    body.scale.setScalar(1);
    body.updateMatrix();
    piece(0x894223, 0, 0, 0, 0.2, 0.17, 0.2);
    piece(linen, 0, 0, 0, 0.207, 0.021, 0.207);
  }
  // Ease into the turn at each end. Keep the stagger perpendicular to the lane.
  function lane(/** @type {keyof typeof ROUTES} */ which, coat, offset) {
    const [kind, x, z, dx, dz] = ROUTES[which];
    const length = Math.hypot(dx, dz);
    if (!visible(x + dx / 2, z + dz / 2, length / 2 + 2)) return;
    const ale = kind === 'ale',
      phase = offset + (time * (ale ? 1.4 : 2.12)) / length;
    const u = (1 - Math.cos(phase)) / 2,
      step = Math.sin(phase) * Math.sin((time * 6) / TALL + offset);
    const sway = ale ? Math.sin(phase * 5) * 0.18 : 0;
    const yaw =
      Math.atan2(dx, dz) + (Math.PI * (1 - Math.min(1, Math.max(-1, Math.sin(phase) * 4)))) / 2;
    person(
      x + dx * u - (dz * sway) / length,
      z + dz * u + (dx * sway) / length,
      yaw,
      coat,
      kind,
      step,
      sway * 0.83,
      ale ? 0.12 * Math.sin(time * 2 + offset) : 0,
    );
  }
  return (/** @type {number} */ dt) => {
    if (tfxOn()) time += dt;
    mesh.count = 0;
    const phase = wxNow().phase;
    if (phase === 'day') for (const [x, z] of GAMES) play(x, z);
    if (phase !== 'night') {
      lane('inn', 0x617248, 1.6);
      lane('east', 0x943e28, 1.3);
      lane('wood', 0x406066, 2);
    }
    if (phase === 'dusk' || phase === 'night') {
      lane('ale', 0x953c29, 1);
      lane('ale2', 0x6b713c, 2.5);
    }
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
