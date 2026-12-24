// Stonebridge, the walled town (docs/proposals/TOWN_IN_GAME.md, steps 2 and 3): its layout as
// plain data, and the rules for walking it. No drawing here: the grey box (tools/greybox/) draws
// from these numbers, and the game will too, so the two never drift apart. The grey box shows the
// whole town; the game draws a part of it, and nobody walks further than that part (DRAWN).
//
// Units are the game's 3D units (a champion is 1.3 tall). North is -z. A bearing is in degrees
// clockwise from north, as on the town map; a place is often given as a bearing and a distance
// from the middle of the Great Square.

import { SOLIDS } from './stonebridgesolids.js';
import { PLACES } from './stonebridgeplaces.js';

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
// centre; rect: a square half each way; drawn: the game draws it (js/square3d.js), else only the
// grey box does, and in the game the ground is flat there. The first that holds a point gives its
// height.
/** @type {Level[]} */
export const LEVELS = [
  { ...RISE, rect: true },
  { ...TERRACE, sides: true, drawn: true },
  { ...QUAY, sides: true },
];

// ---------- how much of the town the game draws ----------
/** Whether the whole town is there, out to its wall: the grey box says so. The game has a part. */
export const WHOLE = { on: false };
/**
 * The ground the game draws: circles (a middle and a radius). The first is the Great Square
 * district (js/square3d.js draws that ground from it). A part of town that opens later adds its
 * own circle, once its ground and its models are drawn too; walking there opens with it.
 * @type {{ x: number, z: number, r: number }[]}
 */
