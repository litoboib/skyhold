// Folding oak shutters on the two lower windows of a lotHouse (square3dlots.js).
// Imported shops have different fronts, with the windows painted into the model.
import { SQ } from './square3d.js';
import { SBP } from './square3dplaces.js';
import { painted } from './square3dparts.js';
import { PLACES } from './stonebridgeplaces.js';
import { wxNow } from './weather.js';
import { tfxOn } from './townfx.js';

function leaves() {
  const parts = [painted(new THREE.BoxGeometry(0.164, 0.795, 0.035), 0x85522f)];
  for (const y of [-0.26, 0.26]) {
    parts.push(painted(new THREE.BoxGeometry(0.158, 0.065, 0.047).translate(0, y, 0), 0x343237));
    parts.push(painted(new THREE.BoxGeometry(0.035, 0.035, 0.056).translate(0, y, 0), 0xc79b56));
  }
  const geometry = THREE.mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  const mesh = new THREE.InstancedMesh(
    geometry,
    new THREE.MeshLambertMaterial({ vertexColors: true }),
    PLACES.lots.length * 8,
  );
  mesh.name = 'Stonebridge shop shutters';
  mesh.count = 0;
  mesh.visible = false;
  mesh.receiveShadow = true;
  // Cull each shop below. The batch changes bounds as the player walks.
  mesh.frustumCulled = false;
  return mesh;
}

function shops() {
  // sbPlaces adds one fade box per occupied lot, in the same order as the list.
  return SBP.list
    .filter(({ q }) => q?.p && q.inLot !== false)
    .map(({ q }, i) => ({ q, house: SBP.fade[i] }))
    .filter(({ q }) => !(q.p.hp <= 0) && ['workshop', 'forge', 'smithy', 'apoth'].includes(q.p.k))
    .map(({ house }) => ({ house, world: house.inverse.clone().invert() }));
}

export function shopShutters(/** @type {any} */ scene) {
  const mesh = leaves(),
    local = new THREE.Matrix4();
  scene.add(mesh);
  let group = null,
    fronts = /** @type {ReturnType<typeof shops>} */ ([]),
    closed = -1,
    visible = -1;
  return (/** @type {number} */ dt) => {
    if (group !== SBP.group) {
      group = SBP.group;
      fronts = shops();
      visible = -1;
    }
    if (!fronts.length) {
      mesh.visible = false;
      return;
    }
    const target = wxNow().phase === 'night' ? 1 : 0,
      step = dt * 0.8,
      next =
        closed < 0 || !tfxOn() ? target : closed + Math.max(-step, Math.min(step, target - closed));
    let mask = 0;
    fronts.forEach(({ house, world }, i) => {
      const m = world.elements;
      if (!house.hidden && Math.hypot(SQ.x - m[12], SQ.z - m[14]) < 28) mask |= 1 << i;
    });
    if (next === closed && visible === mask) return;
    closed = next;
    visible = mask;
    // Each pair folds out at the middle hinge. Even fully open it stays within
    // the 0.35 walking margin, above the trade goods and clear of the doorway.
    const angle = 1.34 * (1 - closed * closed * (3 - 2 * closed)),
      run = 0.17 * Math.cos(angle),
      rise = 0.17 * Math.sin(angle);
    mesh.count = 0;
    fronts.forEach(({ house, world }, i) => {
      if (!(mask & (1 << i))) return;
      const max = house.box.max,
        center = (max.x - 0.1) * 0.64;
      for (const windowSide of [-1, 1])
        for (const jamb of [-1, 1])
          for (const half of [0, 1]) {
            local.makeRotationY(jamb * (half ? -angle : angle));
            local.setPosition(
              windowSide * center + jamb * (0.35 - (half + 0.5) * run),
              1.5,
              max.z + 0.025 + rise / 2,
            );
            mesh.setMatrixAt(mesh.count++, local.premultiply(world));
          }
    });
    mesh.visible = mesh.count > 0;
    mesh.instanceMatrix.needsUpdate = true;
  };
}
