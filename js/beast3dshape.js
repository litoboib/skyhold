// Dungeons in 3D, the four-legged beasts: their bones and their shape, made from numbers (the art
// packs have no animals): one skin over the whole spine from the tail to the nose, four legs, a ruff,
// ears and eyes (the tools it is made with: js/beast3dclay.js). js/beast3d.js makes each beast from it
// and moves it.
import { d3Dot, d3Shades } from './delve3dpaint.js';
import { clamp } from './drawkit.js';
import { clay, eye, facet, fired, ring, skin, tuft } from './beast3dclay.js';

/** @typedef {[number, number, number]} Spot3 */
/** @typedef {import('./beast3dclay.js').Clay} Clay */
/** @typedef {import('./beast3dclay.js').Ring} Ring */

// ---------- bones ----------
// Few enough that the picture they are sent in stays the smallest there is (16 at most).
export const BODY = 0,
  NECK = 1,
  HEAD = 2,
  JAW = 3,
  TAIL = 4,
  LEG = 5, // the four upper legs, then the four lower ones
  SHIN = 9;
// Fore left, fore right, hind left, hind right: which way each stands out, and whether it is a hind one.
export const LEGS = [
  { side: -1, hind: false },
  { side: 1, hind: false },
  { side: -1, hind: true },
  { side: 1, hind: true },
];
/** Where each bone turns, and the bone it hangs on. @type {{ at: Spot3, on?: number }[]} */
export const BONES = [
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

// This kind's own spine: how heavy, how long in the tail and the snout, how thick in the ruff.
/** @param {BeastLook} look @returns {Ring[]} */
function spineOf({ bulk = 1, ruff = 1, snout = 1, brush = 1, tail = 1, stripes = 0 }) {
  return SPINE.map((r, i) => {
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
}
// Longer or shorter legs; a back that slopes down to the hips; a neck held high.
/** @param {BeastLook} look @returns {(p: Spot3) => Spot3} */
const bent =
  ({ slope = 0, legs = 0, neck = 0 }) =>
  ([x, y, z]) => {
    y += Math.min(y, 0.44) * legs;
    y *= 1 - slope * clamp((0.3 - z) / 0.6);
    const up = clamp((z - 0.3) / 0.28);
    y += neck * up * up * (3 - 2 * up);
    return /** @type {Spot3} */ ([x, y, z]);
  };
/** This kind's colours: its fur by shade, from the back to the belly.
 * @param {BeastLook} look @param {import('three').Color} coat */
function furOf(look, coat) {
  const tone = (/** @type {string | undefined} */ c, k) =>
      c ? new THREE.Color(c) : coat.clone().multiplyScalar(k),
    pale = look.belly
      ? new THREE.Color(look.belly)
      : coat.clone().lerp(new THREE.Color(0xf4ead8), 0.55);
  return d3Shades([tone(look.back, 0.1), coat, pale]);
}
const solid = (/** @type {any} */ c) => d3Dot(new THREE.Color(c));
/** @typedef {(shade: number) => [number, number]} Fur */

/** @param {Clay} s @param {BeastLook} look @param {Fur} fur */
function fourLegs(s, look, fur) {
  const { bulk = 1 } = look;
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
    skin(
      s,
      rings,
      5,
      fur,
      ([a, b, k]) => [a ? SHIN + i : LEG + i, b ? SHIN + i : 0, k],
      () => l.side * 0.105,
    );
  });
}

// ---- the head ----
/** @param {Clay} s @param {BeastLook} look @param {Fur} fur */
function earsAndEyes(s, look, fur) {
  const { ears = 1 } = look;
  for (const side of [-1, 1]) {
    // Pointed ears, dark behind and pale within.
    const e = ears,
      foot = /** @type {Spot3} */ ([side * 0.072, 0.68, 0.55]),
      tip = /** @type {Spot3} */ ([side * (0.072 + 0.03 * e), 0.69 + 0.14 * e, 0.545]),
      l = /** @type {Spot3} */ ([foot[0] - 0.036 * e, 0.68, 0.565]),
      r = /** @type {Spot3} */ ([foot[0] + 0.036 * e, 0.675, 0.565]),
      behind = /** @type {Spot3} */ ([foot[0], 0.665, 0.5]),
      inside = /** @type {Spot3} */ ([foot[0], 0.7, 0.545]);
    facet(s, [l, r, tip], [fur(0.9)], [HEAD], inside);
    facet(s, [l, behind, tip], [fur(0.05)], [HEAD], inside);
    facet(s, [behind, r, tip], [fur(0.05)], [HEAD], inside);
    // Eyes that catch the light.
    eye(
      s,
      [
        [side * 0.034, 0.669, 0.676],
        [side * 0.086, 0.67, 0.636],
        [side * 0.07, 0.644, 0.69],
      ],
      solid(look.eyes || '#ffc83d'),
      [HEAD],
    );
  }
}
/** The nose and the lower jaw. @param {Clay} s @param {BeastLook} look @param {Fur} fur @param {[number, number]} dark */
function noseAndJaw(s, { snout = 1 }, fur, dark) {
  const face = 0.65 + 0.185 * snout;
  tuft(
    s,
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
  facet(s, [jaw[0], jaw[1], jaw[2]], [solid(0x9c2222)], [JAW], mid);
  facet(s, [jaw[0], jaw[3], jaw[2]], [fur(1)], [JAW], mid);
  facet(s, [jaw[3], jaw[1], jaw[2]], [fur(1)], [JAW], mid);
}

// ---- fur, thorns and horns ----
// The ruff: two rows of tufts round the neck, swept back over the shoulders.
/** @param {Clay} s @param {BeastLook} look @param {Fur} fur */
function neckRuff(s, { bulk = 1, ruff = 1 }, fur) {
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
        tuft(
          s,
          [sin * from, y + cos * from, z],
          [sin * to, y + cos * to, z - long * (0.4 + 0.6 * ruff)],
          [cos * 0.058, -sin * 0.058, 0],
          [sin * 0.026, cos * 0.026, 0],
          [fur(shade), fur(shade + 0.2)],
          [by],
        );
      }
}
// Hair standing up along the back.
/** @param {Clay} s @param {BeastLook} look @param {Fur} fur */
function backCrest(s, look, fur) {
  const { crest = 0 } = look;
  for (let i = 0; crest && i < 6; i++) {
    const z = 0.27 - i * 0.12;
    tuft(
      s,
      [0, 0.63, z],
      [0, 0.69 + 0.07 * crest, z - 0.13],
      [0.03, 0, 0],
      [0, 0.05, 0.02],
      [fur(0), look.ember ? solid(look.ember) : fur(0)],
      [BODY],
      true,
    );
  }
}
// Thorns over the back and shoulders.
/** @param {Clay} s @param {BeastLook} look */
function backThorns(s, look) {
  for (let i = 0; look.thorns && i < 14; i++) {
    const a = [-1.05, -0.35, 0.35, 1.05][i % 4] + (i % 3) * 0.12,
      z = 0.28 - i * 0.05,
      [sin, cos] = [Math.sin(a), Math.cos(a)];
    tuft(
      s,
      [sin * 0.11, 0.53 + cos * 0.11, z],
      [sin * 0.25, 0.55 + cos * 0.24, z - 0.05],
      [cos * 0.02, -sin * 0.02, 0],
      [0, 0, 0.03],
      [solid(look.thorns), solid('#e9d9a6')],
      [BODY],
      true,
    );
  }
}
// Antlers: a beam that sweeps out, up and forward, and its points.
/** @param {Clay} s @param {BeastLook} look */
function antlers(s, look) {
  for (const side of look.antlers ? [-1, 1] : []) {
    const horn = solid(look.antlers),
      out = [0.03, 0.14, 0.22, 0.2];
    skin(
      s,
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
      tuft(
        s,
        [side * x, y, z],
        [side * (x + dx), y + dy, z + dz],
        [0.02, 0, 0],
        [0, -0.012, 0.026],
        [horn, horn],
        [HEAD],
        true,
      );
  }
}

/**
 * The shape of one kind of beast.
 * @param {BeastLook} look @param {import('three').Color} coat
 */
export function beastGeo(look, coat) {
  // (The palette fills in the order colours are first asked for: the fur, then the dark of the nose.)
  const fur = furOf(look, coat),
    dark = solid(0x17141a),
    bend = bent(look),
    s = clay(bend);
  skin(s, spineOf(look), 8, fur);
  fourLegs(s, look, fur);
  earsAndEyes(s, look, fur);
  noseAndJaw(s, look, fur, dark);
  neckRuff(s, look, fur);
  backCrest(s, look, fur);
  backThorns(s, look);
  antlers(s, look);

  const geo = fired(s),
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