export const DRAWN = [{ x: 0, z: 0, r: 58 }];
// Walkers stop this far inside the rim of the drawn ground: room for a body and its ring.
const RIM = 1;
/** How far a point is inside the edge of what can be walked (below 0: beyond it). */
export function edgeLeft(/** @type {number} */ x, /** @type {number} */ z) {
  if (WHOLE.on) return SB.wall - 1 - Math.hypot(x, z);
  let left = -Infinity;
  for (const d of DRAWN) left = Math.max(left, d.r - RIM - Math.hypot(x - d.x, z - d.z));
  return left;
}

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
  LEVELS.find(l => (WHOLE.on || l.drawn) && inLevel(l, x, z))?.height ?? 0;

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
// Two sides of the inn yard and a shorter row on the bank approach. Each
// [x, z, turn, scale] is the same doorstep for walking, lighting and the map.
export const ROWS = [
  [4.15, 45.45, 0.12, 3.73],
  [7.13, 45.1, 0.14, 3.52],
  [3.95, 52.4, 3.25, 3.74],
  [7.1, 52.8, 3.4, 3.58],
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
// ---------- what stands in the way ----------
/**
 * Which building lots are empty, by plot: those have a stake at each corner to walk round. Set by
 * the town view as the player builds (js/square3dplaces.js).
 */
export const STAKED = PLACES.lots.map(() => true);
// SOLIDS (stonebridgesolids.js) unpacked: one byte a square, 1 where solid.
function unpack() {
  const grid = new Uint8Array(SOLIDS.size * SOLIDS.size);
  let k = 0,
    on = 0;
  for (const run of SOLIDS.runs.split(' ')) {
    const n = parseInt(run, 36);
    if (on) grid.fill(1, k, k + n);
    k += n;
    on ^= 1;
  }
  return grid;
}
// The solid squares of only what the game draws, so nobody bumps into what they cannot see: those
// in or right beside a model it places (PLACES), and 2 + plot at a lot's corner stakes. The grid
// holds everything in the grey box: houses further out, the College, plain grey shapes.
function drawnSolids() {
  const all = unpack(),
    grid = new Uint8Array(all.length),
    BESIDE = 0.5, // (a square and a bit: SOLIDS is one square wider than what stands there)
    mark = (
      /** @type {[number, number][]} */ corners,
      /** @type {number} */ out,
      /** @type {number} */ as,
    ) => {
      const [[ax, az], [bx, bz], , [dx, dz]] = corners,
        w = Math.hypot(bx - ax, bz - az),
        d = Math.hypot(dx - ax, dz - az),
        cell = (/** @type {number} */ v) => Math.floor((v + SB.wall) / SOLIDS.cell),
        xs = corners.map(c => c[0]),
        zs = corners.map(c => c[1]);
      for (let j = cell(Math.min(...zs) - out); j <= cell(Math.max(...zs) + out); j++)
        for (let i = cell(Math.min(...xs) - out); i <= cell(Math.max(...xs) + out); i++) {
          const k = j * SOLIDS.size + i;
          if (!all[k] || grid[k] === 1) continue;
          const x = (i + 0.5) * SOLIDS.cell - SB.wall - ax,
            z = (j + 0.5) * SOLIDS.cell - SB.wall - az,
            along = (x * (bx - ax) + z * (bz - az)) / w,
            deep = (x * (dx - ax) + z * (dz - az)) / d;
          if (along > -out && along < w + out && deep > -out && deep < d + out) grid[k] = as;
        }
    };
  for (const [name, ...m] of PLACES.placed) mark(outline(name, m).corners, BESIDE, 1);
  PLACES.lots.forEach(([x, z, turn, w, d], plot) => {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    for (const [a, b] of [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
    ]) {
      const px = x + a * c + b * s,
        pz = z - a * s + b * c,
        o = 0.06; // (half a stake)
      mark(
        [
          [px - o, pz - o],
          [px + o, pz - o],
          [px + o, pz + o],
          [px - o, pz + o],
        ],
        BESIDE,
        2 + plot,
      );
    }
  });
  return grid;
}
// The houses and carts are drawn in addition to the baked town. Stamp them
// after filtering so the old grid cannot discard them as empty ground.
function withFrontage(/** @type {Uint8Array} */ grid) {
  // Rasterise once so pathfinding stays a single grid lookup.
  for (const [x, z, yaw, scale] of [...ROWS, ...CARTS]) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      hw = scale ? 0.321 * scale : 0.85,
      hd = scale ? 0.401 * scale : 1.55;
    const a = Math.floor((x + SB.wall) / SOLIDS.cell),
      b = Math.floor((z + SB.wall) / SOLIDS.cell);
    for (let j = b - 12; j <= b + 12; j++)
      for (let i = a - 12; i <= a + 12; i++) {
        const dx = (i + 0.5) * SOLIDS.cell - SB.wall - x,
          dz = (j + 0.5) * SOLIDS.cell - SB.wall - z;
        if (Math.abs(dx * c - dz * s) < hw + 0.28 && Math.abs(dx * s + dz * c) < hd + 0.28)
          grid[j * SOLIDS.size + i] = 1;
      }
  }
  return grid;
}
// Each worked out on first use.
/** @type {{ whole: Uint8Array | null, drawn: Uint8Array | null }} */
const grids = { whole: null, drawn: null };
const solids = () =>
  WHOLE.on
    ? (grids.whole ||= withFrontage(unpack()))
    : (grids.drawn ||= withFrontage(drawnSolids()));
/**
 * What stands on the building lots and the portal (they change as the player builds, so they are
 * not in the fixed grid): boxes, each its middle, turn and half its width and depth, a body's
 * room included. Set by the town view (js/square3dplaces.js).
 * @type {{ x: number, z: number, turn: number, hw: number, hd: number }[]}
 */
export const BUILT = [];
/** The one of those a point is in, if any. */
function builtAt(/** @type {number} */ x, /** @type {number} */ z) {
  for (const b of BUILT) {
    const dx = x - b.x,
      dz = z - b.z,
      c = Math.cos(b.turn),
      s = Math.sin(b.turn);
    if (Math.abs(dx * c - dz * s) < b.hw && Math.abs(dx * s + dz * c) < b.hd) return b;
  }
  return null;
}
// Out of bounds or in something that never moves: the edge, the canal, the fixed grid.
function fixed(/** @type {number} */ x, /** @type {number} */ z) {
  if (edgeLeft(x, z) <= 0 || inWater(x, z)) return true;
  const i = Math.floor((x + SB.wall) / SOLIDS.cell),
    j = Math.floor((z + SB.wall) / SOLIDS.cell);
  const what = solids()[j * SOLIDS.size + i];
  return what === 1 || (what > 1 && STAKED[what - 2]);
}
/**
 * Whether a champion cannot stand at a point: beyond the edge of what the game draws, in the
 * canal, or where a building, stall, tree or other solid thing is (stonebridgesolids.js, from the
 * grey box).
 */
