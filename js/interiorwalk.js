// Walking inside a building: what blocks the way, the path round the furniture, and where the
// people inside head for next.

import { vpick } from './core.js';
import { IW, IH, IWALL, IG } from './interiorroom.js';
import { IN } from './interior.js';

// Where a champion stands to use prop q: just below it, or on it when it can be walked over.
export const iSpot = (q, spread) => {
  const x = q.x + q.w / 2 + (spread ? (Math.random() - 0.5) * Math.max(0, q.w - 24) : 0);
  return q.solid === false ? { x, y: q.y + q.h / 2 } : { x, y: Math.min(IH - 16, q.y + q.h + 16) };
};
export function iBlocked(x, y) {
  if (x < 14 || x > IW - 14 || y < IWALL || y > IH - 8) return true;
  return IN.room.props.some(
    q =>
      q.solid !== false && x > q.x - 10 && x < q.x + q.w + 10 && y > q.y - 8 && y < q.y + q.h + 8,
  );
}
// Grid path from a to b around furniture (breadth-first); a list of points to walk through.
export function iPath(a, b) {
  const cw = Math.floor(IW / IG),
    ch = Math.floor(IH / IG),
    cell = (x, y) => [
      Math.max(0, Math.min(cw - 1, Math.floor(x / IG))),
      Math.max(0, Math.min(ch - 1, Math.floor(y / IG))),
    ],
    free = (i, j) => !iBlocked(i * IG + IG / 2, j * IG + IG / 2);
  const [si, sj] = cell(a.x, a.y);
  let [ti, tj] = cell(b.x, b.y);
  if (!free(ti, tj)) {
    // Walk to the nearest free cell instead.
    /** @type {number[] | null} */
    let best = null;
    for (let r = 1; r < 6 && !best; r++)
      for (let di = -r; di <= r; di++)
        for (let dj = -r; dj <= r; dj++)
          if (!best && free(ti + di, tj + dj) && ti + di >= 0 && tj + dj >= 0)
            best = [ti + di, tj + dj];
    if (!best) return [];
    [ti, tj] = best;
  }
  const prev = new Map(),
    key = (i, j) => i * 100 + j,
    q = [[si, sj]];
  prev.set(key(si, sj), null);
  while (q.length) {
    const [i, j] = /** @type {number[]} */ (q.shift());
    if (i === ti && j === tj) break;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const ni = i + di,
        nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cw || nj >= ch || prev.has(key(ni, nj)) || !free(ni, nj))
        continue;
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue; // no corner cutting
      prev.set(key(ni, nj), [i, j]);
      q.push([ni, nj]);
    }
  }
  if (!prev.has(key(ti, tj))) return [];
  const pts = [];
  for (let c = [ti, tj]; c; c = prev.get(key(c[0], c[1])))
    pts.unshift({ x: c[0] * IG + IG / 2, y: c[1] * IG + IG / 2 });
  pts.shift();
  if (pts.length && !iBlocked(b.x, b.y)) pts[pts.length - 1] = { x: b.x, y: b.y };
  return pts;
}
export function iGo(m, pt) {
  m.path = iPath(m, pt);
  m.wait = 0;
}
// Picks the next place an occupant heads for, by why they are here.
export function furnitureFor(m, props) {
  const choices = props.filter(q => q[m.r]);
  if (m.r !== 'rest') return choices;
  const activity = m.c?.life?.activity;
  const preferred = props.filter(q =>
    activity === 'Eating'
      ? /table/i.test(q.n)
      : activity === 'Sleeping' || activity === 'Resting'
        ? /cot|bed|couch/i.test(q.n)
        : false,
  );
  return preferred.length ? preferred : choices;
}
export function iWander(m) {
  const ps = furnitureFor(m, IN.room.props),
    q = ps.length && Math.random() < 0.8 ? vpick(ps) : null;
  let pt = q ? iSpot(q, 1) : null;
  m.atFurniture = pt ? q.n : null;
  for (let t = 0; !pt && t < 20; t++) {
    const x = 30 + Math.random() * (IW - 60),
      y = IWALL + 20 + Math.random() * (IH - IWALL - 60);
    if (!iBlocked(x, y)) pt = { x, y };
  }
  if (pt) iGo(m, pt);
}
