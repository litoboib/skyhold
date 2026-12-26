// Stonebridge's ground: how much of it the game draws, how high it lies at any point, the stairs
// between its levels, and where the canal is. The levels themselves are in js/stonebridge.js.

import { SB, at, bearing, facing, inward, TERRACE, RISE, QUAY, LEVELS } from './stonebridge.js';

// ---------- how much of the town the game draws ----------
/** Whether the whole town is there, out to its wall: the grey box says so. The game has a part. */
export const WHOLE = { on: false };
/**
 * The ground the game draws: circles (a middle and a radius). The first is the Great Square
 * district (js/square3dbuild.js draws that ground from it). A part of town that opens later adds its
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

/** Whether a bearing lies on a level's arc (arcs may cross north). @param {import('./stonebridge.js').Level} l */
export const inArc = (l, /** @type {number} */ deg) => {
  const from = l.from ?? 0,
    to = l.to ?? 0;
  return from > to ? deg >= from || deg <= to : deg >= from && deg <= to;
};
/** Whether a point is on a level. @param {import('./stonebridge.js').Level} l */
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
 * kind: the stone model it is drawn with (the grey box's TERRACE_STONE), or 'ramp': no steps, the
 * street itself slopes (js/square3dramp.js draws it). Walking is the same on both: an even climb.
 * to: the level it leads to, for one the game leaves out until that level is drawn (stairThere).
 * @typedef {{ name: string, x: number, z: number, dx: number, dz: number, width: number,
 *   len: number, top: number, bottom: number, rise: number, kind: 'grand' | 'stair' | 'ramp',
 *   to?: import('./stonebridge.js').Level }} Stair
 */
/**
 * @param {string} name @param {number} x @param {number} z
 * @param {number} dir the way down, as facing() gives it (along its -z)
 * @param {number} width @param {'grand' | 'stair' | 'ramp'} kind
 * @param {{ top?: number, bottom?: number, rise?: number, run?: number,
 *   to?: import('./stonebridge.js').Level }} [o]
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
    ...(o.to && { to: o.to }),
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
  // (the Church stair is the grand stair's smaller sister: the same carved stone, cheeks and posts)
  stair('Church Stair', ...at(42, TERRACE.edge - 0.25), facing(42), 3.6, 'grand'),
  // Where the ring road crosses the terrace's sides it slopes down, away from the terrace: the
  // road itself climbs (the owner, 25 December 2026: the levels looked unnatural with steps here).
  stair(
    'Ring Road West Steps',
    ...at(TERRACE.from, SB.ring),
    facing(TERRACE.from) - Math.PI / 2,
    SB.street + 1.4,
    'ramp',
    { run: 0.7 },
  ),
  stair(
    'Ring Road East Steps',
    ...at(TERRACE.to, SB.ring),
    facing(TERRACE.to) + Math.PI / 2,
    SB.street + 1.4,
    'ramp',
    { run: 0.7 },
  ),
  // The College's gate stair, down to the ring road. The game has none until it draws the College:
  // it led nowhere (hidden by the owner's word, 26 December 2026).
  stair('College Steps', collegeGate[0], collegeGate[1], RISE.turn + Math.PI, 3.6, 'stair', {
    top: RISE.height,
    rise: RISE.rise,
    run: RISE.run,
    to: LEVELS.find(l => l.rect),
  }),
  // The River Gate street steps down onto the quay.
  stair('Quay Steps', ...at(88, QUAY.edge), inward(88), SB.street + 0.4, 'stair', {
    top: 0,
    bottom: QUAY.height,
  }),
];

/** Whether a stair is there: in the game, not one to a level that is not drawn. @param {Stair} s */
export const stairThere = s => WHOLE.on || !s.to || !!s.to.drawn;

// Behind a stair's top step, a landing this deep at its top height joins it to the level above
// (the grand stair's top stands a little short of the terrace's edge).
const LANDING = 0.5;
/** The stair a point stands on, with how far down it is (0 at the top, 1 at the foot). */
export function stairAt(/** @type {number} */ x, /** @type {number} */ z) {
  for (const s of STAIRS) {
    if (!stairThere(s)) continue;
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