export const blocked = (/** @type {number} */ x, /** @type {number} */ z) =>
  !!builtAt(x, z) || fixed(x, z);
/**
 * Whether a champion can step from one point to the next (a short step, a stride at most):
 * not out over the edge, into the canal or into anything solid, and not up or down more than
 * a stride, so off a level's edge only by its stairs. Someone standing where a building has just
 * been put up can walk about in it, and so out of it.
 */
export function canStep(
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) {
  const b = builtAt(x1, z1);
  return (
    (!b || b === builtAt(x0, z0)) &&
    !fixed(x1, z1) &&
    Math.abs(heightAt(x1, z1) - heightAt(x0, z0)) <= SB.stride
  );
}
/**
 * One step of walking from (x, z) by (dx, dz): straight on if it can, else sliding along
 * whatever is in the way (a level's edge, the town's), else standing still. Long moves are taken in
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
/**
 * A way from one point to another that walks round whatever is in the way: corners to head for
 * in turn, the last the goal (or the nearest point to it a champion can stand on), or none when
 * there is no way (another level with no stair between, or too far). Found on a grid of half
 * steps within reach of the two points, then cut to the corners a champion must turn at.
 * @returns {[number, number][]}
 */
export function route(
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) {
  const C = 0.5,
    pad = 24,
    gx = Math.floor((Math.min(x0, x1) - pad) / C),
    gz = Math.floor((Math.min(z0, z1) - pad) / C),
    W = Math.ceil((Math.max(x0, x1) + pad) / C) - gx,
    H = Math.ceil((Math.max(z0, z1) + pad) / C) - gz;
  if (W * H > 200000) return [];
  // Points a quarter of a solid square in from the grid's lines, so a way never runs along the
  // very edge of something solid (stonebridgesolids.js's squares are a quarter step across).
  const o = SOLIDS.cell / 2,
    X = (/** @type {number} */ i) => (gx + i + 0.5) * C + o,
    Z = (/** @type {number} */ j) => (gz + j + 0.5) * C + o,
    cell = (/** @type {number} */ x, /** @type {number} */ z) => [
      Math.floor((x - o) / C) - gx,
      Math.floor((z - o) / C) - gz,
    ],
    [si, sj] = cell(x0, z0);
  // The goal, or if it is in something solid, the nearest open square around it.
  let [ti, tj] = cell(x1, z1);
  if (blocked(X(ti), Z(tj))) {
    /** @type {number[] | null} */
    let best = null;
    for (let r = 1; r < 8 && !best; r++)
      for (let di = -r; di <= r && !best; di++)
        for (let dj = -r; dj <= r && !best; dj++)
          if (!blocked(X(ti + di), Z(tj + dj))) best = [ti + di, tj + dj];
    if (!best) return [];
    [ti, tj] = best;
  }
  const n = W * H,
    // (64-bit: rounded to 32 bits, a square's cost could look beaten by the very way that set it,
    // and it was looked at again and again; seconds for some ways)
    cost = new Float64Array(n).fill(Infinity),
    done = new Uint8Array(n),
    from = new Int32Array(n).fill(-1),
    /** @type {number[]} */ heap = [],
    est = (/** @type {number} */ k) => {
      const di = Math.abs((k % W) - ti),
        dj = Math.abs(Math.floor(k / W) - tj);
      return Math.max(di, dj) + 0.414 * Math.min(di, dj);
    },
    pri = new Float64Array(n),
    push = (/** @type {number} */ k) => {
      heap.push(k);
      for (let i = heap.length - 1; i > 0;) {
        const p = (i - 1) >> 1;
        if (pri[heap[p]] <= pri[k]) break;
        heap[i] = heap[p];
        heap[(i = p)] = k;
      }
    },
    pop = () => {
      const top = heap[0],
        last = /** @type {number} */ (heap.pop());
      if (heap.length) {
        let i = 0;
        for (;;) {
          const l = 2 * i + 1,
            r = l + 1;
          let m = i;
          const pm = () => (m === i ? pri[last] : pri[heap[m]]);
          if (l < heap.length && pri[heap[l]] < pm()) m = l;
          if (r < heap.length && pri[heap[r]] < pm()) m = r;
          if (m === i) break;
          heap[i] = heap[m];
          i = m;
        }
        heap[i] = last;
      }
      return top;
    },
    goal = tj * W + ti,
    start = sj * W + si;
  if (si < 0 || sj < 0 || si >= W || sj >= H) return [];
  cost[start] = 0;
  pri[start] = est(start);
  push(start);
  while (heap.length) {
    const k = pop();
    if (k === goal) break;
    if (done[k]) continue;
    done[k] = 1;
    const i = k % W,
      j = Math.floor(k / W),
      x = i === si && j === sj ? x0 : X(i),
      z = i === si && j === sj ? z0 : Z(j);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const ni = i + di,
          nj = j + dj;
        if ((!di && !dj) || ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const nk = nj * W + ni,
          c = cost[k] + (di && dj ? 1.414 : 1);
        if (done[nk] || c >= cost[nk] || !clear(x, z, X(ni), Z(nj))) continue;
        // No cutting a corner past something solid.
        if (di && dj && (blocked(X(ni), z) || blocked(x, Z(nj)))) continue;
        cost[nk] = c;
        from[nk] = k;
        pri[nk] = c + est(nk);
        push(nk);
      }
  }
  if (from[goal] < 0 && goal !== start) return [];
  /** @type {[number, number][]} */
  const pts = [];
  for (let k = goal; k !== start && k >= 0; k = from[k])
    pts.unshift([X(k % W), Z(Math.floor(k / W))]);
  if (
    !blocked(x1, z1) &&
    Math.abs(heightAt(x1, z1) - heightAt(...(pts[pts.length - 1] || [x0, z0]))) <= SB.stride
  )
    pts[pts.length - 1] = [x1, z1];
  // Keep only the corners: skip every point that can be walked to straight from the last kept.
  /** @type {[number, number][]} */
  const out = [];
  let [ax, az] = [x0, z0];
  for (let i = 0; i < pts.length; i++) {
    const next = pts[i + 1];
    if (next && clear(ax, az, next[0], next[1])) continue;
    out.push(pts[i]);
    [ax, az] = pts[i];
  }
  return out;
}
/**
 * Whether a champion can walk straight from one point to another, short step by short step (short
 * enough not to miss the tip of a corner, which would stop them on the way).
 */
