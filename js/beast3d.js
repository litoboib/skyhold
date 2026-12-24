// Dungeons in 3D, the four-legged beasts: wolves, hounds, hyenas and the hart. The art packs have no
// animals, so their shape is made here from numbers: one skin over the whole spine from the tail to
// the nose, four legs, a ruff, ears and eyes. It must be known at a glance from high above, so the
// back is dark, the belly and muzzle pale, the chest deep, the waist narrow and the tail bushy.
// Each kind differs by the numbers in its look (`beast` in js/monsters.js, BeastLook in
// types/data.d.ts). All of a kind and colour share one shape, and each is drawn as one thing.
import { have } from './core.js';
import { R } from './raid.js';
import { hitFlash } from './hitfx.js';
import { T3 } from './town3d.js';
import { d3Dot, d3Paint, d3Shades } from './delve3dpaint.js';

/** @typedef {[number, number, number]} Spot3 */
/** @typedef {[bone: number, second?: number, share?: number]} Held which bone moves a corner; a second one takes a share */

const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));

// ---------- bones ----------
// Few enough that the picture they are sent in stays the smallest there is (16 at most).
const BODY = 0,
  NECK = 1,
  HEAD = 2,
  JAW = 3,
  TAIL = 4,
  LEG = 5, // the four upper legs, then the four lower ones
  SHIN = 9;
// Fore left, fore right, hind left, hind right: which way each stands out, and whether it is a hind one.
const LEGS = [
  { side: -1, hind: false },
  { side: 1, hind: false },
  { side: -1, hind: true },
  { side: 1, hind: true },
];
/** Where each bone turns, and the bone it hangs on. @type {{ at: Spot3, on?: number }[]} */
const BONES = [
  { at: [0, 0.5, -0.24] },
  { at: [0, 0.57, 0.33], on: BODY },
  { at: [0, 0.63, 0.53], on: NECK },
  { at: [0, 0.555, 0.67], on: HEAD },
  { at: [0, 0.55, -0.44], on: BODY },
  ...LEGS.map(l => ({
    at: /** @type {Spot3} */ ([l.side * 0.1, 0.47, l.hind ? -0.28 : 0.24]),
    on: BODY,
  })),
  ...LEGS.map((l, i) => ({
    at: /** @type {Spot3} */ ([l.side * 0.11, 0.3, l.hind ? -0.21 : 0.2]),
    on: LEG + i,
  })),
];

