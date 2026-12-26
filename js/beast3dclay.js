// Dungeons in 3D, the clay the four-legged beasts are made of: it collects corners and triangles into
// one shape, by skins drawn round rings, tufts and thorns, and single sharp faces. What a beast looks
// like is js/beast3dshape.js.

/** @typedef {[number, number, number]} Spot3 */
/** @typedef {[bone: number, second?: number, share?: number]} Held which bone moves a corner; a second one takes a share */
/** @typedef {[number, number]} Dot a colour's place on the palette (js/delve3dpaint.js) */

// Rings of a skin, from one end to the other. y, z: the ring's middle (z: forward). w: half its
// width. up, down: how far it reaches to either side of that. shade: along its top, its sides and
// underneath, from the back's colour (0) over the coat's (0.5) to the belly's (1).
/** @typedef {{ y: number, z: number, w: number, up: number, down: number, shade: Spot3, by: Held }} Ring */
/** @returns {Ring} */
export const ring = (
  y,
  z,
  w,
  up,
  down,
  /** @type {Spot3} */ shade,
  bone,
  second = 0,
  share = 0,
) => ({
  y,
  z,
  w,
  up,
  down,
  shade,
  by: [bone, second, share],
});

/**
 * A shape with nothing in it yet. bend: moves every corner to where this kind of beast has it.
 * @param {(p: Spot3) => Spot3} bend
 */
export const clay = bend => ({
  bend,
  at: /** @type {number[]} */ ([]),
  uv: /** @type {number[]} */ ([]),
  bones: /** @type {number[]} */ ([]),
  shares: /** @type {number[]} */ ([]),
  index: /** @type {number[]} */ ([]),
  lit: /** @type {number[]} */ ([]),
});
/** @typedef {ReturnType<typeof clay>} Clay */
/** One corner more; gives its number. @param {Clay} s @param {Spot3} p @param {Dot} dot */
function corner(s, p, dot, by) {
  const [a, b = 0, share = 0] = /** @type {Held} */ (by);
  s.at.push(...s.bend(p));
  s.uv.push(...dot);
  s.bones.push(a, b, 0, 0);
  s.shares.push(1 - share, share, 0, 0);
  return s.at.length / 3 - 1;
}
/**
 * A triangle with corners of its own, so that it stays sharp, seen from the side away from `inside`.
 * @param {Clay} s @param {Spot3[]} ps @param {Spot3} inside
 */
export function facet(s, ps, dots, by, inside) {
  const [a, b, c] = ps.map(p => new THREE.Vector3(...p)),
    out = b.clone().sub(a).cross(c.clone().sub(a)),
    [i, j, k] = ps.map((p, n) => corner(s, p, dots[n] || dots[0], by));
  s.index.push(i, ...(out.dot(a.sub(new THREE.Vector3(...inside))) > 0 ? [j, k] : [k, j]));
  return [i, j, k];
}
/**
 * A skin round rings, `sides` corners to each (one where a ring has no width: a tip).
 * @param {Clay} s @param {Ring[]} rings @param {number} sides @param {(shade: number) => Dot} coat
 * @param {(by: Held) => Held} by the bones it is on
 * @param {(ring: number) => number} x how far to the side a ring is
 */
export function skin(s, rings, sides, coat, by = b => b, x = () => 0) {
  /** @type {number[][]} */
  const rows = rings.map((r, i) => {
    // (across the way the skin runs, which bends up and down but never sideways)
    const p = rings[Math.max(0, i - 1)],
      q = rings[Math.min(rings.length - 1, i + 1)],
      long = Math.hypot(q.y - p.y, q.z - p.z),
      ny = (q.z - p.z) / long,
      nz = -(q.y - p.y) / long;
    return Array.from({ length: r.w ? sides : 1 }, (_, k) => {
      const a = (k / sides) * 2 * Math.PI,
        c = Math.cos(a),
        far = c * (c > 0 ? r.up : r.down),
        [top, side, under] = r.shade;
      return corner(
        s,
        [x(i) + Math.sin(a) * r.w, r.y + ny * far, r.z + nz * far],
        coat(side + (c > 0 ? (top - side) * Math.min(1, c * 1.1) : (side - under) * c)),
        by(r.by),
      );
    });
  });
  for (let i = 1; i < rows.length; i++)
    for (let k = 0; k < sides; k++) {
      const [a, b] = [rows[i - 1], rows[i]],
        at = (/** @type {number[]} */ r, /** @type {number} */ n) => r[n % r.length];
      if (a.length > 1) s.index.push(at(a, k), at(b, k), at(a, k + 1));
      if (b.length > 1) s.index.push(at(a, k + 1), at(b, k), at(b, k + 1));
    }
}
/**
 * A tuft or a thorn: from its foot to its tip, as wide as `wide`, its back raised by `out`.
 * @param {Clay} s @param {Spot3} foot @param {Spot3} tip
 */
export function tuft(s, foot, tip, wide, out, dots, by, whole = false) {
  const add = (/** @type {Spot3} */ v, k = 1) =>
      /** @type {Spot3} */ (foot.map((n, i) => n + v[i] * k)),
    [l, r, back] = [add(wide, -1), add(wide), add(out)],
    inside = /** @type {Spot3} */ (foot.map((n, i) => (n * 3 + out[i] + tip[i]) / 4 + 1e-4)),
    [low, high] = dots;
  facet(s, [l, back, tip], [low, low, high], by, inside);
  facet(s, [back, r, tip], [low, low, high], by, inside);
  if (whole) facet(s, [r, l, tip], [low, low, high], by, inside);
}
/** An eye: always lit from above, whichever way the head is held. @param {Clay} s @param {Spot3[]} ps */
export function eye(s, ps, dot, by) {
  s.lit.push(...facet(s, ps, [dot], by, [0, 0.5, 0.6]));
}
/** The finished shape. @param {Clay} s */
export function fired(s) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(s.at, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(s.bones), 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(s.shares, 4));
  geo.setIndex(s.index);
  geo.computeVertexNormals();
  for (const i of s.lit) geo.attributes.normal.setXYZ(i, 0, 1, 0);
  return geo;
}
