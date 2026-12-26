// Small things the game adds to Stonebridge on top of the grey box's layout: the grass banks along
// the north terrace's two sides, the hanging signs on their posts, the washing lines between
// houses and the dry grass at the foot of walls. Where they are, and what of them blocks walking
// (js/stonebridgeblock.js; the grass never does); no pictures here (js/square3dtrim.js and, for the
// grass, js/square3dclutter.js draw them).

import { SB, TERRACE, at } from './stonebridge.js';

/**
 * The grass banks (the owner, 25 December 2026: "the levels look unnatural"). Each lies on the low
 * side of one of the terrace's straight side walls: deg is the wall's bearing, side the way the
 * low ground lies (-1: to smaller bearings), and each stretch lists [how far out from the square,
 * how wide the bank is there]. Narrow by the houses, so every way between them stays open; the
 * gap in the middle is the sloping ring road.
 */
export const BANKS = [
  {
    deg: TERRACE.from,
    side: -1,
    runs: [
      [21.4, 0.1, 23, 1.5, 27, 1.7, 28.6, 0.35, 32.4, 0.35, 34, 1.8, 37, 2.1, 39.6, 1.9],
      [44.4, 1.9, 47, 2.1, 51, 1.5, 54, 2, 57.6, 1.7],
    ],
  },
  {
    deg: TERRACE.to,
    side: 1,
    runs: [
      [21.4, 0.1, 23, 1.3, 26, 1.7, 28, 1.5, 29.3, 0.35, 32.4, 0.35, 33.6, 1.7, 35, 1.5],
      [44.4, 1.9, 45.2, 1.5, 48, 1.4, 50, 2, 54, 1.7, 57.6, 1.9],
    ],
  },
];
// A bank wider than this is too steep to walk on; a narrower one is only grass at the wall's foot.
const STEEP = 0.6;
/** How wide a stretch of bank is at r from the square's middle (0: none there). */
export function bankWide(/** @type {number[]} */ run, /** @type {number} */ r) {
  for (let i = 0; i + 3 < run.length; i += 2) {
    const [r0, w0, r1, w1] = run.slice(i, i + 4);
    if (r >= r0 && r <= r1) return w0 + ((w1 - w0) * (r - r0)) / (r1 - r0);
  }
  return 0;
}
/**
 * A point r out along a bank's wall and `off` down the bank from it, as [x, z].
 * @param {{ deg: number, side: number }} b @param {number} r @param {number} off
 * @returns {[number, number]}
 */
export function bankAt(b, r, off) {
  const [x, z] = at(b.deg, r),
    [nx, nz] = at(b.deg + 90 * b.side, 1);
  return [x + nx * off, z + nz * off];
}

/** How high a bank lies at a part of its width (0 at the wall, 1 at its foot), being w wide. */
export function bankHigh(/** @type {number} */ part, /** @type {number} */ w) {
  // Steep at the wall, running out at its foot; where it is narrow it is low too.
  const fall = 1 - part * part * (3 - 2 * part);
  return (TERRACE.height - 0.12) * Math.min(1, w / 1.5) ** 1.3 * (0.35 * (1 - part) + 0.65 * fall);
}

/**
 * The hanging signs: on a post by the door of each house of business that has none on its own
 * front: [x, z, what is painted on it].
 * @type {[number, number, 'mug' | 'coin' | 'bed' | 'moon' | 'star'][]}
 */
export const SIGNPOSTS = [
  [-22.5, -15, 'mug'], // the Tavern
  [25.24, 33.56, 'coin'], // the Bank
  [16.85, 53.32, 'bed'], // The Inn
  [-49.22, 1.2, 'moon'], // the Budget Inn
  [-33.04, 10.49, 'star'], // the Enchanter
];
/**
 * The washing lines, over the side lanes: from one house's wall to the other's, [x, z, x, z].
 * High enough to walk under.
 */
export const WASHING = [
  [-28.61, 21.85, -24.82, 18.56],
  [-40.36, 18.61, -36.2, 18.48],
  [-34.71, -9.84, -31.37, -6.95],
  [-9.13, 30.33, -12.75, 33.81],
  [9.84, 31.09, 12.42, 33.84],
  [7.67, 39.42, 5.86, 43.83],
  [35.8, 25.73, 31.22, 25.18],
  [23.86, 15.29, 20.53, 15.23],
  [30.45, -11.8, 32.79, -14.41],
];

/**
 * The kitchen gardens in the spare corners behind the houses, clear of every lot, door and way:
 * [x, z, turn, width, depth].
 * @type {[number, number, number, number, number][]}
 */
export const GARDENS = [
  [-36, -39, 0.785, 5, 3],
  [-24, -25, 0.785, 5, 3],
  [-21, 30.5, 0.785, 5, 3],
  [24.5, 41, 1.833, 5, 3],
  [28, 13.5, 2.618, 5, 3],
  [-33, 35.5, 0.262, 4, 2.6],
  [14.5, -31, 0, 4, 2.6],
  [21, -15, 1.571, 4, 2.6],
  [21.5, 8, 2.356, 4, 2.6],
  [28, -17, 0.524, 4, 2.6],
  [34, 5.5, 1.571, 4, 2.6],
  [42.5, 30, 2.094, 4, 2.6],
  [45.5, -19, 1.571, 4, 2.6],
  [-30.5, 44, 2.618, 3.2, 2.2],
  [14.5, 27.5, 2.094, 3.2, 2.2],
  [27, -37.5, 1.309, 3.2, 2.2],
  [45.5, -26, 0.524, 3.2, 2.2],
];