// ---------- the shape of a wolf ----------
// Rings of a skin, from one end to the other. y, z: the ring's middle (z: forward). w: half its
// width. up, down: how far it reaches to either side of that. shade: along its top, its sides and
// underneath, from the back's colour (0) over the coat's (0.5) to the belly's (1).
/** @typedef {{ y: number, z: number, w: number, up: number, down: number, shade: Spot3, by: Held }} Ring */
/** @returns {Ring} */
const ring = (y, z, w, up, down, /** @type {Spot3} */ shade, bone, second = 0, share = 0) => ({
  y,
  z,
  w,
  up,
  down,
  shade,
  by: [bone, second, share],
});
const SPINE = [
  ring(0.22, -0.98, 0, 0, 0, [0, 0, 0], TAIL),
  ring(0.27, -0.89, 0.035, 0.035, 0.035, [0, 0.05, 0.1], TAIL),
  ring(0.38, -0.74, 0.07, 0.068, 0.066, [0.05, 0.4, 0.8], TAIL),
  ring(0.49, -0.58, 0.056, 0.055, 0.055, [0.02, 0.42, 0.85], TAIL),
  ring(0.55, -0.47, 0.045, 0.045, 0.045, [0, 0.4, 0.8], BODY, TAIL, 0.5),
  ring(0.54, -0.42, 0.09, 0.085, 0.1, [0, 0.45, 0.85], BODY),
  ring(0.535, -0.29, 0.13, 0.125, 0.15, [0, 0.45, 0.9], BODY),
  ring(0.54, -0.08, 0.092, 0.1, 0.1, [0, 0.45, 1], BODY),
  ring(0.525, 0.1, 0.14, 0.14, 0.17, [0, 0.45, 1], BODY),
  ring(0.53, 0.24, 0.16, 0.165, 0.2, [0, 0.45, 1], BODY),
  ring(0.57, 0.35, 0.135, 0.13, 0.17, [0.02, 0.5, 1], BODY, NECK, 0.5),
  ring(0.605, 0.45, 0.108, 0.105, 0.12, [0.05, 0.55, 1], NECK),
  ring(0.625, 0.55, 0.122, 0.09, 0.085, [0.1, 0.7, 1], NECK, HEAD, 0.8),
  ring(0.62, 0.635, 0.108, 0.07, 0.075, [0.12, 0.85, 1], HEAD),
  ring(0.592, 0.695, 0.062, 0.052, 0.054, [0.3, 1, 1], HEAD),
  ring(0.572, 0.81, 0.05, 0.04, 0.038, [0.5, 1, 1], HEAD),
  ring(0.565, 0.835, 0, 0, 0, [0.6, 1, 1], HEAD),
];
// The same down a leg: the shoulder or hip shows from above, and the knee and the hock bend.
const FORELEG = [
    ring(0.53, 0.22, 0.03, 0.05, 0.05, [0.35, 0.25, 0.4], 0),
    ring(0.43, 0.235, 0.054, 0.08, 0.07, [0.45, 0.4, 0.5], 0),
    ring(0.3, 0.2, 0.04, 0.045, 0.045, [0.6, 0.5, 0.6], 0, 1, 0.5),
    ring(0.13, 0.235, 0.027, 0.03, 0.03, [0.8, 0.75, 0.8], 1),
    ring(0.05, 0.235, 0.028, 0.03, 0.03, [0.9, 0.85, 0.9], 1),
    ring(0.026, 0.27, 0.042, 0.028, 0.026, [0.9, 0.9, 0.9], 1),
    ring(0.012, 0.325, 0, 0, 0, [0.7, 0.7, 0.7], 1),
  ],
  HINDLEG = [
    ring(0.55, -0.28, 0.03, 0.06, 0.06, [0.35, 0.25, 0.4], 0),
    ring(0.44, -0.27, 0.062, 0.1, 0.09, [0.45, 0.4, 0.5], 0),
    ring(0.32, -0.21, 0.046, 0.06, 0.06, [0.6, 0.5, 0.6], 0, 1, 0.5),
    ring(0.17, -0.34, 0.026, 0.032, 0.032, [0.8, 0.75, 0.8], 1),
    ring(0.05, -0.315, 0.027, 0.03, 0.03, [0.9, 0.85, 0.9], 1),
    ring(0.026, -0.285, 0.042, 0.028, 0.026, [0.9, 0.9, 0.9], 1),
    ring(0.012, -0.23, 0, 0, 0, [0.7, 0.7, 0.7], 1),
  ];

/**
 * Collects corners and triangles into one shape. bend: moves every corner to where this kind has it.
 * @param {(p: Spot3) => Spot3} bend
 */