export function clear(
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.1));
  let x = x0,
    z = z0;
  for (let i = 1; i <= n; i++) {
    const nx = x0 + ((x1 - x0) * i) / n,
      nz = z0 + ((z1 - z0) * i) / n;
    if (!canStep(x, z, nx, nz)) return false;
    x = nx;
    z = nz;
  }
  return true;
}

// ---------- where the town's places stand (docs/proposals/TOWN_IN_GAME.md, section 7) ----------
// The places keep their island keys (plot numbers, 'lodge', 'portal', ...), so their panels,
// rooms and screens stay the same; only where they stand moved. The 3D town (js/square3dplaces.js)
// and the map (js/sbmap.js) both read this, so the two always agree.

// The Stonebridge building each of the island's fixed places moved into. The Budget Inn does the
// lodge's work for now (how the inn really works is designed later).
export const MOVED = {
  chamber: 'inn',
  synth: 'enchanter',
  guard: 'town-hall',
  lodge: 'budget-inn',
  wild: 'explorers-guild',
};
// Buildings the player builds that have a building of their own in Stonebridge: the first of each
// such kind stands there (at its level); a second stays on its lot.
export const OWN = { smithy: 'blacksmith', forge: 'blacksmith', apoth: 'apothecary' };
// The dungeon portal: on the Great Square's west side, turned from facing the fountain towards the
// usual camera (south of it), which would see the ring edge on and its glow hardly at all.
export const PORTAL = { deg: 272, r: 13.5, turn: -0.8 };

