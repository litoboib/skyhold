// Walking in Stonebridge step by step: straight on, sliding along what is in the way, and by the
// stick slipping round small things (lamps, benches, stalls). Finding a whole way is in
// js/stonebridgeroute.js.

import { PLACES } from './stonebridgeplaces.js';
import { edgeLeft, heightAt, inWater } from './stonebridgeground.js';
import { ROWS, CARTS } from './stonebridge.js';
import { builtAt, solidAt, blocked, canStep, clear } from './stonebridgeblock.js';
import { HUNG, SMALL, outline } from './stonebridgespots.js';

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
// ---------- slipping round small things ----------
const SLIP = {
  deep: 7, // the furthest on it is looked for whether the way is open again
  aside: 2.6, // the furthest step aside to get round it
  turn: Math.cos((25 * Math.PI) / 180), // the stick turned further than this: choose again
  ahead: 0.25, // how far ahead it looks: the same at any frame rate, and room to turn aside
  held: 0.5, // slowed to less than this part of the pace counts as caught
};
/**
 * The way round a small thing a steered champion is on: the points still to walk to, and the way
 * the stick pointed when it was chosen.
 * none: where there was no way round, so it is not looked for again every step. went: the last
 * step, when on no way round (to is empty): a way round never turns back on it.
 * @typedef {{ to: [number, number][], ux: number, uz: number, none?: [number, number],
 *   went?: [number, number] }} Slip
 */
// The models one slips round. Every other one (houses, walls, stairs, the fountain) stops walkers.
const LITTLE = /^(market-stall|notice-board|tree-cypress)/;
/** @typedef {(typeof import('./stonebridgeblock.js').BUILT)[number]} Box */
/** @type {{ little: Box[], large: Box[] } | null} */
let things = null;
// Everything the game draws in town, seen from above, little things and large. Worked out once.
function allThings() {
  if (things) return things;
  things = { little: [], large: [] };
  for (const [name, ...m] of PLACES.placed) {
    if (HUNG.test(name)) continue;
    const { corners, mid } = outline(name, m),
      [[ax, az], [bx, bz], , [dx, dz]] = corners;
    things[LITTLE.test(name) || SMALL.test(name) ? 'little' : 'large'].push({
      x: mid[0],
      z: mid[1],
      turn: Math.atan2(az - bz, bx - ax),
      hw: Math.hypot(bx - ax, bz - az) / 2,
      hd: Math.hypot(dx - ax, dz - az) / 2,
    });
  }
  for (const [x, z, turn, size] of ROWS)
    things.large.push({ x, z, turn, hw: 0.321 * size, hd: 0.401 * size });
  for (const [x, z, turn] of CARTS) things.little.push({ x, z, turn, hw: 0.85, hd: 1.55 });
  return things;
}
/** How far a point is outside a box (0 or less: in it). @param {Box} b */
function outside(b, /** @type {number} */ x, /** @type {number} */ z) {
  const dx = x - b.x,
    dz = z - b.z,
    c = Math.cos(b.turn),
    s = Math.sin(b.turn);
  return Math.max(Math.abs(dx * c - dz * s) - b.hw, Math.abs(dx * s + dz * c) - b.hd);
}
/** Whether what blocks a point is a small thing: nearer to one than to anything large. */
export function smallAt(/** @type {number} */ x, /** @type {number} */ z) {
  if (builtAt(x, z) || edgeLeft(x, z) <= 0 || inWater(x, z)) return false;
  const near = (/** @type {Box[]} */ list) => Math.min(...list.map(b => outside(b, x, z))),
    { little, large } = allThings(),
    far = near(large);
  // (the stakes of an empty lot are in the grid only)
  if (solidAt(x, z) > 1) return far > 0.3;
  const d = near(little);
  return d < 0.8 && d < far;
}
// Whether the way from one point to another is clear, looked at as finely as the slowest walk.
const straight = (
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) => clear(x0, z0, x1, z1, 0.04);
/**
 * The shortest way round the small thing just ahead (ux, uz: the way the stick points): aside,
 * then on past it. None if what is ahead is not small, or there is no room beside it.
 * @returns {Slip | null}
 */