function sculpt(bend) {
  /** @type {number[]} */
  const at = [],
    uv = [],
    bones = [],
    shares = [],
    index = [],
    lit = [];
  const corner = (/** @type {Spot3} */ p, /** @type {[number, number]} */ dot, by) => {
      const [a, b = 0, share = 0] = /** @type {Held} */ (by);
      at.push(...bend(p));
      uv.push(...dot);
      bones.push(a, b, 0, 0);
      shares.push(1 - share, share, 0, 0);
      return at.length / 3 - 1;
    },
    // A triangle with corners of its own, so that it stays sharp, seen from the side away from `in`.
    facet = (/** @type {Spot3[]} */ ps, dots, by, /** @type {Spot3} */ inside) => {
      const [a, b, c] = ps.map(p => new THREE.Vector3(...p)),
        out = b.clone().sub(a).cross(c.clone().sub(a)),
        [i, j, k] = ps.map((p, n) => corner(p, dots[n] || dots[0], by));
      index.push(i, ...(out.dot(a.sub(new THREE.Vector3(...inside))) > 0 ? [j, k] : [k, j]));
      return [i, j, k];
    };
  return {
    facet,
    /**
     * A skin round rings, `sides` corners to each (one where a ring has no width: a tip).
     * @param {Ring[]} rings @param {(shade: number) => [number, number]} coat
     * @param {(by: Held) => Held} by the bones it is on
     * @param {(ring: number) => number} x how far to the side a ring is
     */
    skin(rings, sides, coat, by = b => b, x = () => 0) {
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
          if (a.length > 1) index.push(at(a, k), at(b, k), at(a, k + 1));
          if (b.length > 1) index.push(at(a, k + 1), at(b, k), at(b, k + 1));
        }
    },
    /** A tuft or a thorn: from its foot to its tip, as wide as `wide`, its back raised by `out`. */
    tuft(/** @type {Spot3} */ foot, /** @type {Spot3} */ tip, wide, out, dots, by, whole = false) {
      const add = (/** @type {Spot3} */ v, k = 1) =>
          /** @type {Spot3} */ (foot.map((n, i) => n + v[i] * k)),
        [l, r, back] = [add(wide, -1), add(wide), add(out)],
        inside = /** @type {Spot3} */ (foot.map((n, i) => (n * 3 + out[i] + tip[i]) / 4 + 1e-4)),
        [low, high] = dots;
      facet([l, back, tip], [low, low, high], by, inside);
      facet([back, r, tip], [low, low, high], by, inside);
      if (whole) facet([r, l, tip], [low, low, high], by, inside);
    },
    /** An eye: always lit from above, whichever way the head is held. */
    eye(/** @type {Spot3[]} */ ps, dot, by) {
      lit.push(...facet(ps, [dot], by, [0, 0.5, 0.6]));
    },
    done() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(bones), 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(shares, 4));
      geo.setIndex(index);
      geo.computeVertexNormals();
      for (const i of lit) geo.attributes.normal.setXYZ(i, 0, 1, 0);
      return geo;
    },
  };
}

/**
 * The shape of one kind of beast.
 * @param {BeastLook} look @param {import('three').Color} coat
 */
