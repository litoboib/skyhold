// Small things the game adds to Stonebridge on top of the grey box's layout: the grass banks along
// the north terrace's two sides, the hanging signs on their posts and the washing lines between
// houses. Where they are, and what of them blocks walking (js/stonebridgeblock.js); no pictures here
// (js/square3dtrim.js draws them). The grass and stones: js/stonebridgeclutter.js.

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
 * The hanging signs: on a post by the door of a house of business: [x, z, what is painted on it]. A
 * name that starts with sign- is a model of the owner's, with an iron arm of its own (signSpots).
 * @type {[number, number, string][]}
 */
export const SIGNPOSTS = [
  [-22.5, -15, 'sign-tavern'],
  [-36.09, 1.67, 'sign-smith'],
  [18, 3.5, 'sign-apothecary'],
  [2.31, -20.63, 'sign-bakery'], // the shop by the Keep road
  [25.24, 33.56, 'coin'], // the Bank
  [16.85, 53.32, 'bed'], // The Inn
  [-49.22, 1.2, 'moon'], // the Budget Inn
  [-33.04, 10.49, 'star'], // the Enchanter
];
/** How high the post of a modelled sign stands, and the sign on it: its foot is over a grown head. */
export const SIGN = { post: 3.45, size: 1.25, up: 2.1 };
/** Where the owner's sign models hang: [name, x, z, how high], the arm out to the right of the post. */
export const signSpots = () =>
  SIGNPOSTS.filter(p => p[2].startsWith('sign-')).map(
    ([x, z, name]) =>
      /** @type {[string, number, number, number]} */ ([
        name,
        x + 0.06 + 0.48 * SIGN.size,
        z,
        SIGN.up,
      ]),
  );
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
  [-20.75, 30.25, 0.785, 5, 3],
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
/** The large gardens have a white picket fence (the owner's model), the others rails. */
export const picketed = (/** @type {number[]} */ garden) => garden[3] === 5;
/** The picket fences, a gap for the gate in one long side: [x, z, turn, how long]. */
export const picketSpots = () =>
  GARDENS.filter(picketed).flatMap(([x, z, turn, w, d]) =>
    [
      [-w / 4, -d / 2, 0, w / 2],
      [w / 4, -d / 2, 0, w / 2],
      [-w / 4 - 0.35, d / 2, 0, w / 2 - 0.7],
      [w / 4 + 0.35, d / 2, 0, w / 2 - 0.7],
      [-w / 2, 0, Math.PI / 2, d],
      [w / 2, 0, Math.PI / 2, d],
    ].map(([u, v, more, long]) => [
      x + u * Math.cos(turn) + v * Math.sin(turn),
      z - u * Math.sin(turn) + v * Math.cos(turn),
      turn + more,
      long,
    ]),
  );

/** The rose gates in those gaps, facing out: [x, z, turn]. */
export const gateSpots = () =>
  GARDENS.filter(picketed).map(([x, z, turn, , d]) => [
    x + (d / 2) * Math.sin(turn),
    z + (d / 2) * Math.cos(turn),
    turn,
  ]);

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
