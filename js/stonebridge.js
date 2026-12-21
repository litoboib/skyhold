// Stonebridge, the walled town (docs/proposals/TOWN_IN_GAME.md, steps 2 and 3): its layout as
// plain data, and the rules for walking it. No drawing here: the grey box (tools/greybox/) draws
// from these numbers, and the game will too, so the two never drift apart.
//
// Units are the game's 3D units (a champion is 1.3 tall). North is -z. A bearing is in degrees
// clockwise from north, as on the town map; a place is often given as a bearing and a distance
// from the middle of the Great Square.

import { SOLIDS } from './stonebridgesolids.js';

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
 *   z?: number, turn?: number, from?: number, to?: number, edge?: number, out?: number }} Level
 */
// Every raised or lowered part of town. arc: between bearings from and to, edge to out from the
// centre; rect: a square half each way. The first that holds a point gives its height.
/** @type {Level[]} */
export const LEVELS = [
  { ...RISE, rect: true },
  { ...TERRACE, sides: true },
  { ...QUAY, sides: true },
];

/** Whether a bearing lies on a level's arc (arcs may cross north). @param {Level} l */
export const inArc = (l, /** @type {number} */ deg) => {
  const from = l.from ?? 0,
    to = l.to ?? 0;
  return from > to ? deg >= from || deg <= to : deg >= from && deg <= to;
};
/** Whether a point is on a level. @param {Level} l */
export function inLevel(l, /** @type {number} */ x, /** @type {number} */ z) {
  if (l.rect) {
    const dx = x - (l.x ?? 0),
      dz = z - (l.z ?? 0),
      c = Math.cos(l.turn ?? 0),
      s = Math.sin(l.turn ?? 0),
      h = l.half ?? 0;
    return Math.abs(dx * c - dz * s) < h && Math.abs(dx * s + dz * c) < h;
  }
  const r = Math.hypot(x, z);
  return r > (l.edge ?? 0) && r < (l.out ?? 0) && inArc(l, bearing(x, z));
}
/** The height of the ground (not counting stairs) at a point. */
export const groundY = (/** @type {number} */ x, /** @type {number} */ z) =>
  LEVELS.find(l => inLevel(l, x, z))?.height ?? 0;

/**
 * A flight of steps, always on the lower ground: from its top edge's middle (x, z) it heads
 * downhill (dx, dz) for len, width wide, from height top to bottom in steps of rise.
 * kind: the stone model it is drawn with (the grey box's TERRACE_STONE).
 * @typedef {{ name: string, x: number, z: number, dx: number, dz: number, width: number,
 *   len: number, top: number, bottom: number, rise: number, kind: 'grand' | 'stair' }} Stair
 */
/**
 * @param {string} name @param {number} x @param {number} z
 * @param {number} dir the way down, as facing() gives it (along its -z)
 * @param {number} width @param {'grand' | 'stair'} kind
 * @param {{ top?: number, bottom?: number, rise?: number, run?: number }} [o]
 * @returns {Stair}
 */
function stair(name, x, z, dir, width, kind, o = {}) {
  const { top = TERRACE.height, bottom = 0, rise = TERRACE.rise, run = TERRACE.run } = o,
    n = Math.round(Math.abs(top - bottom) / rise);
  return {
    name,
    x,
    z,
    dx: -Math.sin(dir),
    dz: -Math.cos(dir),
    width,
    len: n * run,
    top,
    bottom,
    rise: Math.abs(top - bottom) / n,
    kind,
  };
}
const collegeGate = (() => {
  const c = Math.cos(RISE.turn),
    s = Math.sin(RISE.turn);
  return [RISE.x + s * RISE.half, RISE.z + c * RISE.half];
})();
/** Every stair in town. @type {Stair[]} */
export const STAIRS = [
  // The grand stair up the Keep's road and the Church stair, from the terrace into the square.
  stair('Grand Stair', ...at(0, TERRACE.edge - 0.25), facing(0), 5.4, 'grand'),
  stair('Church Stair', ...at(42, TERRACE.edge - 0.25), facing(42), 3.6, 'stair'),
  // Where the ring road crosses the terrace's sides it steps down, away from the terrace.
  stair(
    'Ring Road West Steps',
    ...at(TERRACE.from, SB.ring),
    facing(TERRACE.from) - Math.PI / 2,
    SB.street + 0.6,
    'stair',
  ),
  stair(
    'Ring Road East Steps',
    ...at(TERRACE.to, SB.ring),
    facing(TERRACE.to) + Math.PI / 2,
    SB.street + 0.6,
    'stair',
  ),
  // The College's gate stair, down to the ring road.
  stair('College Steps', collegeGate[0], collegeGate[1], RISE.turn + Math.PI, 3.6, 'stair', {
    top: RISE.height,
    rise: RISE.rise,
    run: RISE.run,
  }),
  // The River Gate street steps down onto the quay.
  stair('Quay Steps', ...at(88, QUAY.edge), inward(88), SB.street + 0.4, 'stair', {
    top: 0,
    bottom: QUAY.height,
  }),
];