function beastGeo(look, coat) {
  const {
      bulk = 1,
      ruff = 1,
      crest = 0,
      ears = 1,
      snout = 1,
      brush = 1,
      tail = 1,
      slope = 0,
      legs = 0,
      neck = 0,
      stripes = 0,
    } = look,
    tone = (/** @type {string | undefined} */ c, k) =>
      c ? new THREE.Color(c) : coat.clone().multiplyScalar(k),
    pale = look.belly
      ? new THREE.Color(look.belly)
      : coat.clone().lerp(new THREE.Color(0xf4ead8), 0.55),
    fur = d3Shades([tone(look.back, 0.1), coat, pale]),
    solid = (/** @type {any} */ c) => d3Dot(new THREE.Color(c)),
    dark = solid(0x17141a),
    bend = (/** @type {Spot3} */ [x, y, z]) => {
      // Longer or shorter legs; a back that slopes down to the hips; a neck held high.
      y += Math.min(y, 0.44) * legs;
      y *= 1 - slope * clamp((0.3 - z) / 0.6);
      const up = clamp((z - 0.3) / 0.28);
      y += neck * up * up * (3 - 2 * up);
      return /** @type {Spot3} */ ([x, y, z]);
    },
    s = sculpt(bend),
    // This kind's own spine: how heavy, how long in the tail and the snout, how thick in the ruff.
    spine = SPINE.map((r, i) => {
      const k = i < 4 ? brush : i < 11 ? bulk : i === 11 ? (bulk + 0.25 * ruff) / 1.1 : 1,
        o = { ...r, w: r.w * k, up: r.up * (i < 4 ? k : (k + 1) / 2), down: r.down * k };
      if (i < 4) {
        o.z = -0.47 + (r.z + 0.47) * tail;
        o.y = 0.55 + (r.y - 0.55) * tail;
      }
      if (i > 13) o.z = 0.65 + (r.z - 0.65) * snout;
      if (stripes && i > 5 && i < 11 && i % 2) o.shade = [0, 0.45 - stripes, 0.8];
      return o;
    });
  s.skin(spine, 8, fur);
  LEGS.forEach((l, i) => {
    const thick = 0.4 + 0.6 * bulk,
      rings = (l.hind ? HINDLEG : FORELEG).map((r, n) => ({
        ...r,
        w: r.w * thick,
        up: r.up * thick,
        down: r.down * thick,
        shade: look.socks
          ? /** @type {Spot3} */ (r.shade.map(v => v + (0.02 - v) * clamp((n - 1) / 2)))
          : r.shade,
      }));
    s.skin(
      rings,
      5,
      fur,
      ([a, b, k]) => [a ? SHIN + i : LEG + i, b ? SHIN + i : 0, k],
      () => l.side * 0.105,
    );
  });

  // ---- the head ----
  const face = 0.65 + 0.185 * snout;
  for (const side of [-1, 1]) {
    // Pointed ears, dark behind and pale within.
    const e = ears,
      foot = /** @type {Spot3} */ ([side * 0.072, 0.68, 0.55]),
      tip = /** @type {Spot3} */ ([side * (0.072 + 0.03 * e), 0.69 + 0.14 * e, 0.545]),
      l = /** @type {Spot3} */ ([foot[0] - 0.036 * e, 0.68, 0.565]),
      r = /** @type {Spot3} */ ([foot[0] + 0.036 * e, 0.675, 0.565]),
      behind = /** @type {Spot3} */ ([foot[0], 0.665, 0.5]),
      inside = /** @type {Spot3} */ ([foot[0], 0.7, 0.545]);
    s.facet([l, r, tip], [fur(0.9)], [HEAD], inside);
    s.facet([l, behind, tip], [fur(0.05)], [HEAD], inside);
    s.facet([behind, r, tip], [fur(0.05)], [HEAD], inside);
    // Eyes that catch the light.
    s.eye(
      [
        [side * 0.034, 0.669, 0.676],
        [side * 0.086, 0.67, 0.636],
        [side * 0.07, 0.644, 0.69],
      ],
      solid(look.eyes || '#ffc83d'),
      [HEAD],
    );
  }
  s.tuft(
    [0, 0.572, face - 0.03],
    [0, 0.578, face + 0.02],
    [0.034, 0, 0],
    [0, 0.042, 0],
    [dark, dark],
    [HEAD],
    true,
  );
  // The lower jaw, red within.
  const jaw = /** @type {Spot3[]} */ ([
      [-0.036, 0.55, 0.68],
      [0.036, 0.55, 0.68],
      [0, 0.545, face - 0.03],
      [0, 0.515, 0.69],
    ]),
    mid = /** @type {Spot3} */ ([0, 0.54, 0.72]);
  s.facet([jaw[0], jaw[1], jaw[2]], [solid(0x9c2222)], [JAW], mid);
  s.facet([jaw[0], jaw[3], jaw[2]], [fur(1)], [JAW], mid);
  s.facet([jaw[3], jaw[1], jaw[2]], [fur(1)], [JAW], mid);

  // ---- fur, thorns and horns ----
  // The ruff: two rows of tufts round the neck, swept back over the shoulders.
  if (ruff)
    for (const [y, z, r, n, long, out, by] of [
      [0.6, 0.46, 0.106, 8, 0.15, 0.052, NECK],
      [0.565, 0.34, 0.135, 9, 0.19, 0.034, BODY],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / (n - 1) - 0.5) * 4.4,
          [sin, cos] = [Math.sin(a), Math.cos(a)],
          from = r * (by === BODY ? bulk : (bulk + 0.25 * ruff) / 1.1),
          to = from + out * ruff,
          shade = 0.45 - 0.4 * cos;
        s.tuft(
          [sin * from, y + cos * from, z],
          [sin * to, y + cos * to, z - long * (0.4 + 0.6 * ruff)],
          [cos * 0.058, -sin * 0.058, 0],
          [sin * 0.026, cos * 0.026, 0],
          [fur(shade), fur(shade + 0.2)],
          [by],
        );
      }
  // Hair standing up along the back.
  for (let i = 0; crest && i < 6; i++) {
    const z = 0.27 - i * 0.12;
    s.tuft(
      [0, 0.63, z],
      [0, 0.69 + 0.07 * crest, z - 0.13],
      [0.03, 0, 0],
      [0, 0.05, 0.02],
      [fur(0), look.ember ? solid(look.ember) : fur(0)],
      [BODY],
      true,
    );
  }
  // Thorns over the back and shoulders.
  for (let i = 0; look.thorns && i < 14; i++) {
    const a = [-1.05, -0.35, 0.35, 1.05][i % 4] + (i % 3) * 0.12,
      z = 0.28 - i * 0.05,
      [sin, cos] = [Math.sin(a), Math.cos(a)];
    s.tuft(
      [sin * 0.11, 0.53 + cos * 0.11, z],
      [sin * 0.25, 0.55 + cos * 0.24, z - 0.05],
      [cos * 0.02, -sin * 0.02, 0],
      [0, 0, 0.03],
      [solid(look.thorns), solid('#e9d9a6')],
      [BODY],
      true,
    );
  }
  // Antlers: a beam that sweeps out, up and forward, and its points.
  for (const side of look.antlers ? [-1, 1] : []) {
    const horn = solid(look.antlers),
      out = [0.03, 0.14, 0.22, 0.2];
    s.skin(
      [
        ring(0.67, 0.55, 0.026, 0.026, 0.026, [0, 0, 0], HEAD),
        ring(0.79, 0.5, 0.022, 0.024, 0.024, [0, 0, 0], HEAD),
        ring(0.93, 0.51, 0.018, 0.02, 0.02, [0, 0, 0], HEAD),
        ring(1.06, 0.58, 0, 0, 0, [0, 0, 0], HEAD),
      ],
      3,
      () => horn,
      b => b,
      i => side * out[i],
    );
    for (const [x, y, z, dx, dy, dz] of [
      [0.07, 0.72, 0.54, 0.02, 0.1, 0.14],
      [0.14, 0.79, 0.5, 0.03, 0.12, 0.13],
      [0.21, 0.92, 0.5, 0.09, 0.13, -0.05],
    ])
      s.tuft(
        [side * x, y, z],
        [side * (x + dx), y + dy, z + dz],
        [0.02, 0, 0],
        [0, -0.012, 0.026],
        [horn, horn],
        [HEAD],
        true,
      );
  }

  const geo = s.done(),
    p = geo.attributes.position,
    on = geo.attributes.skinIndex;
  // Half the body's width: how high its middle is when it lies on its side.
  geo.userData.wide = 0;
  for (let i = 0; i < p.count; i++)
    if (on.getX(i) === BODY && p.getY(i) < 0.6)
      geo.userData.wide = Math.max(geo.userData.wide, p.getX(i));
  geo.userData.joints = BONES.map(b => bend(b.at));
  return geo;
}

