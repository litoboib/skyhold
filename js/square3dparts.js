// Small helpers for what Stonebridge builds by hand (js/square3dlots.js, js/square3dportal.js):
// shadows, and shapes in flat colours joined into one thing to draw.
export function shade(/** @type {any} */ o) {
  o.traverse((/** @type {any} */ p) => {
    if (p.isMesh) p.castShadow = p.receiveShadow = true;
  });
  return o;
}
// A shape in one flat colour, to be joined with others into one thing to draw.
export function painted(/** @type {any} */ g, /** @type {number | string} */ c) {
  const color = new THREE.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return g;
}
export function joined(/** @type {any[]} */ parts, /** @type {any} */ material) {
  const o = new THREE.Mesh(THREE.mergeGeometries(parts), material);
  parts.forEach(g => g.dispose());
  return o;
}
