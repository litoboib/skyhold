// Day labour in Stonebridge. Each small scene is a single skinned mesh, including the tools.
// The workers have no game state, dialogue or collision of their own.
import { SQ } from './square3d.js';
import { CARTS } from './stonebridge.js';
import { outline, placedAt } from './stonebridgespots.js';
import { heightAt } from './stonebridgeground.js';
import { painted } from './square3dparts.js';
import { worldNow } from './clock.js';
import { tfxOn } from './townfx.js';

function worker(smith) {
  const bones = /** @type {import('three').Bone[]} */ ([]),
    parts = /** @type {import('three').BufferGeometry[]} */ ([]);
  function joint(parent, x, y, z) {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    bones.push(b);
    return b;
  }
  const root = joint(null, 0, 0, 0),
    body = joint(root, 0, 0.86, 0),
    left = joint(body, -0.235, 0.48, 0),
    right = joint(body, 0.235, 0.48, 0);
  // Shapes are laid out in the standing pose. Bind each rigid part to its own joint.
  function add(b, g, c, x, y, z) {
    const n = g.attributes.position.count,
      indices = new Uint16Array(n * 4),
      weights = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      indices[i * 4] = bones.indexOf(b);
      weights[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    parts.push(painted(g.translate(x, y, z), c));
  }
  const box = (b, c, x, y, z, w, h, d) => add(b, new THREE.BoxGeometry(w, h, d), c, x, y, z),
    ring = (b, c, x, y, z, top, base, h) =>
      add(b, new THREE.CylinderGeometry(top, base, h, 8), c, x, y, z),
    skin = smith ? 0xb77247 : 0xd09a72,
    leather = 0x50362a,
    iron = 0x434553,
    gold = 0xd9a44c,
    coat = smith ? 0x92452d : 0x26655e,
    linen = 0xedcd9c;
  for (const s of [-1, 1]) {
    const x = s * 0.127,
      z = s * 0.073,
      arm = s < 0 ? left : right;
    ring(root, 0x423941, x, 0.55, z, 0.112, 0.083, 0.65);
    ring(root, leather, x, 0.23, z, 0.105, 0.087, 0.34);
    ring(root, 0x87543b, x, 0.38, z, 0.116, 0.111, 0.066);
    box(root, 0x342625, x, 0.08, z + 0.04, 0.18, 0.16, 0.3);
    add(arm, new THREE.SphereGeometry(0.126, 7, 5), linen, s * 0.23, 1.32, 0);
    add(
      arm,
      new THREE.CylinderGeometry(0.084, 0.076, 0.34, 7).rotateX(-0.41),
      linen,
      s * 0.24,
      1.18,
      0.07,
    );
    add(
      arm,
      new THREE.CylinderGeometry(0.072, 0.062, 0.34, 7).rotateX(Math.PI / 2),
      smith ? leather : coat,
      s * 0.24,
      1.03,
      0.3,
    );
    add(arm, new THREE.SphereGeometry(0.079, 6, 5), skin, s * 0.24, 1.03, 0.47);
  }
  ring(body, coat, 0, 1.12, 0, 0.255, 0.18, 0.53);
  ring(body, coat, 0, 0.81, 0, 0.18, 0.26, 0.24);
  box(body, smith ? leather : 0x1b4749, 0, 0.97, 0.165, 0.33, 0.64, 0.065);
  ring(body, leather, 0, 0.92, 0, 0.221, 0.225, 0.088);
  box(body, gold, 0, 0.92, 0.223, 0.099, 0.072, 0.021);
  ring(body, skin, 0, 1.52, 0.04, 0.18, 0.13, 0.32);
  ring(body, smith ? 0x352421 : 0x673822, 0, 1.63, 0.015, 0.169, 0.188, 0.14);
  box(body, skin, 0, 1.51, 0.206, 0.052, 0.067, 0.058);
  for (const s of [-1, 1]) box(body, 0x352421, s * 0.068, 1.557, 0.187, 0.036, 0.023, 0.028);
  if (smith) {
    ring(body, 0x392722, 0, 1.416, 0.099, 0.145, 0.071, 0.16);
    ring(body, coat, 0, 1.63, 0.015, 0.187, 0.194, 0.067);
    // The iron face and horn stand on a banded stump. The left hand holds the tongs.
    ring(root, 0x6e4833, 0.11, 0.29, 0.74, 0.218, 0.258, 0.58);
    ring(root, iron, 0.11, 0.5, 0.74, 0.233, 0.236, 0.071);
    box(root, iron, 0.11, 0.66, 0.74, 0.25, 0.21, 0.24);
    box(root, 0x696879, 0.11, 0.79, 0.74, 0.61, 0.09, 0.29);
    add(
      root,
      new THREE.ConeGeometry(0.112, 0.25, 7).rotateZ(-Math.PI / 2),
      iron,
      0.53,
      0.736,
      0.74,
    );
    for (const s of [-1, 1])
      add(
        left,
        new THREE.BoxGeometry(0.025, 0.03, 0.42).rotateY(0.6 + s * 0.115).rotateX(0.46),
        iron,
        -0.145,
        0.95,
        0.61,
      );
    box(root, new THREE.Color(0xff5423).multiplyScalar(2), 0.135, 0.867, 0.74, 0.45, 0.059, 0.075);
    box(root, new THREE.Color(0xffde63).multiplyScalar(3), 0.225, 0.872, 0.74, 0.22, 0.06, 0.079);
    box(right, leather, 0.24, 1.03, 0.555, 0.051, 0.056, 0.49);
    box(right, iron, 0.24, 1.03, 0.74, 0.135, 0.25, 0.134);
    box(right, 0x998e82, 0.24, 0.921, 0.74, 0.147, 0.038, 0.148);
  } else {
    ring(body, gold, 0, 1.395, 0, 0.187, 0.248, 0.086);
    ring(body, 0x863c35, 0, 1.715, 0, 0.162, 0.217, 0.14);
    ring(body, 0xbb6943, 0, 1.65, 0, 0.214, 0.21, 0.047);
    // Both hands lift the same bound parcel from the delivery cart for inspection.
    box(left, 0xb27741, 0, 1.03, 0.48, 0.393, 0.222, 0.294);
    for (const s of [-1, 1]) box(left, linen, s * 0.121, 1.03, 0.48, 0.032, 0.23, 0.301);
    box(left, linen, 0, 1.03, 0.48, 0.401, 0.23, 0.025);
    box(left, 0x983834, 0, 1.03, 0.639, 0.064, 0.063, 0.021);
  }
  const mesh = new THREE.SkinnedMesh(
    THREE.mergeGeometries(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  parts.forEach(g => g.dispose());
  mesh.add(root);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.name = smith ? 'smith' : 'merchant';
  mesh.receiveShadow = true;
  // Keep the bound generous enough for the raised hammer.
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius = 1.75;
  function pose(time) {
    if (smith) {
      const lift = (1 - Math.cos(time * 5)) * 0.5;
      right.rotation.x = -1.42 * lift;
      body.rotation.x = 0.012 * (1 - lift);
    } else {
      const lift = (1 - Math.cos(time * 1.85)) * 0.5;
      body.rotation.y = -0.6 * lift;
      left.rotation.x = right.rotation.x = -0.57 - 0.51 * lift;
    }
  }
  return { mesh, pose };
}

/** Called by the street view once when it opens. */
export function streetTrades(scene) {
  const stations = /** @type {ReturnType<typeof worker>[]} */ ([]);
  function stand(smith, x, z, yaw) {
    const station = worker(smith);
    station.mesh.position.set(x, heightAt(x, z), z);
    station.mesh.rotation.y = yaw;
    station.mesh.visible = false;
    scene.add(station.mesh);
    stations.push(station);
  }
  // Between the shafts, facing the load. Keep the aisle and stall fronts clear.
  if (CARTS.length) {
    const [x, z, yaw] = CARTS[0];
    stand(false, x + 1.035 * Math.sin(yaw), z + 1.035 * Math.cos(yaw), yaw + Math.PI);
  }
  const forge = placedAt('blacksmith');
  if (forge) {
    // The keeper stands on the left. Work under the other end of the eaves, away from the door.
    const {
      corners: [, , [x, z]],
      face: [u, v],
    } = outline('blacksmith', forge);
    stand(
      true,
      x - 0.96 * v - 0.14 * u,
      z + 0.96 * u - 0.14 * v,
      Math.atan2(u, v) - Math.PI / 2 - 0.55,
    );
  }
  let time = 0;
  return dt => {
    const hour = new Date(worldNow()).getHours();
    if (tfxOn()) time += dt;
    for (const { mesh, pose } of stations) {
      const { x, z } = mesh.position;
      // (The owner's own Merchant, once his model has come, in place of this one: js/square3dkeepers.js.)
      if (mesh.name === 'merchant' && SQ.keepers.some(p => p.k.model === 'npc-merchant')) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = hour >= 7 && hour < 18 && (SQ.x - x) ** 2 + (SQ.z - z) ** 2 < 18 ** 2;
      if (mesh.visible) pose(time);
    }
  };
}
