// Stonebridge, the walled town (docs/proposals/TOWN_IN_GAME.md, steps 2 and 3): its layout as
// plain data. No drawing here: the grey box (tools/greybox/) draws from these numbers, and the game
// does too, so the two never drift apart. Beside it: js/stonebridgeground.js (heights, stairs, how
// much is drawn), js/stonebridgespots.js (where the places stand), js/stonebridgeblock.js (what
// blocks walking), js/stonebridgewalk.js (walking) and js/stonebridgeroute.js (finding a way).
//
// Units are the game's 3D units (a champion is 1.3 tall). North is -z. A bearing is in degrees
// clockwise from north, as on the town map; a place is often given as a bearing and a distance
// from the middle of the Great Square.

export const SB = {
  square: 20, // the Great Square's radius
  street: 3.2, // street width
  ring: 42, // the ring road around the inner town
  wall: 88, // the town wall
  storey: 1.7, // a storey is a good head taller than a champion (1.3), as in the reference
  // The streets out of the square, by bearing, as on the map.
  streets: [
    { deg: 0, to: 'Town Keep' },
    { deg: 42, to: 'Church' },
    { deg: 88, to: 'River Gate' },
    { deg: 140, to: 'Bank and Treasury' },
    { deg: 180, to: 'South Gate' },
    { deg: 228, to: 'Mill Lane' },
    { deg: 272, to: 'West Gate' },
  ],
  // The highest step a champion takes in one stride: a stair's step is lower, a level's edge
  // much higher, so the edges are walls and the stairs the only way up or down.
  stride: 0.35,
};

/**
 * Where a bearing and a distance from the square's middle are: [x, z].
 * @param {number} deg @param {number} r @returns {[number, number]}
 */
export const at = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, -Math.cos(a) * r];
};
/** The bearing of a point from the square's middle. */
export const bearing = (/** @type {number} */ x, /** @type {number} */ z) =>
  ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
/** How far apart two bearings are (0 to 180). */
export const angle = (/** @type {number} */ a, /** @type {number} */ b) =>
  Math.abs(((a - b + 540) % 360) - 180);
// Turns a building at a bearing so its front (+z) faces away from the square; inward faces it.
export const facing = (/** @type {number} */ deg) => Math.PI - (deg * Math.PI) / 180;
export const inward = (/** @type {number} */ deg) => facing(deg) + Math.PI;

// The Mage College's walled close (north-west), which stands on a rise of its own (RISE).
export const COLLEGE = { deg: 312, r: SB.ring + 24 };

// The north terrace: the Town Hall, the road to the Keep and the Church stand TERRACE.height
// above the square, from the square's edge out past the wall, between bearings from and to.
export const TERRACE = {
  from: 326,
  to: 62,
  edge: SB.square + 0.6,
  out: SB.wall + 2,
  height: 2.4,
  rise: 0.2, // each step
  run: 0.4,
};
// The College's rise: its close (half each way from its middle, turned as the close is) stands
// height up on a rocky plinth, its gate stair steeper than the terrace's.
const [rx, rz] = at(COLLEGE.deg, COLLEGE.r);
export const RISE = {
  half: 17.5,
  height: 3.6,
  rise: 0.24,
  run: 0.3,
  x: rx,
  z: rz,
  turn: inward(COLLEGE.deg),
};
// The River Quay: past the outer houses the east side drops to a lower quarter round the River
// Gate, with a canal along the inside of the wall (canal: from, to the centre), a paved quay
// (from quay) beside it, and the River Gate street crossing it on a low bridge.
export const QUAY = {
  from: 66,
  to: 110,
  edge: SB.ring + 24,
  out: 150,
  height: -1.6,
  quay: SB.ring + 32,
  canal: [SB.ring + 39, SB.wall - 1.2],
};

/**
 * @typedef {{ height: number, rect?: boolean, sides?: boolean, half?: number, x?: number,
 *   z?: number, turn?: number, from?: number, to?: number, edge?: number, out?: number,
 *   drawn?: boolean }} Level
 */
