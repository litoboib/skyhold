// The halls' walkable grid, part of the game's rules (docs/PORTING.md): which cells are floor, whether
// the way between two spots is clear, the nearest floor to a spot, and walking round corners. For
// exploring (js/delve.js), the fight (js/raidfight.js) and everything that moves in a battle.
import { R, rclamp, rdist } from './raid.js';

export const DCELL = 30; // walkable grid cell, in level units
const DIRS8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

// ---------- the walkable grid ----------
function dCell(x, y) {
  const m = R.map,
    cell = m.walkCell ?? DCELL,
    c = Math.floor(x / cell),
    r = Math.floor(y / cell);
  return c < 0 || r < 0 || c >= m.cols || r >= m.rows ? -1 : r * m.cols + c;
}
// Champions walk through closed doors (they open them on the way); monsters cannot.
function dOpen(i, hero) {
  const m = R.map;
  if (i < 0 || !m.grid[i]) return false;
  const d = m.dcell[i];
  return d < 0 || hero || m.doors[d].open;
}
export function dWalk(x, y, hero) {
  return !R.map.grid || dOpen(dCell(x, y), hero);
}
// A clear line of sight (and of fire) from a to b. Closed doors block it.
export function dClear(a, b, short = 0) {
  const { grid, dcell, doors, cols, rows, walkCell: cell = DCELL } = R.map;
  if (!grid) return true;
  const d = rdist(a, b),
    n = Math.floor((d - short) / 12);
  // (dWalk at every step, written out: this is asked hundreds of times as the party looks around)
  for (let i = 1; i <= n; i++) {
    const t = (i * 12) / d,
      c = Math.floor((a.x + (b.x - a.x) * t) / cell),
      r = Math.floor((a.y + (b.y - a.y) * t) / cell);
    if (c < 0 || r < 0 || c >= cols || r >= rows || !grid[r * cols + c]) return false;
    const door = dcell[r * cols + c];
    if (door >= 0 && !doors[door].open) return false;
  }
  return true;
}
// The middle of the walkable cell nearest to (x, y), or null.
export function dSnap(x, y, hero = true) {
  // (The open town: a spot past its edge is the edge straight across from it; then, as in a hall,
  // one in a house is the nearest open ground.)
  if (!R.map.rooms) [x, y] = [rclamp(x, 20, R.map.w - 20), rclamp(y, 20, R.map.h - 20)];
  if (!R.map.grid) return { x, y };
  const m = R.map,
    cell = m.walkCell ?? DCELL,
    c0 = Math.floor(x / cell),
    r0 = Math.floor(y / cell);
  for (let rad = 0; rad < 5; rad++)
    for (let dr = -rad; dr <= rad; dr++)
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const c = c0 + dc,
          r = r0 + dr;
        if (c >= 0 && r >= 0 && c < m.cols && r < m.rows && dOpen(r * m.cols + c, hero))
          return rad ? { x: (c + 0.5) * cell, y: (r + 0.5) * cell } : { x, y };
      }
  return null;
}
// Shortest way through the grid (no cutting corners), as cell centres.
export function dPath(o, tx, ty) {
  const m = R.map,
    cell = m.walkCell ?? DCELL,
    C = m.cols,
    hero = !!o.c,
    s = dCell(o.x, o.y),
    end = dSnap(tx, ty, hero),
    e = end ? dCell(end.x, end.y) : -1;
  if (s < 0 || !end || e < 0) return null;
  const prev = new Int32Array(m.grid.length).fill(-1),
    q = [s];
  prev[s] = s;
  for (let h = 0; h < q.length && prev[e] < 0; h++) {
    const i = q[h],
      c = i % C,
      r = (i - c) / C;
    for (const [dc, dr] of DIRS8) {
      const nc = c + dc,
        nr = r + dr,
        j = nr * C + nc;
      if (nc < 0 || nr < 0 || nc >= C || nr >= m.rows || prev[j] >= 0 || !dOpen(j, hero)) continue;
      if (dc && dr && (!dOpen(r * C + nc, hero) || !dOpen(nr * C + c, hero))) continue;
      prev[j] = i;
      q.push(j);
    }
  }
  if (prev[e] < 0) return null;
  const pts = [{ x: end.x, y: end.y }];
  for (let i = prev[e]; i !== s; i = prev[i])
    pts.push({ x: ((i % C) + 0.5) * cell, y: (Math.floor(i / C) + 0.5) * cell });
  return pts.reverse();
}
// One step, sliding along walls instead of passing through them. A unit that was pushed into a
// wall or pillar (crowding, knockback) may always step, so it can walk back out.
function dStep(o, nx, ny) {
  const hero = !!o.c;
  if (dWalk(nx, ny, hero) || !dWalk(o.x, o.y, hero)) {
    o.x = nx;
    o.y = ny;
  } else if (dWalk(nx, o.y, hero)) o.x = nx;
  else if (dWalk(o.x, ny, hero)) o.y = ny;
}
// raidMoveTo for walled levels: straight when the way is clear, else along a path.
export function dMoveTo(o, tx, ty, spd, dt) {
  // In the open town a way that points past the edge ends at the edge: the walker goes straight to
  // it and stops, and is not sent round to some other open spot (halls have walls there instead).
  if (!R.map.rooms) [tx, ty] = [rclamp(tx, 20, R.map.w - 20), rclamp(ty, 20, R.map.h - 20)];
  const t = { x: tx, y: ty };
  let goal = t;
  if (!dClear(o, t)) {
    let p = o.pth;
    if (!p || Math.hypot(p.tx - tx, p.ty - ty) > 30 || R.t - p.t > 1.5 || !p.pts || !p.pts.length)
      p = o.pth = { tx, ty, t: R.t, pts: dPath(o, tx, ty) };
    if (!p.pts) return false;
    while (p.pts.length > 1 && (rdist(o, p.pts[0]) < 6 || dClear(o, p.pts[1]))) p.pts.shift();
    goal = p.pts[0];
  } else o.pth = null;
  const dx = goal.x - o.x,
    dy = goal.y - o.y,
    d = Math.hypot(dx, dy);
  if (goal === t && d < 2) return true;
  if (d < 0.01) return false;
  const s = Math.min(d, spd * dt);
  dStep(o, o.x + (dx / d) * s, o.y + (dy / d) * s);
  o.face = Math.atan2(dy, dx);
  return false;
}
