// Exploring a level at your own pace. The party goes only where you send it: the stick (js/stick.js)
// walks the leader with the others in formation. Champions hold their ground and strike only
// what comes within reach, unless you set them to engage or give them their own orders. The halls
// are dark: torches and the party's own light show the way, and rooms you have left stay dimly
// remembered. Doors open when a champion walks up to them; monsters cannot open them.
// The battle itself (damage, abilities, monsters) is js/raidfight.js.
import { t } from './text.js';
import { CONSUMABLE } from './gear.js';
import { DELVE, DUNGEON } from './dungeons.js';
import { S, rand, save } from './core.js';
import { newConsumable, stashAdd } from './inventory.js';
import { R, raidRng, rclamp, rdist } from './raid.js';
import { raidAlive, raidMoveTo, raidNearestGob, raidToast } from './raidfight.js';
import { fxDeco, fxDrawDeco } from './fx.js';
import { sfx } from './audio.js';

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
// Where each role stands in formation: ahead of (+) or behind (-) the party's centre.
const DFORM = { tank: 36, melee: 12, ranged: -52, healer: -74 };

// ---------- layout ----------
// Rooms on a grid of spaces (DELVE.slot), joined by corridors with a door at each room's
// entrance. The main way winds up from the entrance hall to the deepest chamber, turning left
// or right now and then; side branches of one or two rooms split off it and end in dead ends,
// each with a chest at the end, often guarded. Every edge sits on the walkable grid (DCELL), so
// the walkable cells match the drawn floor exactly.
export function delveMap(L, count) {
  const rnd = raidRng(1000 + L),
    per = Math.max(4, Math.round(DUNGEON.perRoom + DUNGEON.perRoomGrow * (L - 1))),
    n = Math.max(2, Math.round(count / per)),
    [SX, SY] = DELVE.slot,
    COLS = DELVE.cols,
    ROWS = n + 1,
    camps = [],
    rooms = [],
    halls = [],
    doors = [],
    chests = [],
    fires = [],
    pillars = [],
    rubble = [],
    stones = [];
  // 1. The plan, in spaces: the main way, then the side branches. A space is taken once.
  /** @type {{ c: number, r: number, kind: string, from: number }[]} */
  const plan = [],
    taken = new Set(),
    key = (c, r) => c + ',' + r,
    free = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS && !taken.has(key(c, r)),
    put = (c, r, kind, from) => {
      taken.add(key(c, r));
      plan.push({ c, r, kind, from });
      return plan.length - 1;
    };
  let at = put(Math.floor(rnd() * COLS), ROWS - 1, 'entry', -1),
    side = 0;
  for (let i = 0; i < n; i++) {
    const { c, r } = plan[at],
      ways = [
        [c - 1, r],
        [c + 1, r],
      ].filter(([x, y]) => free(x, y));
    // Up, unless a turn comes up (never more than DELVE.turns in a row). Up is always free:
    // the way never goes down, and there are as many rows as rooms.
    const turn = ways.length && side < DELVE.turns && rnd() < DELVE.turn,
      [x, y] = turn ? ways[Math.floor(rnd() * ways.length)] : [c, r - 1];
    side = turn ? side + 1 : 0;
    at = put(x, y, 'main', at);
  }
  const mains = plan.map((p, i) => i).filter(i => plan[i].kind === 'main');
  mains.slice(0, -1).forEach(i => {
    if (rnd() >= DELVE.side) return;
    let from = i;
    for (let d = 0; d < (rnd() < DELVE.deep ? 2 : 1); d++) {
      const { c, r } = plan[from],
        ways = [
          [c - 1, r],
          [c + 1, r],
          [c, r - 1],
          [c, r + 1],
        ].filter(([x, y]) => free(x, y));
      if (!ways.length) break;
      const [x, y] = ways[Math.floor(rnd() * ways.length)];
      from = put(x, y, 'side', from);
    }
  });
  // 2. Rooms, in level units. Only the spaces used count, with a margin all round.
  const M = 60,
    c0 = Math.min(...plan.map(p => p.c)),
    r0 = Math.min(...plan.map(p => p.r)),
    W = (Math.max(...plan.map(p => p.c)) - c0 + 1) * SX + 2 * M,
    size = { entry: DELVE.entry, main: DELVE.room, side: DELVE.sideRoom },
    box = plan.map(p => {
      const [w, h] = size[p.kind],
        cx = M + (p.c - c0) * SX + SX / 2,
        cy = M + (p.r - r0) * SY + SY / 2;
      return { x: cx - w / 2, y: cy - h / 2, w, h, cx, cy };
    }),
    // The level ends a cell below its lowest room (the camera's view stops there too).
    H = Math.max(...box.map(b => b.y + b.h)) + 30;
  // 3. A corridor and a door from each room to the one it leads on to.
  const link = (a, b) => {
    const A = box[a],
      B = box[b],
      door = { open: false, cells: /** @type {number[]} */ ([]) };
    if (A.cx === B.cx) {
      // Up or down: the door sits in the corridor just outside the room it opens into.
      const up = B.cy < A.cy,
        y0 = up ? B.y + B.h : A.y + A.h,
        y1 = up ? A.y : B.y;
      halls.push({ x: A.cx - 30, y: y0, w: 60, h: y1 - y0 });
      doors.push({ ...door, x: A.cx, y: up ? B.y + B.h + 15 : B.y - 15, vert: false });
    } else {
      const right = B.cx > A.cx,
        x0 = right ? A.x + A.w : B.x + B.w,
        x1 = right ? B.x : A.x;
      halls.push({ x: x0, y: A.cy - 30, w: x1 - x0, h: 60 });
      doors.push({ ...door, x: right ? B.x - 15 : B.x + B.w + 15, y: A.cy, vert: true });
    }
  };
  plan.forEach((p, i) => {
    const b = box[i],
      room = { x: b.x, y: b.y, w: b.w, h: b.h };
    if (p.kind === 'entry') room.entry = true;
    if (p.kind === 'side') room.side = true;
    rooms.push(room);
    if (p.from >= 0) {
      link(p.from, i);
      room.door = doors.length - 1; // the door into it
    }
  });
  // 4. What is in the rooms: monsters on the main way, torches, pillars, chests.
  const en = box[0];
  fires.push({ x: en.x + 50, y: en.y - 2, camp: -1, p: 1 });
  fires.push({ x: en.x + en.w - 50, y: en.y - 2, camp: -1, p: 4 });
  let left = count;
  mains.forEach((pi, i) => {
    const b = box[pi],
      k = Math.round(left / (n - i));
    left -= k;
    rooms[pi].camp = i;
    camps.push({
      name: i === n - 1 ? t('raid.deepest') : t('raid.chamber', { n: i + 1 }),
      x: b.cx,
      y: b.cy,
      n: k,
      i,
      freed: false,
      cheer: 0,
    });
    // Pillars stand near the corners: cover, and narrow ways round.
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sy]) =>
      pillars.push({
        x: b.cx + sx * (b.w / 2 - 60),
        y: b.cy + sy * (b.h / 2 - 60),
        r: 11 + rnd() * 3,
      }),
    );
    fires.push({ x: b.x + 60, y: b.y - 2, camp: -1, p: rnd() * 6 });
    fires.push({ x: b.x + b.w - 60, y: b.y - 2, camp: -1, p: rnd() * 6 });
    if (i === n - 1) chests.push({ x: b.cx, y: b.y + 40, open: false });
  });
  // Side rooms: a torch each; the last room of each branch holds a chest, often guarded.
  plan.forEach((p, i) => {
    if (p.kind !== 'side') return;
    const b = box[i];
    fires.push({ x: b.cx, y: b.y - 2, camp: -1, p: rnd() * 6 });
    if (plan.some(q => q.from === i)) return;
    chests.push({ x: b.cx + 40, y: b.cy, open: false });
    if (rnd() < DELVE.sideGuard)
      camps.push({
        name: t('raid.side'),
        x: b.cx,
        y: b.cy,
        n: DELVE.sideMon,
        i: camps.length,
        side: true,
        freed: false,
        cheer: 0,
      });
  });
  const deco = fxDeco(rooms, rnd);
  // Bones, broken stone and worn flags for the eye.
  rooms.concat(halls).forEach(r => {
    const m = Math.round((r.w * r.h) / 9000);
    for (let j = 0; j < m; j++) {
      stones.push({ x: r.x + rnd() * r.w, y: r.y + rnd() * r.h, s: 8 + rnd() * 16, d: rnd() });
      if (rnd() < 0.5)
        rubble.push({
          x: r.x + 8 + rnd() * (r.w - 16),
          y: r.y + 8 + rnd() * (r.h - 16),
          s: 2 + rnd() * 4,
        });
    }
  });
  // No torch where a corridor meets the wall.
  const lit = fires.filter(
    f =>
      !halls.some(h => f.x > h.x - 10 && f.x < h.x + h.w + 10 && f.y > h.y - 24 && f.y < h.y + h.h),
  );
  const cols = Math.ceil(W / DCELL),
    rows = Math.ceil(H / DCELL),
    grid = new Uint8Array(cols * rows),
    dcell = new Int16Array(cols * rows).fill(-1);
  rooms.concat(halls).forEach(r => {
    for (let y = r.y; y < r.y + r.h; y += DCELL)
      for (let x = r.x; x < r.x + r.w; x += DCELL)
        grid[Math.floor(y / DCELL) * cols + Math.floor(x / DCELL)] = 1;
  });
  pillars.forEach(p => (grid[Math.floor(p.y / DCELL) * cols + Math.floor(p.x / DCELL)] = 0));
  doors.forEach((d, i) => {
    const cells = d.vert
      ? [
          [d.x, d.y - 15],
          [d.x, d.y + 15],
        ]
      : [
          [d.x - 15, d.y],
          [d.x + 15, d.y],
        ];
    cells.forEach(([x, y]) => {
      const c = Math.floor(y / DCELL) * cols + Math.floor(x / DCELL);
      dcell[c] = i;
      d.cells.push(c);
    });
  });
  return {
    w: W,
    h: H,
    theme: 'dungeon',
    camps,
    road: [],
    rooms,
    halls,
    doors,
    chests,
    pillars,
    houses: [],
    fires: lit,
    rubble,
    stones,
    deco,
    patches: [],
    grid,
    dcell,
    cols,
    rows,
    start: { x: en.cx, y: en.cy + 30 },
  };
}

