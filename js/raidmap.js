// The ground a battle is fought on, part of the game's rules (docs/PORTING.md): the goblin town's
// streets and camps, a deeper level's map, and where the packs of monsters stand. A town's defense
// has its own (js/raiddefense.js); stone halls are built by js/delvemap.js.
import { RAID } from './dungeons.js';
import { raidRng, rclamp } from './raid.js';
import { mon } from './combat.js';
import { delveMap } from './delvemap.js';
import { rand } from './core.js';
import { townWalls } from './townwalls.js';

// ---------- town layout ----------
function raidMap() {
  const rnd2 = raidRng(7331),
    W = RAID.w,
    H = RAID.h;
  const camps = RAID.camps.map((k, i) => ({ ...k, i, freed: false, cheer: 0 }));
  const road = [{ x: W / 2, y: H + 40 }].concat(camps.map(k => ({ x: k.x, y: k.y })));
  const houses = [],
    fires = [],
    rubble = [],
    patches = [];
  camps.forEach(k => {
    const n = 3 + Math.floor(rnd2() * 2);
    for (let j = 0; j < n; j++) {
      const side = j % 2 ? 1 : -1,
        hx = rclamp(k.x + side * (120 + rnd2() * 110), 60, W - 60),
        hy = k.y + (rnd2() - 0.5) * 220,
        w = 70 + rnd2() * 50,
        h = 55 + rnd2() * 40;
      houses.push({ x: hx, y: hy, w, h, rot: (rnd2() - 0.5) * 0.3, camp: k.i, br: rnd2() });
      for (let f = 0; f < 2; f++)
        fires.push({
          x: hx + (rnd2() - 0.5) * w * 0.7,
          y: hy + (rnd2() - 0.5) * h * 0.7,
          camp: k.i,
          p: rnd2() * 6,
        });
      for (let r = 0; r < 10; r++)
        rubble.push({
          x: hx + (rnd2() - 0.5) * w * 1.6,
          y: hy + (rnd2() - 0.5) * h * 1.6,
          s: 2 + rnd2() * 4,
        });
    }
  });
  for (let i = 0; i < 90; i++)
    patches.push({ x: rnd2() * W, y: rnd2() * H, r: 30 + rnd2() * 70, d: rnd2() });
  // Valuables the goblins hoarded in a few of the ruins.
  const chests = houses
    .filter((h, i) => i % 5 === 2)
    .map(h => ({ x: rclamp(h.x, 40, W - 40), y: h.y + h.h / 2 + 16, open: false }));
  return { camps, road, houses, fires, rubble, patches, chests };
}

// The map of dungeon level L, the same every time: the open town, or rooms, corridors, doors and
// side rooms (delveMap in js/delve.js).
export const levelMap = (/** @type {number} */ L) =>
  L === RAID.level
    ? townWalls({ ...raidMap(), w: RAID.w, h: RAID.h, theme: 'town' })
    : delveMap(L, mon(L).count);

// How camp k's monsters split into packs: random sizes from RAID.packMin to RAID.packMax
// (the boss, or a mini boss, stands alone), so a room may hold a lone monster, a pair and a big group.
export function packSizes(k) {
  const sizes = [];
  for (let left = k.n - (k.boss || k.mini ? 1 : 0); left > 0;) {
    const s = Math.min(left, RAID.packMin + Math.floor(rand() * (RAID.packMax - RAID.packMin + 1)));
    sizes.push(s);
    left -= s;
  }
  return sizes;
}

// Where the packs of camp k stand: n spots spread over its room (or around the camp in the
// open town), at least RAID.packGap apart and clear of walls.
export function packSpots(map, k, n) {
  const room =
      map.rooms &&
      map.rooms.find(
        r =>
          r.camp === k.i ||
          (r.side && r.x < k.x && k.x < r.x + r.w && r.y < k.y && k.y < r.y + r.h),
      ),
    open = (x, y) => {
      if (!map.grid) return true;
      const c = Math.floor(x / 30),
        r = Math.floor(y / 30);
      return !!map.grid[r * map.cols + c];
    },
    spots = [];
  for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
    const p = room
      ? { x: room.x + 50 + rand() * (room.w - 100), y: room.y + 50 + rand() * (room.h - 100) }
      : (a => ({
          x: k.x + Math.cos(a) * (40 + rand() * RAID.packSpread),
          y: k.y + Math.sin(a) * (40 + rand() * RAID.packSpread),
        }))(rand() * Math.PI * 2);
    // Late tries take any open spot, so a crowded room still fits everyone.
    if (
      !open(p.x, p.y) ||
      map.gates?.some(q => Math.hypot(q.x - p.x, q.y - p.y) < RAID.aggroR + 80) ||
      (tries < 150 && spots.some(q => Math.hypot(q.x - p.x, q.y - p.y) < RAID.packGap))
    )
      continue;
    spots.push(p);
    i++;
  }
  return spots.length ? spots : [{ x: k.x, y: k.y }];
}