/**
 * Dry grass at the foot of the walls, on one street as a sample (the owner, 26 December 2026: "dress
 * one street and show me"): the South Gate street, from the houses north of the ring road down to the
 * Inn's lane. foot: stretches of wall, each [x, z, x, z] with the open ground on its right hand seen
 * from above; round: small things it grows round, each [x, z, how far out, how many].
 */
export const WEEDS = {
  seed: 5209,
  /** @type {[number, number, number, number][]} */
  foot: [
    [-8.6, 31.35, -7.1, 31.17], // beside its door
    [-4.7, 30.87, -2.85, 30.64],
    [-2.77, 30.6, -3.05, 28.3],
    [4.35, 29.1, 4.75, 31.45],
    [-2.97, 38.7, -2.58, 37.1],
    [-4.95, 38.32, -3.1, 38.74],
    [-9.8, 38.48, -5.75, 39.41],
    [2.4, 37, 2.8, 39.6],
    [2.9, 39.67, 9.4, 38.67],
    [-3.6, 47.15, -3.37, 45.7],
    [-7.2, 47.18, -5.75, 47.38],
    [-5.15, 47.03, -3.7, 47.24],
    [3.87, 44.85, 4.05, 46.25],
    [-2.85, 55.4, -2.2, 53.15],
    [3.65, 52.15, 3.9, 53.5],
  ],
  /** @type {[number, number, number, number][]} */
  round: [
    [3.55, 44.3, 0.2, 3], // the lantern post
    [-6.55, 47.84, 0.2, 2], // the broken fence's first post
    [2.05, 35.2, 0.36, 3], // street lamps
    [-2.05, 32.2, 0.36, 3],
    [-2.05, 47.6, 0.36, 3],
    [2.05, 53, 0.36, 3],
  ],
};
/**
 * Every clump of that grass: [x, z, size, turn, a number of its own from 0 to 1], in an order in
 * which the first half alone is spread as evenly as the whole (fewer are drawn on the Low picture).
 * @returns {[number, number, number, number, number][]}
 */
export function weedSpots() {
  let seed = WEEDS.seed;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    out = /** @type {[number, number, number, number, number][]} */ ([]),
    grow = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ size) =>
      out.push([x, z, size, rand() * 2 * Math.PI, rand()]);
  for (const [x0, z0, x1, z1] of WEEDS.foot) {
    const len = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / len,
      uz = (z1 - z0) / len,
      from = rand() * 7;
    // In patches: thick here, bare there.
    for (let s = 0.08; s < len; s += 0.13 + rand() * 0.16) {
      const thick = 0.5 + 0.5 * Math.sin(s * 2.1 + from);
      if (rand() > 0.3 + 0.7 * thick) continue;
      const off = 0.05 + 0.3 * rand() ** 2;
      grow(x0 + ux * s - uz * off, z0 + uz * s + ux * off, 0.5 + 0.35 * thick + 0.3 * rand());
    }
  }
  for (const [x, z, r, n] of WEEDS.round)
    for (let i = 0; i < n; i++) {
      const a = ((i + rand() * 0.7) / n) * 2 * Math.PI;
      grow(x + Math.sin(a) * r, z + Math.cos(a) * r, 0.5 + 0.3 * rand());
    }
  // Every other one first.
  return [...out.filter((_, i) => i % 2 === 0), ...out.filter((_, i) => i % 2)];
}

// The share of homes with a fire lit in each part of the day.
const LIT = /** @type {Record<string, number>} */ ({ dawn: 0.8, day: 0.7, dusk: 0.9, night: 0.5 });
/**
 * Whether a building's chimney smokes: the inns and the Tavern always, the Blacksmith once a
 * smithy or forge works there, homes by the hour (own: a home's own number, 0 to 1).
 * @param {string} name @param {number} own @param {string} phase
 * @param {({ k: string, hp?: number } | null)[]} plots
 */
export function fireLit(name, own, phase, plots) {
  if (/^house/.test(name)) return own < LIT[phase];
  if (name !== 'blacksmith') return true;
  return plots.some(p => p && (p.hp ?? 0) > 0 && (p.k === 'smithy' || p.k === 'forge'));
}

/**
 * Marks what of these cannot be walked through on a grid of squares (`cell` wide, `size` a side,
 * from the town wall's corner), a body's room included.
 * @param {Uint8Array} grid @param {number} size @param {number} cell
 */
export function stampTrim(grid, size, cell) {
  const spot = (/** @type {number} */ v) => Math.floor((v + SB.wall) / cell),
    mark = (/** @type {number} */ x, /** @type {number} */ z) => {
      grid[spot(z) * size + spot(x)] = 1;
    };
  for (const b of BANKS)
    for (const run of b.runs)
      for (let r = run[0]; r <= run[run.length - 2]; r += cell / 2) {
        const w = bankWide(run, r);
        if (w < STEEP) continue;
        for (let o = 0; o <= w + 0.2; o += cell / 2) mark(...bankAt(b, r, o));
      }
  for (const [x, z, turn, w, d] of GARDENS) {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    for (let u = -w / 2 - 0.2; u <= w / 2 + 0.2; u += cell / 2)
      for (let v = -d / 2 - 0.2; v <= d / 2 + 0.2; v += cell / 2)
        mark(x + u * c + v * s, z - u * s + v * c);
  }
  for (const [x, z] of SIGNPOSTS)
    for (const a of [-0.2, 0, 0.2]) for (const b of [-0.2, 0, 0.2]) mark(x + a, z + b);
  return grid;
}
