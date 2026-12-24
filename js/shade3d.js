// Shadows for less work, looking the same (the town, js/square3d.js).
// Every frame a light first draws its shadow picture: everything standing near, whether or not its
// shadow can be seen. Here whatever throws its shadow wholly outside the view is left out of it.
// Only what surely cannot be seen is left out (tests/shade.test.js compares the pictures).

const FLOOR = -1, // below everything a shadow can fall on
  SOFT = 0.4; // a shadow's soft edge, and the little that lights push it aside, in units
/** The view and the sun of the frame being drawn. */
const now = {
  /** @type {any} */ view: null,
  /** @type {any} */ light: null,
  /** @type {any} */ box: null, // what the light's shadow picture covers
  dir: { x: 0, y: 0, z: 0 },
};
/** @type {any} */
let ball = null,
  /** @type {any} */
  m4 = null;

// Whether the shadow of a ball (a middle c and a radius r) may fall into the view. It travels away
// from the sun until it is under the floor, so it is out of view when both ends of its way are
// beyond the same side of the view.
function falls(/** @type {{ x: number, y: number, z: number }} */ c, /** @type {number} */ r) {
  const { dir, view } = now;
  if (dir.y > -0.05) return true; // (a sun this low throws shadows without end)
  const far = Math.max(0, (c.y + r - FLOOR) / -dir.y),
    x = c.x + dir.x * far,
    y = c.y + dir.y * far,
    z = c.z + dir.z * far;
  for (const { normal: n, constant } of view.planes)
    if (
      n.x * c.x + n.y * c.y + n.z * c.z + constant < -r - SOFT &&
      n.x * x + n.y * y + n.z * z + constant < -r - SOFT
    )
      return false;
  return true;
}
// Stands in for three.js's own question while it draws a shadow picture: is this in it?
function wanted(/** @type {any} */ o) {
  const own = o.boundingSphere !== undefined ? o : o.geometry;
  if (own.boundingSphere === null) own.computeBoundingSphere();
  ball.copy(own.boundingSphere).applyMatrix4(o.matrixWorld);
  return this.intersectsSphere(ball) && falls(ball.center, ball.radius);
}
/** Before each picture: the camera that sees it (its place worked out) and the sun. */
export function shadeFor(/** @type {any} */ light, /** @type {any} */ cam) {
  ball ||= new THREE.Sphere();
  m4 ||= new THREE.Matrix4();
  now.view ||= new THREE.Frustum();
  now.view.setFromProjectionMatrix(
    m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
  );
  now.light = light?.castShadow ? light : null;
  if (!now.light) return;
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
  light.shadow.updateMatrices(light);
  now.box = light.shadow.getFrustum();
  now.box.intersectsObject = wanted;
  const a = light.matrixWorld.elements,
    b = light.target.matrixWorld.elements,
    x = b[12] - a[12],
    y = b[13] - a[13],
    z = b[14] - a[14],
    d = Math.hypot(x, y, z) || 1;
  Object.assign(now.dir, { x: x / d, y: y / d, z: z / d });
}
/** Whether a ball is in the view of the frame being drawn. */
export const inSight = (/** @type {any} */ b) => now.view.intersectsSphere(b);
/** Whether figure g (shadeBody), or its shadow, may be seen in the frame being drawn. */
export function bodySeen(/** @type {any} */ g) {
  ball.center.copy(g.position).y += 0.65;
  ball.radius = g.userData.reach;
  return inSight(ball) || shadeSeen(ball);
}
/** Whether a ball's shadow may be seen in the frame being drawn. */
export const shadeSeen = (/** @type {any} */ b) =>
  !!now.light && now.box.intersectsSphere(b) && falls(b.center, b.radius);

// The shadow picture's paint, one for each kind of thing. three.js has a single one for all, and
// picks its shader anew whenever a copied thing, a figure or a still one follows another kind: ten
// times and more in every picture. The paint is the same, so the shadows are.
/** @type {Record<string, any>} */
const paints = {};
/** Gives mesh o the shadow paint of its kind. (See-through pictures have their own already.) */
export function shadeOwn(/** @type {any} */ o) {
  const kind = o.isInstancedMesh ? 'copies' : 'body',
    also = o.onBeforeShadow;
  if ([].concat(o.material).some((/** @type {any} */ m) => m.alphaTest > 0)) return;
  if (paints[kind]) return void (o.customDepthMaterial = paints[kind]);
  // (three.js shows its paint only as it draws: the first of a kind copies it then)
  o.onBeforeShadow = function (/** @type {any[]} */ ...a) {
    this.customDepthMaterial = paints[kind] ||= a[5].clone();
    this.onBeforeShadow = also;
    also.apply(this, a);
  };
}
/** Leaves o and what it holds out of each picture's moving about: it stays where it is for good. */
export function standsStill(/** @type {any} */ o) {
  o.updateMatrixWorld(true);
  o.updateMatrixWorld = () => {};
}
/** Leaves o out of it only while asleep() says so. */
export function sleeps(/** @type {any} */ o, /** @type {() => boolean} */ asleep) {
  const move = o.updateMatrixWorld;
  o.updateMatrixWorld = function (/** @type {boolean} */ force) {
    if (!asleep()) move.call(this, force);
  };
}

/**
 * Lets a figure g be skipped when it is out of view, like everything else. Its meshes move with its
 * bones, so three.js cannot tell where they are: here they are somewhere within r units of the
 * figure's middle, whatever it holds and however it stands, sits or lies.
 */
export function shadeBody(/** @type {any} */ g, r = 2.5) {
  g.updateWorldMatrix(true, true);
  g.userData.reach = r;
  g.traverse((/** @type {any} */ x) => {
    if (!x.isSkinnedMesh) return;
    const to = new THREE.Matrix4().copy(x.matrixWorld).invert().multiply(g.matrixWorld);
    x.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.65, 0), r).applyMatrix4(to);
    x.frustumCulled = true;
    shadeOwn(x);
  });
}