// Behind a stair's top step, a landing this deep at its top height joins it to the level above
// (the grand stair's top stands a little short of the terrace's edge).
const LANDING = 0.5;
/** The stair a point stands on, with how far down it is (0 at the top, 1 at the foot). */
export function stairAt(/** @type {number} */ x, /** @type {number} */ z) {
  for (const s of STAIRS) {
    const px = x - s.x,
      pz = z - s.z,
      along = px * s.dx + pz * s.dz,
      across = px * -s.dz + pz * s.dx;
    if (along >= -LANDING && along <= s.len && Math.abs(across) <= s.width / 2)
      return { stair: s, down: Math.max(0, along) / s.len };
  }
  return null;
}
/** The height a champion stands at: on a stair, partway down it; elsewhere, the ground's. */
export function heightAt(/** @type {number} */ x, /** @type {number} */ z) {
  const on = stairAt(x, z);
  if (on) return on.stair.top + (on.stair.bottom - on.stair.top) * on.down;
  return groundY(x, z);
}
/** Whether a point is inside the town wall (the mist lies outside). */
export const inTown = (/** @type {number} */ x, /** @type {number} */ z) =>
  Math.hypot(x, z) < SB.wall - 1;
/** Whether a point is in the canal (the River Gate street crosses it on its bridge). */
export function inWater(/** @type {number} */ x, /** @type {number} */ z) {
  const r = Math.hypot(x, z),
    deg = bearing(x, z);
  return (
    inArc(QUAY, deg) &&
    r > QUAY.canal[0] &&
    r < QUAY.canal[1] &&
    Math.abs(r * Math.sin(((deg - 88) * Math.PI) / 180)) > SB.street / 2 + 0.4
  );
}
// SOLIDS (stonebridgesolids.js) unpacked on first use: one byte a square, 1 where solid.
/** @type {Uint8Array | null} */
let solidGrid = null;
function solids() {
  if (solidGrid) return solidGrid;
  const grid = new Uint8Array(SOLIDS.size * SOLIDS.size);
  let k = 0,
    on = 0;
  for (const run of SOLIDS.runs.split(' ')) {
    const n = parseInt(run, 36);
    if (on) grid.fill(1, k, k + n);
    k += n;
    on ^= 1;
  }
  return (solidGrid = grid);
}
/**
 * Whether a champion cannot stand at a point: outside the wall, in the canal, or where a
 * building, stall, tree or other solid thing is (stonebridgesolids.js, from the grey box).
 */
export function blocked(/** @type {number} */ x, /** @type {number} */ z) {
  if (!inTown(x, z) || inWater(x, z)) return true;
  const i = Math.floor((x + SB.wall) / SOLIDS.cell),
    j = Math.floor((z + SB.wall) / SOLIDS.cell);
  return solids()[j * SOLIDS.size + i] === 1;
}
/**
 * Whether a champion can step from one point to the next (a short step, a stride at most):
 * not out through the wall, into the canal or into anything solid, and not up or down more than a stride, so off a level's edge only by
 * its stairs.
 */
export function canStep(
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) {
  return !blocked(x1, z1) && Math.abs(heightAt(x1, z1) - heightAt(x0, z0)) <= SB.stride;
}
/**
 * One step of walking from (x, z) by (dx, dz): straight on if it can, else sliding along
 * whatever is in the way (an edge, the wall), else standing still. Long moves are taken in
 * short steps. Returns where the champion ends and the height they stand at.
 */
export function walk(
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ dx,
  /** @type {number} */ dz,
) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25)),
    sx = dx / n,
    sz = dz / n;
  for (let i = 0; i < n; i++) {
    if (canStep(x, z, x + sx, z + sz)) {
      x += sx;
      z += sz;
    } else if (sx && canStep(x, z, x + sx, z)) x += sx;
    else if (sz && canStep(x, z, x, z + sz)) z += sz;
    else break;
  }
  return { x, z, y: heightAt(x, z) };
}