// ---------- one beast ----------
/**
 * A beast of the kind that look tells of, in a coat of colour c (its kind's col, else wolf grey).
 * It shares its shape with all like it; the bones, and the material that flashes when it is hit,
 * are its own.
 * @param {BeastLook} look @param {string | undefined} c @param {boolean} boss
 */
export function d3Beast(look, c, boss) {
  have(T3);
  T3.cgeo = T3.cgeo || {};
  const coat = new THREE.Color(look.coat || c || '#8b8d96').multiplyScalar(boss ? 0.62 : 1),
    key = 'beast' + coat.getHexString() + JSON.stringify(look),
    geo = (T3.cgeo[key] ||= beastGeo(look, coat)),
    mat = new THREE.MeshLambertMaterial({ map: d3Paint() }),
    g = new THREE.SkinnedMesh(geo, mat),
    /** @type {Spot3[]} */
    joints = geo.userData.joints,
    bones = joints.map(() => new THREE.Bone());
  joints.forEach((p, i) => {
    const on = BONES[i].on,
      from = on === undefined ? [0, 0, 0] : joints[on];
    bones[i].position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]);
    (on === undefined ? g : bones[on]).add(bones[i]);
  });
  g.bind(new THREE.Skeleton(bones));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 1.15);
  g.castShadow = true;
  g.userData.mats = [mat];
  // (was: how it was last drawn; the rest moves on from one frame to the next)
  g.userData.beast = {
    was: [],
    trot: 0,
    run: 0,
    low: 0,
    fall: 0,
    side: 1,
    glow: null,
    horned: !!look.antlers,
  };
  // Embers glow in its coat for as long as it lives.
  if (look.ember) g.userData.beast.glow = new THREE.Color(look.ember).multiplyScalar(0.012);
  return g;
}