/** The first placement of a model in the town (its 12 matrix numbers), or null. */
export function placedAt(/** @type {string} */ name) {
  const m = PLACES.placed.find(p => p[0] === name);
  return m ? /** @type {number[]} */ (m.slice(1)) : null;
}
/**
 * A placed model seen from above: its four corners [x, z], its middle, and the way its front
 * faces (a unit [x, z]). m is its 12 matrix numbers (by columns, the last row left out).
 * @param {string} name @param {number[]} m
 */
export function outline(name, m) {
  const b = PLACES.models[name].box,
    // A point in the model's own space, in the town's (x and z only).
    pt = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
      /** @type {[number, number]} */ ([
        m[0] * x + m[3] * y + m[6] * z + m[9],
        m[2] * x + m[5] * y + m[8] * z + m[11],
      ]),
    y = (b[1] + b[4]) / 2,
    corners = [pt(b[0], y, b[2]), pt(b[3], y, b[2]), pt(b[3], y, b[5]), pt(b[0], y, b[5])],
    mid = pt((b[0] + b[3]) / 2, y, (b[2] + b[5]) / 2),
    fx = m[6],
    fz = m[8],
    l = Math.hypot(fx, fz) || 1;
  return { corners, mid, face: /** @type {[number, number]} */ ([fx / l, fz / l]) };
}
/**
 * Where each place stands, for the plots as built now: in a Stonebridge building of its own
 * (model, m), on its lot (lot: [x, z, turn, w, d]), or for the portal at its spot. A plot whose
 * building moved into its own Stonebridge building still has its lot, left bare.
 * @param {({ k: string } | null)[]} plots
 * @returns {Record<string, { model?: string, m?: number[], lot?: number[], at: [number, number] }>}
 */
export function placeSpots(plots) {
  /** @type {Record<string, { model?: string, m?: number[], lot?: number[], at: [number, number] }>} */
  const out = {};
  for (const [key, model] of Object.entries(MOVED)) {
    const m = placedAt(model);
    if (m) out[key] = { model, m, at: outline(model, m).mid };
  }
  out.portal = { at: at(PORTAL.deg, PORTAL.r) };
  const taken = new Set();
  plots.forEach((p, i) => {
    const lot = PLACES.lots[i];
    if (!lot) return;
    const own = p && /** @type {Record<string, string>} */ (OWN)[p.k],
      m = own && !taken.has(own) ? placedAt(own) : null;
    if (own && m) {
      taken.add(own);
      out[i] = { model: own, m, lot, at: outline(own, m).mid };
    } else out[i] = { lot, at: [lot[0], lot[1]] };
  });
  return out;
}
/**
 * Where a champion stands to use a place, a step in front of its front, and the way that front
 * faces (fx, fz).
 * @param {ReturnType<typeof placeSpots>[string]} spot
 */
export function placeDoor(spot) {
  if (spot.model && spot.m) {
    const o = outline(spot.model, spot.m),
      [fx, fz] = o.face,
      [, , c, d] = o.corners;
    return { x: (c[0] + d[0]) / 2 + fx * 1.1, z: (c[1] + d[1]) / 2 + fz * 1.1, fx, fz };
  }
  if (spot.lot) {
    const [x, z, turn, , d] = spot.lot,
      fx = Math.sin(turn),
      fz = Math.cos(turn),
      out = d / 2 + 1.1;
    return { x: x + fx * out, z: z + fz * out, fx, fz };
  }
  // The portal: in front of its steps.
  const [x, z] = spot.at,
    turn = Math.atan2(-x, -z) + PORTAL.turn,
    fx = Math.sin(turn),
    fz = Math.cos(turn);
  return { x: x + fx * 2.2, z: z + fz * 2.2, fx, fz };
}
