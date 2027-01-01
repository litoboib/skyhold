// What blocks walking in Stonebridge: the solid squares of what is drawn, the empty lots' stakes and
// what the player has built, and whether a champion can stand at a point or step to the next.

import { stampTrim } from './stonebridgetrim.js';
import { SOLIDS } from './stonebridgesolids.js';
import { PLACES } from './stonebridgeplaces.js';
import { SB, ROWS, CARTS, QUAY } from './stonebridge.js';
import { DRAWN, WHOLE, edgeLeft, heightAt, inWater } from './stonebridgeground.js';
import { outline } from './stonebridgespots.js';

/**
 * Which building lots are empty, by plot: those have a stake at each corner to walk round. Set by
 * the town view as the player builds (js/square3dplaces.js).
 */
export const STAKED = PLACES.lots.map(() => true);
/** SOLIDS (stonebridgesolids.js) unpacked: one byte a square, 1 where solid. (Written by
 * scripts/packgrid.js, which says how.) */
export function solidGrid() {
  const { size, letters, short, lines } = SOLIDS,
    grid = new Uint8Array(size * size);
  lines
    .join(' ')
    .split(' ')
    .forEach((row, r) => {
      let k = r * size,
        on = 0;
      for (let i = 0; i < row.length; i++) {
        let n = letters.indexOf(row[i]);
        if (n >= short) n = (n - short) * letters.length + letters.indexOf(row[++i]);
        if (on) grid.fill(1, k, k + n);
        k += n;
        on ^= 1;
      }
    });
  return grid;
}
// The solid squares of only what the game draws, so nobody bumps into what they cannot see: those
// in or right beside a model it places (PLACES), and 2 + plot at a lot's corner stakes. The grid
// holds everything in the grey box: houses further out, the College, plain grey shapes.
function drawnSolids() {
  const all = solidGrid(),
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
  return stampTrim(grid, SOLIDS.size, SOLIDS.cell);
}
// Each worked out on first use.
/** @type {{ whole: Uint8Array | null, drawn: Uint8Array | null }} */
const grids = { whole: null, drawn: null };
const solids = () =>
  WHOLE.on
    ? (grids.whole ||= withFrontage(solidGrid()))
    : (grids.drawn ||= withFrontage(drawnSolids()));
/**
 * What stands on the building lots and the portal (they change as the player builds, so they are
 * not in the fixed grid): boxes, each its middle, turn and half its width and depth, a body's
 * room included. Filled by standing() in js/stonebridgebuilt.js.
 * @type {{ x: number, z: number, turn: number, hw: number, hd: number }[]}
 */
export const BUILT = [];
/** The one of those a point is in, if any. */
export function builtAt(/** @type {number} */ x, /** @type {number} */ z) {
  for (const b of BUILT) {
    const dx = x - b.x,
      dz = z - b.z;
    // (Asked thousands of times for one way through town: further off than its corners is enough.)
    if (dx * dx + dz * dz > b.hw * b.hw + b.hd * b.hd + 0.01) continue;
    const c = Math.cos(b.turn),
      s = Math.sin(b.turn);
    if (Math.abs(dx * c - dz * s) < b.hw && Math.abs(dx * s + dz * c) < b.hd) return b;
  }
  return null;
}
/** What the fixed grid holds at a point: 0 nothing, 1 something solid, 2 + plot a lot's stake. */
export const solidAt = (/** @type {number} */ x, /** @type {number} */ z) =>
  solids()[
    Math.floor((z + SB.wall) / SOLIDS.cell) * SOLIDS.size + Math.floor((x + SB.wall) / SOLIDS.cell)
  ];
// Out of bounds or in something that never moves: the edge, the canal, the fixed grid.
function fixed(/** @type {number} */ x, /** @type {number} */ z) {
  if (edgeLeft(x, z) <= 0) return true;
  // (The canal is far out: nearer the square its bearing need not be worked out.)
  if (x * x + z * z > (QUAY.canal[0] - 1) ** 2 && inWater(x, z)) return true;
  const what = solidAt(x, z);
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
  if (edgeLeft(x0, z0) <= 0) return false;
  const b = builtAt(x1, z1);
  return (
    (!b || b === builtAt(x0, z0)) &&
    !fixed(x1, z1) &&
    Math.abs(heightAt(x1, z1) - heightAt(x0, z0)) <= SB.stride
  );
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
  every = 0.1,
) {
  if (edgeLeft(x0, z0) <= 0) return false;
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / every));
  // canStep() for each short step, keeping what is known of the point it starts from.
  let was = builtAt(x0, z0),
    y = heightAt(x0, z0);
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      z = z0 + ((z1 - z0) * i) / n,
      b = builtAt(x, z);
    if ((b && b !== was) || fixed(x, z)) return false;
    const next = heightAt(x, z);
    if (Math.abs(next - y) > SB.stride) return false;
    was = b;
    y = next;
  }
  return true;
}

// ---------- steps between the points of a way ----------
// A way (js/stonebridgeroute.js) goes from point to point of one lattice laid over the town, a half
// step apart. Whether one can step from a point to the eight round it is worked out when first
// asked and kept until something is built or taken down.
/** The points: point (i, j) is at (i * step + off, j * step + off); kept for i and j within reach. */
export const LATTICE = { step: 0.5, off: 0.25 + SOLIDS.cell / 2, reach: 120 };
const SIDE = LATTICE.reach * 2 + 1,
  // For each point: a bit for each way known, and eight above for those that are open.
  steps = new Uint16Array(SIDE * SIDE);
let stood = '';
/** Forgets the steps known if what stands in town has changed (asked once for each way). */
export function stepsFresh() {
  const now = JSON.stringify([WHOLE.on, DRAWN, STAKED, BUILT]);
  if (now === stood) return;
  stood = now;
  steps.fill(0);
}
const spot = (/** @type {number} */ i) => i * LATTICE.step + LATTICE.off;
/** Whether one can walk from (x, z) to (nx, nz); aslant: not cutting a corner past something solid. */
export const stepOpen = (
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ nx,
  /** @type {number} */ nz,
  /** @type {boolean} */ aslant,
) => clear(x, z, nx, nz) && !(aslant && (blocked(nx, z) || blocked(x, nz)));
/** The same from point (i, j) of the lattice to the one (di, dj) from it (each -1, 0 or 1). */
export function latticeOpen(
  /** @type {number} */ i,
  /** @type {number} */ j,
  /** @type {number} */ di,
  /** @type {number} */ dj,
) {
  const { reach } = LATTICE,
    look = () => stepOpen(spot(i), spot(j), spot(i + di), spot(j + dj), !!di && !!dj);
  if (Math.abs(i) > reach || Math.abs(j) > reach) return look();
  const k = (j + reach) * SIDE + i + reach,
    d = (di + 1) * 3 + dj + 1,
    bit = 1 << (d > 4 ? d - 1 : d);
  if (!(steps[k] & bit)) steps[k] |= look() ? bit | (bit << 8) : bit;
  return !!(steps[k] & (bit << 8));
}