function slipRound(
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ ux,
  /** @type {number} */ uz,
  /** @type {[number, number]} */ went,
) {
  let hit = 0.05;
  while (hit < 0.4 && !blocked(x + ux * hit, z + uz * hit)) hit += 0.05;
  if (hit >= 0.4 || !smallAt(x + ux * hit, z + uz * hit)) return null;
  // How far on the way ahead is open again. (A small thing against a building stops one, as the
  // building behind it would.)
  let past = hit;
  for (; past < SLIP.deep && blocked(x + ux * past, z + uz * past); past += 0.1)
    if (!smallAt(x + ux * past, z + uz * past)) return null;
  past += 0.1;
  /** @type {(aside: number, on: number) => [number, number]} */
  const spot = (aside, on) => [x - uz * aside + ux * on, z + ux * aside + uz * on];
  for (let a = 0.15; a <= SLIP.aside; a += 0.15)
    for (const side of [a, -a])
      // Slantwise if there is room, else straight aside first; then on past it, or back in behind.
      for (const part of [1, 0.75, 0.5, 0.25, 0.1, 0]) {
        const mid = spot(side, past * part);
        const mx = mid[0] - x,
          mz = mid[1] - z;
        if (mx * went[0] + mz * went[1] < -0.3 * Math.hypot(mx, mz) * Math.hypot(...went)) continue;
        if (blocked(...mid) || !straight(x, z, ...mid)) continue;
        for (const back of [1, 0.5, 0]) {
          const end = spot(side * back, past);
          // (never out and sharply back in again)
          if ((mid[0] - x) * (end[0] - mid[0]) + (mid[1] - z) * (end[1] - mid[1]) < 0) continue;
          if (!blocked(...end) && straight(...mid, ...end)) return { to: [mid, end], ux, uz };
        }
      }
  return null;
}
/**
 * One step of walking by the stick: as walk(), but caught on something small it goes round it.
 * The way round is chosen once and kept (slip, handed back in for the next step) until it is
 * passed or the stick clearly turns: choosing afresh each step would shake back and forth. Each
 * way round ends further on the way the stick points, so one can never undo another.
 * @param {number} x @param {number} z @param {number} dx @param {number} dz
 * @param {Slip | null} slip
 * @returns {{ x: number, z: number, slip: Slip | null }}
 */
export function steer(x, z, dx, dz, slip) {
  const pace = Math.hypot(dx, dz);
  if (!pace) return { x, z, slip: null };
  const ux = dx / pace,
    uz = dz / pace;
  const same = slip ? ux * slip.ux + uz * slip.uz : 0;
  if (same < SLIP.turn) slip = null;
  if (!slip?.to.length) {
    const p = walk(x, z, dx, dz),
      a = SLIP.ahead,
      q = walk(x, z, ux * a, uz * a),
      /** @type {[number, number]} */ went = [p.x - x, p.z - z],
      on = { x: p.x, z: p.z, slip: { to: [], ux, uz, went } };
    if (Math.hypot(q.x - x, q.z - z) >= a * SLIP.held) return on;
    // (none: still there, pushing the same way within a few degrees)
    const none = slip?.none;
    if (none && same > 0.998 && Math.hypot(x - none[0], z - none[1]) < 0.1)
      return { x: p.x, z: p.z, slip };
    slip = slipRound(x, z, ux, uz, slip?.went || [0, 0]);
    if (!slip) return { ...on, slip: { to: [], ux, uz, went, none: [x, z] } };
  }
  const to = [...slip.to];
  let left = pace;
  while (to.length && left > 1e-6) {
    const [tx, tz] = to[0],
      d = Math.hypot(tx - x, tz - z),
      k = d > left ? left / d : 1,
      nx = x + (tx - x) * k,
      nz = z + (tz - z) * k;
    // Something came in the way (a building just put up): think again on the next step.
    if (!straight(x, z, nx, nz)) return { x, z, slip: null };
    x = nx;
    z = nz;
    left -= d * k;
    if (k === 1) to.shift();
  }
  if (to.length) return { x, z, slip: { ...slip, to } };
  const p = walk(x, z, ux * left, uz * left);
  return { x: p.x, z: p.z, slip: { to: [], ux, uz, went: [ux, uz] } };
}
