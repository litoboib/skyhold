// Exploring a level at your own pace. The party goes only where you send it: the stick (js/stick.js)
// walks the leader with the others in formation. Champions hold their ground and strike only
// what comes within reach, unless you set them to engage or give them their own orders. The halls
// are dark: torches and the party's own light show the way, and rooms you have left stay dimly
// remembered. Doors open when a champion walks up to them; monsters cannot open them.
// The battle itself (damage, abilities, monsters) is js/raidfight.js.
import { formationSlots } from './tactics.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { CONSUMABLE } from './gear.js';
import { DELVE, DUNGEON } from './dungeons.js';
import { S, rand, save } from './core.js';
import { flag } from './platform.js';
import { newConsumable, stashAdd } from './inventory.js';
import { R, raidRng, rclamp, rdist, winPays } from './raid.js';
import { follow, trailStep } from './follow.js';
import { raidAggro, raidAlive, raidMoveTo, raidNearestGob, raidToast } from './raidfight.js';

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
  const deco = delveDeco(rooms, rnd);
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
// Cracks, moss, puddles and old bones on the dungeon floors (made with the layout).
function delveDeco(rooms, rnd) {
  const out = [];
  rooms.forEach(r => {
    const n = Math.round((r.w * r.h) / 14000) + 1;
    for (let i = 0; i < n; i++) {
      const x = r.x + 12 + rnd() * (r.w - 24),
        y = r.y + 16 + rnd() * (r.h - 28),
        k = rnd();
      if (k < 0.4) {
        const pts = [[x, y]];
        let a = rnd() * 7;
        for (let j = 0; j < 3 + Math.floor(rnd() * 3); j++) {
          a += (rnd() - 0.5) * 1.4;
          const [px, py] = pts[pts.length - 1];
          pts.push([px + Math.cos(a) * (6 + rnd() * 9), py + Math.sin(a) * (6 + rnd() * 9)]);
        }
        out.push({ k: 'crack', x, y, pts });
      } else if (k < 0.65) out.push({ k: 'moss', x, y, r: 6 + rnd() * 10 });
      else if (k < 0.82) out.push({ k: 'puddle', x, y, r: 7 + rnd() * 9 });
      else out.push({ k: 'bones', x, y, a: rnd() * 7 });
    }
  });
  return out;
}
export function delveInit() {
  if (R.mist) {
    // Reuse the route alone. Keep the trees off the gathering sites and the trail.
    const map = R.map,
      rnd = raidRng(713);
    map.houses = [];
    map.rubble = [];
    map.fires = [];
    map.trees = [];
    for (let i = 0; i < (map.divide ? 235 : 125); i++) {
      const x = rnd() * map.w,
        y = rnd() * map.h;
      const road = x >= map.divide ? map.eastRoad : map.road;
      const j = road.findIndex(p => p.y < y);
      const a = road[j > 0 ? j - 1 : road.length - 1],
        b = j > 0 ? road[j] : a;
      const trail = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
      if (
        (map.divide && Math.abs(y - 1290) < 65) ||
        Math.abs(x - trail) < 135 ||
        map.chests.some(c => rdist({ x, y }, c) < 100)
      )
        continue;
      map.trees.push({ x, y, s: 0.7 + rnd() * 0.55 });
    }
    map.trees.sort((a, b) => a.y - b.y);
  }
  R.ex = R.mode !== 'defense';
  // Dungeons play at normal speed (no 2× or 4×); only pausing is allowed.
  if (R.ex) R.speed = Math.min(R.speed, 1);
  // The balance sweeps play by themselves: the old march from room to room, every door open. Never
  // a trip: that party has a mind of its own (js/tripmind.js), which the march would not listen to.
  R.auto = !!flag('skyAuto') && !R.mist;
  if (!R.ex) return;
  const m = R.map,
    cols = Math.ceil(m.w / DCELL),
    rows = Math.ceil(m.h / DCELL);
  R.fog = { cols, rows, seen: new Uint8Array(cols * rows), vis: new Uint8Array(cols * rows), t: 0 };
  formParty(R.units);
  const start = m.start || { x: m.w / 2, y: m.h - 60 };
  R.units.forEach(u => {
    u.x = start.x + u.slot.side;
    u.y = start.y + u.slot.depth - 28;
  });
  R.lead = delveLeadPick();
  R.dest = null;
  R.dir = { x: 0, y: -1 };
  R.chests = [];
  R.haul = 0; // crystals in the chests opened so far
  R.units.forEach(u => (u.stance = R.auto ? 'engage' : 'hold'));
  if (R.auto) (m.doors || []).forEach(d => (d.open = true));
  delveSee();
  if (!R.auto) {
    raidToast(t('raid.exploreHint'));
    R.msgT = 6;
  }
}
// The champion you walk as in town leads the party, if they came along; else the tank. (list: of
// champions, or of those in a battle.)
export const leaderOf = list =>
  list.find(u => u.name === S.walker) || list.find(u => (u.beh || u.role) === 'tank') || list[0];