// ---------- the walkable grid ----------
function dCell(x, y) {
  const m = R.map,
    c = Math.floor(x / DCELL),
    r = Math.floor(y / DCELL);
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
  if (!R.map.grid) return true;
  const d = rdist(a, b),
    n = Math.floor((d - short) / 12);
  for (let i = 1; i <= n; i++) {
    const t = (i * 12) / d;
    if (!dWalk(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}
// The middle of the walkable cell nearest to (x, y), or null.
export function dSnap(x, y, hero = true) {
  if (!R.map.grid) return { x: rclamp(x, 20, R.map.w - 20), y: rclamp(y, 20, R.map.h - 20) };
  const m = R.map,
    c0 = Math.floor(x / DCELL),
    r0 = Math.floor(y / DCELL);
  for (let rad = 0; rad < 5; rad++)
    for (let dr = -rad; dr <= rad; dr++)
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        const c = c0 + dc,
          r = r0 + dr;
        if (c >= 0 && r >= 0 && c < m.cols && r < m.rows && dOpen(r * m.cols + c, hero))
          return rad ? { x: (c + 0.5) * DCELL, y: (r + 0.5) * DCELL } : { x, y };
      }
  return null;
}
// Shortest way through the grid (no cutting corners), as cell centres.
function dPath(o, tx, ty) {
  const m = R.map,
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
    pts.push({ x: ((i % C) + 0.5) * DCELL, y: (Math.floor(i / C) + 0.5) * DCELL });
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

// ---------- setting out ----------
export function delveInit() {
  R.ex = R.mode !== 'defense';
  // The balance sweeps play by themselves: the old march from room to room, every door open.
  R.auto = !!window.skyAuto;
  if (!R.ex) return;
  const m = R.map,
    cols = Math.ceil(m.w / DCELL),
    rows = Math.ceil(m.h / DCELL);
  R.fog = { cols, rows, seen: new Uint8Array(cols * rows), vis: new Uint8Array(cols * rows), t: 0 };
  R.lead = delveLeadPick();
  R.dest = null;
  R.dir = { x: 0, y: -1 };
  R.chests = [];
  R.units.forEach(u => (u.stance = R.auto ? 'engage' : 'hold'));
  if (R.auto) (m.doors || []).forEach(d => (d.open = true));
  delveSee();
  if (!R.auto) {
    raidToast(t('raid.exploreHint'));
    R.msgT = 6;
  }
}
// The champion you walk as in town leads the party, if they came along; else the tank.
export function delveLeadPick() {
  const al = raidAlive();
  return al.find(u => u.name === S.walker) || al.find(u => u.beh === 'tank') || al[0] || R.units[0];
}

// ---------- each step ----------
export function delveStep(dt) {
  const m = R.map,
    alive = raidAlive();
  if (!alive.length) return;
  if (!R.lead || R.lead.dead) {
    R.lead = delveLeadPick();
    R.lead.home = null;
    if (!R.auto) raidToast(t('raid.leadsNow', { name: R.lead.name }));
  }
  // Doors open as a champion walks up; the noise carries no further than the room behind.
  (m.doors || []).forEach(d => {
    if (d.open || !alive.some(u => rdist(u, d) < DELVE.door)) return;
    d.open = true;
    sfx('tap');
    R.fx.push({ k: 'puff', x: d.x, y: d.y, t: 0.5 });
  });
  (m.chests || []).forEach(c => {
    if (!c.open && alive.some(u => rdist(u, c) < DELVE.reach)) delveChest(c);
  });
  // Monsters waking stop the march, so you choose what happens next.
  const fight = R.gobs.some(g => g.aggro && !g.dead);
  if (fight && !R.fightWas && R.dest && !R.auto) {
    R.dest = null;
    R.lead.home = null;
    raidToast('Ambush! The party halts.');
  }
  R.fightWas = fight;
  R.fog.t -= dt;
  if (R.fog.t <= 0) {
    R.fog.t = 0.2;
    delveSee();
  }
}
// Mark what the party can see now, and remember it.
function delveSee() {
  const F = R.fog,
    m = R.map,
    rad = m.grid ? DELVE.sight : DELVE.sight * 1.3,
    n = Math.ceil(rad / DCELL);
  F.vis.fill(0);
  raidAlive().forEach(u => {
    const c0 = Math.floor(u.x / DCELL),
      r0 = Math.floor(u.y / DCELL);
    for (let r = Math.max(0, r0 - n); r <= Math.min(F.rows - 1, r0 + n); r++)
      for (let c = Math.max(0, c0 - n); c <= Math.min(F.cols - 1, c0 + n); c++) {
        const i = r * F.cols + c;
        if (F.vis[i]) continue;
        const p = { x: (c + 0.5) * DCELL, y: (r + 0.5) * DCELL };
        // The first layer of wall counts as seen, so rooms show their edges.
        if (rdist(u, p) <= rad && dClear(u, p, 20)) F.vis[i] = F.seen[i] = 1;
      }
  });
}
export const delveVis = o => {
  const F = R.fog,
    c = Math.floor(o.x / DCELL),
    r = Math.floor(o.y / DCELL);
  return c >= 0 && r >= 0 && c < F.cols && r < F.rows && !!F.vis[r * F.cols + c];
};
export const delveSeen = o => {
  const F = R.fog,
    c = Math.floor(o.x / DCELL),
    r = Math.floor(o.y / DCELL);
  return c >= 0 && r >= 0 && c < F.cols && r < F.rows && !!F.seen[r * F.cols + c];
};
// Whether monster g is drawn: only where the party can see right now.
export const delveShown = g => !R.ex || R.auto || delveVis(g);
function delveChest(c) {
  c.open = true;
  const L = R.LS,
    gold = Math.round(DELVE.chestGold[0] + DELVE.chestGold[1] * L);
  S.res.gold += gold;
  let got = `🪙${gold}`;
  if (rand() < DELVE.chestItem) {
    const it = newConsumable();
    stashAdd(it);
    got += ` and ${CONSUMABLE[it.k].e} ${CONSUMABLE[it.k].n}`;
  }
  R.chests.push(got);
  raidToast(t('raid.chest', { got }));
  sfx('win');
  R.fx.push({ k: 'ring', x: c.x, y: c.y, r: 24, t: 0.7, col: '#ffd34d' });
  save();
}
export function delveLootLine() {
  return R.ex && R.chests && R.chests.length
    ? `Chests opened: ${R.chests.join('; ')} (gold to the treasury, items to the stash).`
    : '';
}

// ---------- the party ----------
// Where u stands in formation around the leader, facing the way the party last went.
function delveSlot(u) {
  const L = R.lead,
    d = R.dir,
    rest = raidAlive().filter(o => o !== L),
    same = rest.filter(o => o.beh === u.beh),
    k = same.indexOf(u),
    f = DFORM[u.beh] - DFORM[L.beh];
  let s = (k - (same.length - 1) / 2) * 40;
  if (Math.abs(f) < 22 && Math.abs(s) < 22) s = k % 2 ? -40 : 40;
  // Anchored where the leader stopped, so the formation stays put while the leader fights.
  const o = (!R.dest && L.home) || L,
    at = (ff, ss) => ({ x: o.x + d.x * ff - d.y * ss, y: o.y + d.y * ff + d.x * ss });
  const tries = [at(f, s), at(f, 0), at(-34 * (rest.indexOf(u) + 1), 0)];
  for (const p of tries) if (dWalk(p.x, p.y, true) && dClear(o, p)) return p;
  return { x: o.x, y: o.y };
}
// A champion without their own orders. Returns false to let the fighting code in raidStep take
// over: engaged champions anywhere, holding ones within their leash.
export function delveUnit(u, aggro, alive, fighting, dt) {
  const L = R.lead;
  if (fighting && u.stance === 'engage' && !(u === L && R.dest)) return false;
  let home;
  if (u === L) {
    if (R.dest) {
      if (raidMoveTo(u, R.dest.x, R.dest.y, R.pace, dt)) R.dest = null;
      u.home = null;
      u.state = 'lead';
      return true;
    }
    home = u.home || (u.home = { x: u.x, y: u.y });
  } else home = delveSlot(u);
  const far = rdist(u, home);
  // On the move, keep up. Holding, a champion fights with their usual sense (the tank
  // protects, the wounded fall back, archers step away), but never strays past the leash.
  if (!fighting || R.dest || far > DELVE.leash) {
    if (far > 8) raidMoveTo(u, home.x, home.y, u.spd * (far > 80 ? 1.15 : 1), dt);
    u.state = far > 8 ? 'march' : fighting ? 'hold' : 'idle';
    return true;
  }
  return false;
}
// A tap on the ground with no champion selected: the whole party acts.
// things: only monsters, chests and doors answer (a tap on the map); else open ground leads the
// party there too (the stick and the arrow keys). 'use': the nearby button's chest or door,
// never a monster standing by it.
export function delveTap(x, y, things = /** @type {boolean | 'use'} */ (false)) {
  const p = { x, y },
    al = raidAlive(),
    g =
      things !== 'use' &&
      raidNearestGob(
        p,
        R.gobs.filter(o => !o.dead && R.t >= o.spawnAt && delveShown(o)),
        26,
      );
  if (g) {
    // Everyone turns on one monster: fighters close in, the rest fire from range.
    al.forEach(u => {
      u.order = { k: 'attack', g };
      u.tag = t('raid.tag.focus');
      u.tagT = 1;
    });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 18, t: 0.5, col: '#ff6e5a' });
    return raidToast(t('raid.focusAll'));
  }
  const ch = (R.map.chests || []).find(c => !c.open && rdist(c, p) < 30 && delveSeen(c)),
    dr = (R.map.doors || []).find(d => !d.open && rdist(d, p) < 36 && delveSeen(d)),
    to = dSnap((ch || dr || p).x, (ch || dr || p).y, true);
  if (things && !ch && !dr) return;
  if (!to) return raidToast('There is no way there');
  const L = R.lead;
  if (R.map.grid && !dPath(L, to.x, to.y)) return raidToast('There is no way there');
  R.dest = to;
  const dx = to.x - L.x,
    dy = to.y - L.y,
    d = Math.hypot(dx, dy);
  if (d > 20) R.dir = { x: dx / d, y: dy / d };
  // A new march calls everyone back from their own orders.
  al.forEach(u => {
    u.order = null;
    u.cast = null;
  });
  R.pace = Math.min(...al.map(u => u.spd)) * 0.95;
  R.fx.push({ k: 'ring', x: to.x, y: to.y, r: 14, t: 0.5, col: '#ffe9a8' });
}

// ---------- drawing ----------
// Stone halls: walls, flagstones and the light falling across them.
export function delveFloor(x, ox, oy, vw, vh) {
  const m = R.map,
    rects = m.rooms.concat(m.halls),
    inView = r =>
      r.x < ox + vw + 20 && r.x + r.w > ox - 20 && r.y < oy + vh + 20 && r.y + r.h > oy - 20;
  x.fillStyle = '#0b0a09';
  x.fillRect(ox, oy, vw, vh);
  // Rough rock around the halls.
  x.fillStyle = '#2b2622';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 14, r.y - 22, r.w + 28, r.h + 34));
  // The top of each wall catches the light.
  x.fillStyle = '#4d463f';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 14, r.y - 22, r.w + 28, 9));
  x.fillStyle = '#3a342e';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 6, r.y - 13, r.w + 12, 13));
  // Courses of brick in the wall's face.
  x.strokeStyle = 'rgba(0,0,0,.35)';
  x.lineWidth = 1;
  x.beginPath();
  rects.forEach(r => {
    if (!inView(r)) return;
    x.moveTo(r.x - 6, r.y - 6.5);
    x.lineTo(r.x + r.w + 6, r.y - 6.5);
    for (let xx = r.x - 6; xx < r.x + r.w + 6; xx += 14) {
      x.moveTo(xx, r.y - 13);
      x.lineTo(xx, r.y - 6.5);
      x.moveTo(xx + 7, r.y - 6.5);
      x.lineTo(xx + 7, r.y);
    }
  });
  x.stroke();
  rects.forEach(r => {
    if (!inView(r)) return;
    x.fillStyle = r.side
      ? '#3a3029'
      : r.entry
        ? '#3b3733'
        : r.camp !== undefined
          ? '#403a33'
          : '#36312c';
    x.fillRect(r.x, r.y, r.w, r.h);
  });
  // Worn and broken flags.
  m.stones.forEach(s => {
    if (s.x < ox - 20 || s.x > ox + vw + 20 || s.y < oy - 20 || s.y > oy + vh + 20) return;
    x.fillStyle = s.d < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(120,108,92,.13)';
    x.fillRect(s.x - s.s / 2, s.y - s.s / 3, s.s, (s.s * 2) / 3);
  });
  // Flagstone joints, staggered like laid stone.
  x.strokeStyle = 'rgba(0,0,0,.3)';
  x.lineWidth = 1.2;
  x.beginPath();
  rects.forEach(r => {
    if (!inView(r)) return;
    for (let y = r.y; y < r.y + r.h; y += DCELL) {
      x.moveTo(r.x, y);
      x.lineTo(r.x + r.w, y);
      const off = (Math.floor(y / DCELL) % 2) * (DCELL / 2);
      for (let xx = r.x + off; xx < r.x + r.w; xx += DCELL) {
        x.moveTo(xx, y);
        x.lineTo(xx, Math.min(y + DCELL, r.y + r.h));
      }
    }
  });
  x.stroke();
  fxDrawDeco(x, m.deco, ox, oy, vw, vh);
  // Shadow under the top wall.
  rects.forEach(r => {
    if (!inView(r)) return;
    const g = x.createLinearGradient(0, r.y, 0, r.y + 16);
    g.addColorStop(0, 'rgba(0,0,0,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(r.x, r.y, r.w, 16);
  });
  // Stairs up to the portal in the entrance hall.
  const en = m.rooms[0];
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 2 ? '#57514a' : '#625b53';
    x.fillRect(en.x + en.w / 2 - 50, en.y + en.h - 10 - i * 9, 100, 9);
  }
}
// Doors and chests.
export function delveProps(x, vis) {
  const m = R.map;
  (m.doors || []).forEach(d => {
    if (!vis(d.x, d.y, 50) || !delveSeen(d)) return;
    x.save();
    x.translate(d.x, d.y);
    if (d.vert) x.rotate(Math.PI / 2);
    if (d.open) {
      // Swung back against the walls.
      x.fillStyle = '#4a3220';
      x.fillRect(-34, -12, 6, 20);
      x.fillRect(28, -12, 6, 20);
    } else {
      x.fillStyle = '#2a1c12';
      x.fillRect(-32, -9, 64, 18);
      x.fillStyle = '#6b4a2b';
      x.fillRect(-30, -7, 60, 14);
      x.strokeStyle = '#4a3220';
      x.lineWidth = 1.5;
      x.beginPath();
      for (let i = -20; i <= 20; i += 10) {
        x.moveTo(i, -7);
        x.lineTo(i, 7);
      }
      x.stroke();
      x.fillStyle = '#2d2d33';
      x.fillRect(-30, -4, 60, 2.5);
      x.fillRect(-30, 2, 60, 2.5);
      x.fillStyle = '#c9a227';
      x.beginPath();
      x.arc(6, 0, 2, 0, 7);
      x.fill();
    }
    x.restore();
  });
  (m.chests || []).forEach(c => {
    if (!vis(c.x, c.y, 30) || !delveSeen(c)) return;
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.ellipse(c.x, c.y + 8, 14, 4, 0, 0, 7);
    x.fill();
    x.fillStyle = '#6e4826';
    x.fillRect(c.x - 12, c.y - 4, 24, 12);
    x.fillStyle = '#c9a227';
    x.fillRect(c.x - 12, c.y - 1, 24, 2);
    if (c.open) {
      x.fillStyle = '#4a2f18';
      x.fillRect(c.x - 12, c.y - 14, 24, 8);
    } else {
      x.fillStyle = '#8a5c31';
      x.fillRect(c.x - 12, c.y - 10, 24, 7);
      x.fillStyle = '#c9a227';
      x.fillRect(c.x - 2, c.y - 6, 4, 5);
      // A glint, so a chest is easy to spot.
      const tw = (Math.sin(R.t * 3 + c.x) + 1) / 2;
      x.fillStyle = `rgba(255,236,160,${0.25 + tw * 0.5})`;
      x.beginPath();
      x.arc(c.x + 8, c.y - 9, 1.5 + tw * 1.5, 0, 7);
      x.fill();
    }
  });
}
// Where the party is headed, and a mark over the leader.
export function delveMarks(x) {
  const L = R.lead;
  if (R.dest) {
    const { x: tx, y: ty } = R.dest;
    x.fillStyle = '#ffe9a8';
    x.fillRect(tx - 1, ty - 14, 2, 14);
    x.beginPath();
    x.moveTo(tx + 1, ty - 14);
    x.lineTo(tx + 10, ty - 10);
    x.lineTo(tx + 1, ty - 6);
    x.fill();
  }
  if (L && !L.dead) {
    x.fillStyle = '#ffd34d';
    x.beginPath();
    x.moveTo(L.x, L.y - 25);
    x.lineTo(L.x - 5, L.y - 33);
    x.lineTo(L.x + 5, L.y - 33);
    x.fill();
  }
}
// Darkness over everything the party cannot see; torches and the party carry light.
export function delveDark(x, cv, ox, oy, sc, vw, vh) {
  const F = R.fog,
    m = R.map,
    dun = !!m.grid,
    [un, mem] = dun ? DELVE.dark : DELVE.townDark,
    dk = R.dk || (R.dk = document.createElement('canvas'));
  if (dk.width !== cv.width || dk.height !== cv.height) {
    dk.width = cv.width;
    dk.height = cv.height;
  }
  const d = dk.getContext('2d'),
    c0 = Math.max(0, Math.floor(ox / DCELL)),
    c1 = Math.min(F.cols - 1, Math.floor((ox + vw) / DCELL)),
    r0 = Math.max(0, Math.floor(oy / DCELL)),
    r1 = Math.min(F.rows - 1, Math.floor((oy + vh) / DCELL)),
    shade = dun ? '4,3,6' : '12,12,20',
    cells = want => {
      d.beginPath();
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++)
          if (!!F.seen[r * F.cols + c] === want)
            d.rect(c * DCELL, r * DCELL, DCELL + 0.5, DCELL + 0.5);
    };
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, dk.width, dk.height);
  d.fillStyle = `rgba(${shade},${mem})`;
  d.fillRect(0, 0, dk.width, dk.height);
  d.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  d.globalCompositeOperation = 'destination-out';
  const light = (lx, ly, r) => {
    if (lx < ox - r || lx > ox + vw + r || ly < oy - r || ly > oy + vh + r) return;
    const g = d.createRadialGradient(lx, ly, r * 0.3, lx, ly, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.beginPath();
    d.arc(lx, ly, r, 0, 7);
    d.fill();
  };
  const fl = 1 + Math.sin(R.t * 7) * 0.03;
  raidAlive().forEach(u => light(u.x, u.y, DELVE.light * fl * (dun ? 1 : 1.4)));
  // Spells and arrows light their way through the dark.
  R.fx.forEach(f => {
    if (f.k === 'bolt' || f.k === 'beam') light(f.x2, f.y2, 70);
    else if (f.k === 'heal' || f.k === 'puff') light(f.x, f.y, 45);
  });
  m.fires.forEach(f => {
    if (delveSeen(f) || delveSeen({ x: f.x, y: f.y + 20 }))
      light(f.x, f.y + 10, DELVE.torch * (1 + Math.sin(R.t * 9 + f.p) * 0.05));
  });
  // Never-seen ground stays dark, whatever light falls near it.
  d.globalCompositeOperation = 'source-over';
  d.fillStyle = `rgba(${shade},${un})`;
  cells(false);
  d.fill();
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(dk, 0, 0);
  // Warm torchlight on top of the dark.
  x.globalCompositeOperation = 'lighter';
  x.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  if (dun)
    m.fires.forEach(f => {
      if (!delveSeen({ x: f.x, y: f.y + 20 }) || f.x < ox - 90 || f.x > ox + vw + 90) return;
      const g = x.createRadialGradient(f.x, f.y + 10, 4, f.x, f.y + 10, 90);
      g.addColorStop(0, 'rgba(120,60,10,.35)');
      g.addColorStop(1, 'rgba(120,60,10,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(f.x, f.y + 10, 90, 0, 7);
      x.fill();
    });
  x.restore();
}
// Nothing left to find: every monster down and every chest open.
export function delveDone() {
  return R.gobs.every(g => g.dead) && (R.map.chests || []).every(c => c.open);
}
