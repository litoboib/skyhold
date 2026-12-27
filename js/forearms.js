// The men's usual outfit has short sleeves, and of the body under it only the head and hands were kept
// (scripts/chars3d.mjs), so there was nothing between sleeve and hand. This puts the forearms back,
// once for each body as the art is unpacked: part of the skin's own mesh, so they cost no more to draw.

const ROUND = 8; // (sides)
// Along the arm, from the elbow (0) to the wrist (1): how thick, in metres on a man 1.8 m tall.
const RINGS = [
  [-0.04, 0.044],
  [0.25, 0.05],
  [0.6, 0.042],
  [1.02, 0.031],
];

/** Gives body `scene` its forearms, if it is one that lacks them. @param {any} scene */
export function addForearms(scene) {
  const mesh = scene.getObjectByName('MI_Superhero_Male');
  if (!mesh?.isSkinnedMesh || mesh.geometry.userData.forearms) return;
  const { bones, boneInverses } = mesh.skeleton,
    old = mesh.geometry,
    a = old.attributes,
    n = a.position.count,
    get = (/** @type {any} */ at, /** @type {number} */ i) =>
      Array.from({ length: at.itemSize }, (_, k) => at.getComponent(i, k)),
    all = (/** @type {any} */ at) => Array.from({ length: n }, (_, i) => get(at, i)).flat(),
    pos = all(a.position),
    nor = all(a.normal),
    uv = all(a.uv),
    idx = all(a.skinIndex),
    wt = all(a.skinWeight),
    tris = old.index ? Array.from(old.index.array) : Array.from({ length: n }, (_, i) => i),
    // Where a bone is in the mesh's own space, as it was bound.
    home = (/** @type {number} */ b) =>
      new THREE.Vector3()
        .setFromMatrixPosition(boneInverses[b].clone().invert())
        .applyMatrix4(mesh.bindMatrixInverse);
  for (const side of ['l', 'r']) {
    const arm = bones.findIndex((/** @type {any} */ b) => b.name === 'lowerarm_' + side),
      hand = bones.findIndex((/** @type {any} */ b) => b.name === 'hand_' + side);
    if (arm < 0 || hand < 0) return;
    const elbow = home(arm),
      wrist = home(hand),
      along = wrist.clone().sub(elbow),
      dir = along.clone().normalize(),
      u = new THREE.Vector3(0, 0, 1).cross(dir).normalize(),
      v = dir.clone().cross(u),
      size = along.length() / 0.25, // (whatever the mesh is measured in: a forearm is 25 cm)
      p = new THREE.Vector3();
    // The skin's colour: that of the hand, at the wrist.
    let near = 0,
      best = Infinity;
    for (let i = 0; i < n; i++) {
      const d = p.fromBufferAttribute(a.position, i).distanceTo(wrist);
      if (d < best) [best, near] = [d, i];
    }
    const first = pos.length / 3;
    for (const [t, r] of RINGS)
      for (let k = 0; k < ROUND; k++) {
        const w = (k / ROUND) * Math.PI * 2,
          out = u.clone().multiplyScalar(Math.cos(w)).addScaledVector(v, Math.sin(w));
        pos.push(
          ...p
            .copy(elbow)
            .addScaledVector(along, t)
            .addScaledVector(out, r * size)
            .toArray(),
        );
        nor.push(...out.toArray());
        uv.push(...get(a.uv, near));
        idx.push(arm, 0, 0, 0);
        wt.push(1, 0, 0, 0);
      }
    for (let ring = 0; ring < RINGS.length - 1; ring++)
      for (let k = 0; k < ROUND; k++) {
        const c = first + ring * ROUND + k,
          d = first + ring * ROUND + ((k + 1) % ROUND);
        tris.push(c, d, c + ROUND, d, d + ROUND, c + ROUND);
      }
  }
  const g = new THREE.BufferGeometry(),
    put = (/** @type {string} */ name, /** @type {number[]} */ list, /** @type {number} */ size) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  put('position', pos, 3);
  put('normal', nor, 3);
  put('uv', uv, 2);
  put('skinWeight', wt, 4);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(idx), 4));
  g.setIndex(tris);
  g.userData.forearms = true;
  mesh.geometry = g;
  old.dispose();
}