export const delveLeadPick = () => leaderOf(raidAlive()) || R.units[0];

// Someone living always leads.
export function delveLead() {
  if (R.lead && !R.lead.dead) return;
  const fell = R.lead;
  R.lead = delveLeadPick();
  R.lead.home = null;
  if (R.auto) return;
  // (One message for both: the second would hide that somebody died.)
  const now = t('raid.leadsNow', { name: R.lead.name });
  R.fellMsg = fell ? t('raid.fell', { name: fell.name }) + ' ' + now : now;
  raidToast(R.fellMsg);
}

// ---------- each step ----------
export function delveStep(dt) {
  const m = R.map,
    alive = raidAlive();
  if (!alive.length) return;
  if (alive.length !== R.formed) formParty(alive);
  delveLead();
  // Doors open as a champion walks up; the noise carries no further than the room behind.
  (m.doors || []).forEach(d => {
    if (d.open || !alive.some(u => rdist(u, d) < DELVE.door)) return;
    d.open = true;
    emit('sound', 'tap');
    R.fx.push({ k: 'puff', x: d.x, y: d.y, t: 0.5 });
  });
  (m.chests || []).forEach(c => {
    if (!c.open) {
      const near = alive.some(u => rdist(u, c) < DELVE.reach);
      if (!near) c.blocked = false;
      else if (!c.blocked) delveChest(c);
    }
  });
  // Monsters waking stop the march, so you choose what happens next.
  const fight = R.gobs.some(g => g.aggro && !g.dead);
  if (fight && !R.fightWas && R.dest && !R.auto && R.mode !== 'street') {
    R.dest = null;
    R.lead.home = null;
    raidToast(t('raid.ambush'));
  }
  R.fightWas = fight;
  if (!R.auto) trailStep(dt);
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
  if (m.lit) return void (F.vis.fill(1), F.seen.fill(1)); // (the street of js/openingstreet.js)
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
// Whether monster g is drawn: only where the party can see right now, and not before it has come (the
// next wave of a dungeon break). What is not drawn cannot be aimed at or hit.
export const delveShown = g => !(R.t < g.spawnAt) && (!R.ex || R.auto || delveVis(g));
import { gatherMist } from './mist.js';
import { byItself } from './tripmind.js';
function delveChest(c) {
  c.open = true;
  if (R.mist) {
    raidToast(gatherMist(R, c));
    if (!c.open) return;
    R.fx.push({ k: 'ring', x: c.x, y: c.y, r: 28, t: 0.7, col: '#b4ffd6' });
    emit('sound', 'win');
    return;
  }
  // The crystals are the town's once the battle is won (dungeonFinish in js/raid.js).
  const n = Math.floor(winPays(R.LS) * DELVE.chestShare),
    found = n ? [`◆${n}`] : [];
  R.haul += n;
  emit('loot', c, n);
  if (rand() < DELVE.chestItem) {
    const it = newConsumable();
    stashAdd(it);
    found.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  const got = found.join(' + ') || t('raid.chestEmpty');
  R.chests.push(got);
  raidToast(t('raid.chest', { got }));
  emit('sound', 'win');
  R.fx.push({ k: 'ring', x: c.x, y: c.y, r: 24, t: 0.7, col: '#ffd34d' });
  save();
}
export function delveLootLine(win) {
  return R.ex && R.chests && R.chests.length
    ? t(win ? 'raid.chests' : 'raid.chestsLost', { list: R.chests.join('; ') })
    : '';
}

// ---------- the party ----------
// Reassign only when the roster shrinks. No teleporting when someone falls.
function formParty(alive) {
  const slots = formationSlots(
    alive.map(u => u.c),
    R.plan.formation,
  );
  alive.forEach((u, i) => {
    u.slot = slots[i];
  });
  R.formed = alive.length;
}

// Rotate both axes around the current leader, even when a healer is leading.
// flip: -1 with left and right changed over; d: which way the formation looks (js/follow.js).
export function delveSlot(u, alive, flip = 1, d = R.dir) {
  const L = R.lead,
    f = L.slot.depth - u.slot.depth,
    s = (u.slot.side - L.slot.side) * flip;
  // Anchored where the leader stopped, so the formation stays put while the leader fights.
  // (Or where they fought before a Blink took them off alone.)
  const o = L.post || (!R.dest && L.home) || L,
    at = (ff, ss) => ({ x: o.x + d.x * ff - d.y * ss, y: o.y + d.y * ff + d.x * ss });
  // In a narrow passage fall into single file behind the leader.
  const index = alive.indexOf(u);
  const place = index < alive.indexOf(L) ? index + 1 : index;
  const tries = [at(f, s), at(-34 * place, 0), at(f, 0)];
  for (const p of tries) if (dWalk(p.x, p.y, true) && dClear(o, p)) return p;
  return { x: o.x, y: o.y };
}
// A champion without their own orders. Returns false to let the fighting code in raidStep take
// over: engaged champions anywhere, holding ones within their leash.
export function delveUnit(u, aggro, alive, fighting, dt) {
  const L = R.lead;
  u.tether = null;
  if (fighting)
    u.go = 0; // (js/follow.js: they set off afresh once it is over)
  else u.post = null;
  if (fighting && u.stance === 'engage' && !(u === L && R.dest)) return false;
  let home;
  if (u === L) {
    if (R.dest) {
      if (raidMoveTo(u, R.dest.x, R.dest.y, R.pace, dt)) {
        R.came = R.dest; // (there, not called off: a held thumb goes on, js/keys.js)
        R.dest = null;
      }
      u.home = null;
      u.state = 'lead';
      return true;
    }
    home = u.home || (u.home = { x: u.x, y: u.y });
  } else if (!fighting) {
    u.state = follow(u, alive, dt) ? 'march' : 'idle';
    return true;
  } else home = delveSlot(u, alive);
  const far = rdist(u, home);
  // (The spot they hold: in a fight they go no further from it than their leash, js/fightstand.js.)
  u.tether = fighting ? home : null;
  // On the move, keep up. Holding, a champion fights with their usual sense (the tank
  // protects, the wounded fall back, archers step away), but never strays past the leash.
  if (!fighting || (R.dest && !besides(R.dest)) || far > DELVE.leash) {
    if (far > 8) raidMoveTo(u, home.x, home.y, u.spd * (far > 80 ? 1.15 : 1), dt);
    u.state = far > 8 ? 'march' : fighting ? 'hold' : 'idle';
    return true;
  }
  return false;
}
/** Leader L got away from the fight in one leap, alone, from where they stood: the others fight on
 * round that spot, and a walk that was under way is over. */
export function leapt(L, from) {
  if (raidAggro().length) L.post ??= L.home || from;
  walkOver();
}
/** The leader's newest skill counts, not the walk they were on. (As if it had got there: a thumb or
 * key still held leads on, js/keys.js.) */
export function walkOver() {
  if (R.dest) R.came = R.dest;
  R.dest = null;
}
// Whether the leader's walk to p is only a step to the side in a fight, counted from where the walk
// began: the others then keep fighting, and the formation stays as it stands.
const besides = p =>
  raidAggro().length > 0 && !!R.lead.from && rdist(p, R.lead.from) <= DELVE.aside;
/** Whether the leader's next step, dx and dy from here, still is one to the side. */
export const asideNext = (dx, dy) =>
  raidAggro().length > 0 &&
  rdist({ x: R.lead.x + dx, y: R.lead.y + dy }, (R.dest && R.lead.from) || R.lead) <= DELVE.aside;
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
  if (!to) return raidToast(t('raid.noWay'));
  const L = R.lead;
  if (R.map.grid && !dPath(L, to.x, to.y)) return raidToast(t('raid.noWay'));
  // In the Mist the party acts by itself until the player steers it.
  if (R.mist) byItself(R, false);
  if (!R.dest) L.from = { x: L.x, y: L.y };
  R.dest = to;
  L.order = L.cast = null;
  R.pace = Math.min(...al.map(u => u.spd)) * 0.95;
  if (besides(to)) return;
  L.post = null;
  const dx = to.x - L.x,
    dy = to.y - L.y,
    d = Math.hypot(dx, dy);
  if (d > 20) R.dir = { x: dx / d, y: dy / d };
  // A new march calls everyone back from their own orders.
  al.forEach(u => {
    u.order = null;
    u.cast = null;
  });
}

// Nothing left to find: every monster down and every chest open.
export function delveDone() {
  return R.gobs.every(g => g.dead) && (R.map.chests || []).every(c => c.open);
}
