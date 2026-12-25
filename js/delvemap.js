// Building a level of halls, part of the game's rules (docs/PORTING.md): rooms on a grid of spaces,
// corridors and doors between them, and what stands in the rooms. Exploring it: js/delve.js.
import { t } from './text.js';
import { DELVE, DUNGEON } from './dungeons.js';
import { raidRng } from './raid.js';
import { DCELL } from './delvewalk.js';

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
