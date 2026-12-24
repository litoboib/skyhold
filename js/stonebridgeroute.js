// Finding a way through Stonebridge from one point to another, round whatever stands between
// (js/stonebridgeblock.js says what does).

import { SOLIDS } from './stonebridgesolids.js';
import { SB } from './stonebridge.js';
import { heightAt } from './stonebridgeground.js';
import { blocked, clear } from './stonebridgeblock.js';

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