// Every raised or lowered part of town. arc: between bearings from and to, edge to out from the
// centre; rect: a square half each way; drawn: the game draws it (js/square3dbuild.js), else only the
// grey box does, and in the game the ground is flat there. The first that holds a point gives its
// height.
/** @type {Level[]} */
export const LEVELS = [
  { ...RISE, rect: true },
  { ...TERRACE, sides: true, drawn: true },
  { ...QUAY, sides: true },
];
// Two sides of the inn yard and a shorter row on the bank approach. Each
// [x, z, turn, scale] is the same doorstep for walking, lighting and the map.
export const ROWS = [
  [4.78, 45.38, 0.13, 3.73],
  [6.49, 45.17, 0.13, 3.52],
  [4.64, 52.73, 3.32, 3.74],
  [6.36, 52.42, 3.32, 3.58],
  [17.9, 42.55, -1.95, 3.75],
  [21.8, 46.35, 2.77, 3.7],
];
export const CARTS = [
  [2.45, 12.6, -2.806],
  [5.62, -2.6, -0.27],
  [17.7, 7.4, -0.4],
  [-16, 3, 1.926],
  [-10, 15, 2.724],
  [7.6, -14, -0.349],
];
// Back streets between the workshops, market yards and inn. Both maps use
// these centre lines. Keep each bend clear when changing the building plots.
/** @type { { width: number, points: [number,number][] }[] } */
export const LANES = [
  // South Gate to the Inn and its side yard.
  {
    width: 2.05,
    points: [
      [0, 49.3],
      [3.1, 49.1],
      [6.3, 48.65],
      [7.6, 49.75],
      [10.61, 54.67],
      [10.07, 55.02],
      [13, 54.45],
      [15.35, 53.54],
    ],
  },
  {
    width: 1.65,
    points: [
      [11, 40.55],
      [10.7, 43],
      [11.6, 45.3],
      [14.6, 44.55],
      [15.12, 41.91],
      [14.9, 39.3],
    ],
  },
  {
    width: 1.8,
    points: [
      [15.05, 43.72],
      [17.85, 45.52],
      [20.45, 44.3],
      [21.52, 42.1],
      [21.04, 39.67],
      [19.8, 37.1],
    ],
  },
  // A narrow cut between the back of the lots and the houses, opening onto Mill Lane.
  {
    width: 1.65,
    points: [
      [0, 27.1],
      [-5.96, 26.24],
      [-11.2, 24.6],
      [-17.5, 25.9],
      [-21, 23],
      [-24, 21.6],
    ],
  },
  {
    width: 1.72,
    points: [
      [0, 33.2],
      [4.45, 33.28],
      [9.8, 32.78],
      [14.23, 31.44],
      [17.6, 29.3],
      [19.25, 26.6],
      [20.6, 24.6],
      [19.52, 23.19],
    ],
  },
  // The forge yard and the backs of the tavern and smithy.
  {
    width: 2.1,
    points: [
      [-33.6, -1.15],
      [-33.4, -4],
      [-33.15, -7.6],
      [-32.65, -12],
      [-31.1, -15.2],
      [-28.69, -15.97],
    ],
  },
  {
    width: 1.85,
    points: [
      [-33.05, -0.95],
      [-32.05, 3.12],
      [-32, 7.86],
      [-32.27, 11.31],
      [-30.94, 13.52],
      [-30.93, 17.25],
      [-28.1, 19.5],
      [-25.1, 22.6],
    ],
  },
  {
    width: 1.82,
    points: [
      [-45, -1.55],
      [-44.9, 4.4],
      [-45.25, 9.2],
      [-46.25, 11.66],
      [-49.6, 11.9],
      [-49.61, 10.33],
    ],
  },
  // River Gate to the bank, behind the apothecary.
  {
    width: 2.18,
    points: [
      [26, -0.91],
      [25.95, 3.2],
      [27.13, 5.29],
      [24.68, 10.34],
      [22.52, 14.75],
      [20.6, 18.27],
      [21.3, 22],
      [20, 23.83],
    ],
  },
];
/** A lane's centre line with its bends rounded off, as short straight pieces. */
export function laneLine(/** @type {[number, number][]} */ points) {
  /** @type {[number, number][]} */
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [x, z] = points[i],
      // (the bend starts and ends a third of the way along the straights beside it)
      near = (/** @type {[number, number]} */ p) => [x + (p[0] - x) / 3, z + (p[1] - z) / 3],
      a = near(points[i - 1]),
      b = near(points[i + 1]);
    for (let t = 0; t <= 1; t += 0.25) {
      const u = 1 - t;
      out.push([
        u * u * a[0] + 2 * u * t * x + t * t * b[0],
        u * u * a[1] + 2 * u * t * z + t * t * b[1],
      ]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
