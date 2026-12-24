// Finding a way through Stonebridge from one point to another, round whatever stands between
// (js/stonebridgeblock.js says what does).

import { SB } from './stonebridge.js';
import { heightAt } from './stonebridgeground.js';
import { LATTICE, blocked, clear, latticeOpen, stepOpen, stepsFresh } from './stonebridgeblock.js';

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
  const search = routeSearch(x0, z0, x1, z1);
  for (;;) {
    const r = search.next();
    if (r.done) return r.value;
  }
}
// The lists a search writes in, kept for the next one (the longest ways need megabytes of them).
/** @typedef {{ n: number, cost: Float64Array, pri: Float64Array, done: Uint8Array, from: Int32Array }} Lists */
/** @type {Lists[]} */
const spare = [];
function lists(/** @type {number} */ n) {
  const own = spare.pop(),
    l =
      own && own.n >= n
        ? own
        : {
            n,
            cost: new Float64Array(n),
            pri: new Float64Array(n),
            done: new Uint8Array(n),
            from: new Int32Array(n),
          };
  l.cost.fill(Infinity, 0, n);
  l.done.fill(0, 0, n);
  l.from.fill(-1, 0, n);
  return l;
}
/**
 * route(), a little at a time: it pauses now and then and says how many points it has looked at
 * since, so that a long search can be spread over several pictures (js/townsfolk.js). It answers
 * for the town as it stands while it looks.
 * @returns {Generator<number, [number, number][], void>}
 */
export function* routeSearch(
  /** @type {number} */ x0,
  /** @type {number} */ z0,
  /** @type {number} */ x1,
  /** @type {number} */ z1,
) {
  const C = LATTICE.step,
    pad = 24,
    gx = Math.floor((Math.min(x0, x1) - pad) / C),
    gz = Math.floor((Math.min(z0, z1) - pad) / C),
    W = Math.ceil((Math.max(x0, x1) + pad) / C) - gx,
    H = Math.ceil((Math.max(z0, z1) + pad) / C) - gz;
  if (W * H > 200000) return [];
  stepsFresh();
  // Points a quarter of a solid square in from the grid's lines, so a way never runs along the
  // very edge of something solid (stonebridgesolids.js's squares are a quarter step across).
  const o = LATTICE.off - C / 2,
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
    own = lists(n),
    { cost, pri, done, from } = own,
    /** @type {number[]} */ heap = [],
    est = (/** @type {number} */ k) => {
      const i = k % W,
        di = Math.abs(i - ti),
        dj = Math.abs((k - i) / W - tj);
      return di > dj ? di + 0.414 * dj : dj + 0.414 * di;
    },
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
          let m = i,
            pm = pri[last];
          if (l < heap.length && pri[heap[l]] < pm) pm = pri[heap[(m = l)]];
          if (r < heap.length && pri[heap[r]] < pm) m = r;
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
  let seen = 0;
  while (heap.length) {
    const k = pop();
    if (k === goal) break;
    if (done[k]) continue;
    done[k] = 1;
    const i = k % W,
      j = Math.floor(k / W);
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        const ni = i + di,
          nj = j + dj;
        if ((!di && !dj) || ni < 0 || nj < 0 || ni >= W || nj >= H) continue;
        const nk = nj * W + ni,
          c = cost[k] + (di && dj ? 1.414 : 1);
        if (done[nk] || c >= cost[nk]) continue;
        // (From where they stand, which is hardly ever a point of the lattice, it is worked out.)
        const open =
          k === start
            ? stepOpen(x0, z0, X(ni), Z(nj), !!di && !!dj)
            : latticeOpen(gx + i, gz + j, di, dj);
        if (!open) continue;
        cost[nk] = c;
        from[nk] = k;
        pri[nk] = c + est(nk);
        push(nk);
      }
    if (++seen % 32 === 0) yield 32;
  }
  spare.push(own);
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
    yield 20; // (a look along a whole street)
    if (next && clear(ax, az, next[0], next[1])) continue;
    out.push(pts[i]);
    [ax, az] = pts[i];
  }
  return out;
}