// ---------- how it moves ----------
const MOVE = {
  stride: 6.8, // how far a trot goes on, in radians, for each 3D unit walked, so that no paw slides
  swiftest: 20, // and at most in a second
  swing: 0.52, // how far the legs swing
  bite: 0.34, // seconds
  drop: 0.42, // to fall over
};
const toward = (/** @type {number} */ v, /** @type {number} */ to, /** @type {number} */ step) =>
  v + Math.max(-step, Math.min(step, to - v));

/**
 * Moves a beast's limbs to match monster o: a trot, a bite, a flinch, a fall on its side. moved: how
 * far it went, in 3D units; gdt, dt: seconds of the battle and of the clock. Its place and the way
 * it faces are already set (d3Pose in js/delve3dfig.js). When nothing about it has changed since it
 * was last worked out, nothing is worked out again. Gives whether it is down and lies still.
 */
export function d3BeastMove(o, f, moved, dt, gdt) {
  /** @type {import('three').SkinnedMesh} */
  const g = f.wolf,
    b = g.userData.beast,
    runs = moved > 0.00125 && !o.dead;
  // (a larger one takes longer strides)
  b.trot += runs ? Math.min((moved * MOVE.stride) / f.g.scale.x, gdt * MOVE.swiftest) : 0;
  b.run = toward(b.run, runs ? 1 : 0, gdt * 7);
  b.low = toward(b.low, o.aggro && !o.dead ? 1 : 0, gdt * 4);
  if (o.dead && !b.fall && o.kbAt != null)
    // It goes over the way the blow threw it.
    b.side = Math.cos((o.kbA || 0) + g.rotation.y) > 0 ? -1 : 1;
  b.fall = o.dead ? Math.min(1, b.fall + dt / MOVE.drop) : 0;
  // (over the flash of a hit, set in d3Pose)
  if (b.glow && !o.dead) f.mats[0].emissive.add(b.glow);
  const q = o.lgAt == null || o.dead ? 1 : (R.t - o.lgAt) / MOVE.bite,
    bite = q >= 0 && q < 1 ? q : 1,
    hurt = hitFlash(o),
    at = f.g.position,
    now = [at.x, at.z, g.rotation.y, b.run && b.trot, b.run, b.low, b.fall, bite, hurt],
    still = f.g.userData.still;
  if (b.was.length && now.every((v, i) => Math.abs(v - b.was[i]) < 1e-4)) {
    if (!still) {
      // It stands: worked out this once more, and then not until it moves.
      f.g.updateMatrixWorld(true);
      g.skeleton.update();
      g.skeleton.update = () => {};
      f.g.userData.still = true;
    }
    return b.fall === 1;
  }
  b.was = now;
  if (still) {
    delete (/** @type {any} */ (g.skeleton).update);
    f.g.userData.still = false;
  }
  pose(g, b, bite, hurt);
  return false;
}

