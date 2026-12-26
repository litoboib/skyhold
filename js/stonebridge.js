// Stonebridge, the walled town (docs/proposals/TOWN_IN_GAME.md, steps 2 and 3): its layout as
// plain data. No drawing here: the grey box (tools/greybox/) draws from these numbers, and the game
// does too, so the two never drift apart. Beside it: js/stonebridgelanes.js (courtyards, lanes and the
// ring road), js/stonebridgeground.js (heights, stairs, how much is drawn), js/stonebridgespots.js
// (where the places stand), js/stonebridgeblock.js (what blocks walking), js/stonebridgewalk.js
// (walking) and js/stonebridgeroute.js (finding a way).
//
// Units are the game's 3D units (about a metre each; people here stand 1.8 tall, GROWN). North is -z. A bearing is in degrees
// clockwise from north, as on the town map; a place is often given as a bearing and a distance
// from the middle of the Great Square.

/**
 * Stonebridge is built in metres (its benches, doors and houses), so there people stand their true
 * height, about 1.8: this much taller than in battles and rooms. Everyone in its streets goes
 * through townTall (js/town3dfig.js), and what follows their height (names, shade at the feet) is multiplied by GROWN.
 */
export const GROWN = 1.8 / 1.3;

export const SB = {
  square: 20, // the Great Square's radius
  street: 3.2, // street width
  ring: 42, // the ring road around the inner town
  wall: 88, // the town wall
  storey: 1.7, // a storey, as in the reference (made when people stood 1.3 tall)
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

// Each of the roads ends at a shut gate. Keep the watchtowers in the same places
// on the map and in the street, including the long north-west stretch.
export function curtain() {
  const halfGate = 4,
    sections = [];
  SB.streets.forEach(({ deg }, i, roads) => {
    const landmark = deg === 42 ? 'belfry' : deg === 88 ? 'hoist' : deg === 228 ? 'mill' : '';
    sections.push({ deg, span: 2 * halfGate, gate: true, watch: false, index: i, landmark });
    const gap = (roads[i + 1]?.deg ?? 360) - deg - 2 * halfGate;
    const n = Math.ceil(gap / 7);
    for (let j = 0; j < n; j++)
      sections.push({
        deg: deg + halfGate + (gap * (j + 0.5)) / n,
        span: gap / n,
        gate: false,
        watch: j === Math.floor(n / 2) || (n > 9 && j === 2),
        index: i,
        landmark: '',
      });
  });
  return sections;
}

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
/** Where the people working in the streets walk to and fro (js/square3dresidents.js): who,
 * from x, z and how far. Clear of every house, also with a building on every lot
 * (tests/rules/townedge.test.js). */
export const ROUTES = /** @type {const} */ ({
  inn: ['basket', 0, 49.3, 6.3, -0.65],
  east: ['basket', 42, 12.6, 5.75, -0.2],
  wood: ['wood', -33.3, -1.2, 0, -8.4],
  // Along the tavern's front, side by side.
  ale: ['ale', -21.5, -14.5, 3.3, 1.6],
  ale2: ['ale', -21.6, -13.4, 2.25, 1.3],
});
/** The middle of each ball game; the two stand 1.89 to either side. */
export const GAMES = [
  [-18.65, 46.26],
  [-42.24, -21.94],
];