/**
 * Sets every bone. bite: 0 as it strikes to 1 when that is over. hurt: how hard it was just hit.
 * @param {import('three').SkinnedMesh} g @param {any} b
 */
function pose(g, b, bite, hurt) {
  const { bones } = g.skeleton,
    up = 1 - b.fall, // (whatever it was doing ends as it falls)
    run = b.run * up,
    step = Math.sin(b.trot),
    // The jaws open and the head goes back, then both snap shut and forward.
    open = bite < 0.18 ? bite / 0.18 : clamp(1 - (bite - 0.18) / 0.17),
    snap = bite < 0.18 ? 0 : clamp((bite - 0.18) / 0.17) * (1 - bite) * 1.4,
    leap = Math.sin(bite * Math.PI),
    down =
      b.fall < 0.72
        ? (b.fall / 0.72) ** 2
        : 1 - 0.07 * Math.sin(((b.fall - 0.72) / 0.28) * Math.PI),
    turn = (/** @type {number} */ i, x, y = 0, z = 0) => bones[i].rotation.set(x, y, z),
    [, y0] = g.geometry.userData.joints[BODY];
  // Off its feet: over onto its side, the middle of it where it stood.
  const tip = (b.side * down * Math.PI) / 2,
    over = Math.sin(tip);
  g.rotation.z = tip;
  g.position.set(
    over * 0.22 * Math.cos(g.rotation.y),
    Math.abs(over) * g.geometry.userData.wide,
    -over * 0.22 * Math.sin(g.rotation.y),
  );
  // Two beats to a stride, a pair of legs each.
  bones[BODY].position.y =
    y0 + run * 0.035 * Math.abs(Math.cos(b.trot)) - 0.03 * b.low * up - 0.05 * hurt + 0.06 * leap;
  turn(BODY, run * 0.035 * Math.sin(b.trot * 2) - 0.16 * leap + 0.3 * snap, 0.05 * step * run, 0);
  turn(
    NECK,
    0.24 * b.low * up - 0.4 * open + 0.4 * snap - 0.25 * hurt - 0.05 * run * Math.sin(b.trot * 2),
    -0.16 * b.side * b.fall + 0.25 * hurt,
  );
  turn(
    HEAD,
    -0.12 * b.low * up - 0.15 * open + 0.1 * snap,
    -0.05 * b.side * b.fall,
    // (antlers lie on the ground, not in it)
    0.2 * hurt - (b.horned ? 0.7 : 0) * b.side * b.fall,
  );
  turn(JAW, 0.75 * open + 0.25 * b.fall + 0.08 * run);
  turn(
    TAIL,
    -0.45 * run + 0.3 * b.low * up - 0.3 * leap,
    0.12 * step * run + 0.2 * b.side * b.fall,
  );
  LEGS.forEach((l, i) => {
    // Diagonal pairs: the left fore leg goes with the right hind leg.
    const phase = b.trot + (l.side < 0 === l.hind ? Math.PI : 0),
      back = l.hind ? 1 : -1,
      // (as it lies, the legs above hang down to the ground, and those below lie on it)
      hang = l.side * b.side > 0 ? 0.3 : 0.06;
    turn(
      LEG + i,
      run * MOVE.swing * Math.sin(phase) +
        leap * (l.hind ? 0.35 : -0.55) +
        b.fall * back * (l.side > 0 ? 0.3 : 0.1),
      0,
      -b.side * hang * b.fall,
    );
    turn(
      SHIN + i,
      run * 0.75 * Math.max(0, -Math.cos(phase)) +
        leap * 0.3 +
        b.fall * (l.side > 0 ? 0.45 : 0.15) +
        0.15 * hurt,
    );
  });
}
