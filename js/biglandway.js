// The trial of a much bigger land (js/bigland.js): finding a way across it, and letting what is far
// away sleep. In a dungeon a search may look at every square of the level (dPath in js/delve.js);
// here that would be 41,000 of them. So the way is found in two steps: first over a small map of
// neighbourhoods, then square by square over the next stretch only, which is as far as anyone
// walks before asking again.
import { on } from './hooks.js';
import { DCELL, dMoveTo, dSnap, dWalk } from './delve.js';
import { R, TRIAL, startDungeon } from './raid.js';
import { RUN, S, fresh, setS } from './core.js';
import { second, store } from './platform.js';
import { summonOne } from './units.js';
import { byItself } from './tripmind.js';
import { chestAt, makeLand } from './bigland.js';
import { castPlaces, placesStep } from './biglandplaces.js';

const HOOD = 10, // squares along each side of a neighbourhood
  AHEAD = 3, // neighbourhoods looked at square by square
  LOOKS = 6000; // the most squares one search may look at
const SIDES = [
  [1, 0, 10],
  [-1, 0, 10],
  [0, 1, 10],
  [0, -1, 10],
  [1, 1, 14],
  [1, -1, 14],
  [-1, 1, 14],
  [-1, -1, 14],
];
/** @typedef {{ x: number, y: number }} Spot */

// A list that always gives the least first.
function heap() {
  const ids = /** @type {number[]} */ ([]),
    cost = /** @type {number[]} */ ([]);
  const swap = (/** @type {number} */ a, /** @type {number} */ b) => {
    [ids[a], ids[b]] = [ids[b], ids[a]];
    [cost[a], cost[b]] = [cost[b], cost[a]];
  };
  return {
    get size() {
      return ids.length;
    },
    clear() {
      ids.length = cost.length = 0;
    },
    put(/** @type {number} */ id, /** @type {number} */ c) {
      let i = ids.push(id) - 1;
      cost.push(c);
      while (i && cost[(i - 1) >> 1] > cost[i]) {
        swap(i, (i - 1) >> 1);
        i = (i - 1) >> 1;
      }
    },
    take() {
      const top = ids[0],
        n = ids.length - 1;
      swap(0, n);
      ids.pop();
      cost.pop();
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const k = l + 1 < n && cost[l + 1] < cost[l] ? l + 1 : l;
        if (cost[k] >= cost[i]) break;
        swap(i, k);
        i = k;
      }
      return top;
    },
  };
}

// ---------- the small map ----------
/**
 * Every neighbourhood's open ground, split where walls part it: which part each square is in (of),
 * the parts' middles, and which touch (next: by part, the square to cross at).
 * @param {{ grid: Uint8Array, cols: number, rows: number }} m
 */
export function hoods(m) {
  const { grid, cols, rows } = m,
    of = new Int16Array(grid.length).fill(-1),
    parts = /** @type {{ x: number, y: number, n: number, next: Map<number, number> }[]} */ ([]);
  for (let s = 0; s < grid.length; s++) {
    if (!grid[s] || of[s] >= 0) continue;
    const c0 = Math.floor((s % cols) / HOOD),
      r0 = Math.floor(Math.floor(s / cols) / HOOD),
      id = parts.length,
      part = { x: 0, y: 0, n: 0, next: new Map() },
      todo = [s];
    of[s] = id;
    while (todo.length) {
      const i = /** @type {number} */ (todo.pop()),
        c = i % cols,
        r = (i - c) / cols;
      part.x += c;
      part.y += r;
      part.n++;
      for (let k = 0; k < 4; k++) {
        const x = c + SIDES[k][0],
          y = r + SIDES[k][1],
          j = y * cols + x;
        if (x < 0 || y < 0 || x >= cols || y >= rows || !grid[j] || of[j] >= 0) continue;
        if (Math.floor(x / HOOD) !== c0 || Math.floor(y / HOOD) !== r0) continue;
        of[j] = id;
        todo.push(j);
      }
    }
    part.x /= part.n;
    part.y /= part.n;
    parts.push(part);
  }
  // Where two parts touch, the square nearest the middle of both is the way through.
  for (let i = 0; i < grid.length; i++) {
    const a = of[i];
    if (a < 0) continue;
    for (const j of [i + 1, i + cols]) {
      const b = j < grid.length ? of[j] : -1;
      if (b < 0 || b === a) continue;
      for (const [p, q, at] of [
        [a, b, j],
        [b, a, i],
      ]) {
        const was = parts[p].next.get(q),
          far = (/** @type {number} */ s) =>
            [parts[p], parts[q]].reduce(
              (n, o) => n + Math.hypot((s % cols) - o.x, Math.floor(s / cols) - o.y),
              0,
            );
        if (was === undefined || far(at) < far(was)) parts[p].next.set(q, at);
      }
    }
  }
  return { of, parts };
}

/** What finds the way on land m: way(from, to), the points to walk through, or null.
 * @param {any} m */
export function wayfinder(m) {
  const { grid, cols, rows } = m,
    { of, parts } = hoods(m),
    list = heap(),
    // (kept between searches, so that none leaves anything behind to be cleared away)
    cost = new Int32Array(grid.length),
    from = new Int32Array(grid.length),
    stamp = new Uint32Array(grid.length),
    far = new Float64Array(parts.length),
    back = new Int32Array(parts.length);
  let turn = 0;
  const look = { squares: 0, most: 0 };
  // The parts on the way from part a to part b.
  const route = (/** @type {number} */ a, /** @type {number} */ b) => {
    const goal = parts[b],
      off = (/** @type {number} */ i) => Math.hypot(parts[i].x - goal.x, parts[i].y - goal.y);
    far.fill(Infinity);
    far[a] = 0;
    back[a] = -1;
    list.clear();
    list.put(a, off(a));
    while (list.size) {
      const i = list.take();
      if (i === b) {
        const out = [b];
        for (let k = back[b]; k >= 0; k = back[k]) out.push(k);
        return out.reverse();
      }
      for (const j of parts[i].next.keys()) {
        const d = far[i] + Math.hypot(parts[i].x - parts[j].x, parts[i].y - parts[j].y) + 0.01;
        if (d >= far[j] - 1e-9) continue;
        far[j] = d;
        back[j] = i;
        list.put(j, d + off(j));
      }
    }
    return null;
  };
  // The way from square s to square e, looking at LOOKS squares at most. When that is not enough,
  // the way to the square nearest to it.
  const steps = (/** @type {number} */ s, /** @type {number} */ e) => {
    const ec = e % cols,
      er = (e - ec) / cols,
      off = (/** @type {number} */ c, /** @type {number} */ r) => {
        const x = Math.abs(c - ec),
          y = Math.abs(r - er);
        return 10 * Math.max(x, y) + 4 * Math.min(x, y);
      };
    turn++;
    list.clear();
    list.put(s, 0);
    stamp[s] = turn;
    cost[s] = 0;
    from[s] = s;
    let best = s,
      least = Infinity,
      n = 0;
    while (list.size && n < LOOKS) {
      const i = list.take(),
        c = i % cols,
        r = (i - c) / cols,
        left = off(c, r);
      n++;
      if (left < least) [best, least] = [i, left];
      if (i === e) break;
      for (const [dc, dr, d] of SIDES) {
        const x = c + dc,
          y = r + dr,
          j = y * cols + x;
        if (x < 0 || y < 0 || x >= cols || y >= rows || !grid[j]) continue;
        if (dc && dr && (!grid[r * cols + x] || !grid[y * cols + c])) continue; // (no corner cut)
        const g = cost[i] + d;
        if (stamp[j] === turn && cost[j] <= g) continue;
        stamp[j] = turn;
        cost[j] = g;
        from[j] = i;
        list.put(j, g + off(x, y));
      }
    }
    look.squares = n;
    look.most = Math.max(look.most, n);
    const out = [];
    for (let i = best; i !== s; i = from[i]) out.push(i);
    return out.reverse();
  };
  const cell = (/** @type {Spot} */ p) => Math.floor(p.y / DCELL) * cols + Math.floor(p.x / DCELL),
    mid = (/** @type {number} */ i) => ({
      x: ((i % cols) + 0.5) * DCELL,
      y: (Math.floor(i / cols) + 0.5) * DCELL,
    });
  /** @param {Spot} a @param {Spot} b @returns {Spot[] | null} */
  const way = (a, b) => {
    // (someone pushed into a wall sets off from the open ground beside it)
    const out = dSnap(a.x, a.y);
    if (!out) return null;
    const s = cell(out),
      e = cell(b),
      parted = route(of[s], of[e]);
    if (!parted) return null;
    const near = parted.length <= AHEAD + 1,
      to = near ? e : /** @type {number} */ (parts[parted[AHEAD - 1]].next.get(parted[AHEAD])),
      pts = steps(s, to).map(mid);
    if (near && pts.length) pts[pts.length - 1] = { x: b.x, y: b.y };
    else if (!pts.length) pts.push(near ? { x: b.x, y: b.y } : mid(to));
    return pts;
  };
  return { way, look, parts: parts.length };
}

// ---------- the monsters far away ----------
export const REST = { wake: 1300, sleep: 1600, every: 0.5 };
/**
 * Camps the party is far from sleep: their monsters leave the battle's list (R.gobs), so that no
 * rule, picture or map spends anything on them, and come back into it as the party comes near.
 * Whoever is fighting, hunting or on the way home stays.
 * @param {any} r
 */
export function landRest(r) {
  const L = r.lead || r.units[0],
    busy = new Set(),
    asleep = (r.map.land.asleep ||= new Map());
  for (const g of r.gobs)
    if (!g.dead && (g.aggro || g.returning || Math.hypot(g.x - L.x, g.y - L.y) < REST.wake))
      busy.add(g.camp);
  for (const k of r.map.camps) {
    const d = Math.hypot(k.x - L.x, k.y - L.y),
      away = asleep.get(k.i);
    if (away && d < REST.wake) {
      asleep.delete(k.i);
      r.gobs.push(...away);
      r.mist.refill = 0; // (whoever was slain long ago is back before the party can see it)
    } else if (!away && d > REST.sleep && !busy.has(k.i)) {
      asleep.set(
        k.i,
        r.gobs.filter((/** @type {any} */ g) => g.camp === k.i),
      );
      r.gobs = r.gobs.filter((/** @type {any} */ g) => g.camp !== k.i);
    }
  }
}
/**
 * Today's Mist has no walls, so its guards (js/mistfoes.js) keep watch without a look at any. Here,
 * one whose step ended in a wall is put back where they were, and goes home by a way round it.
 * @param {any} r
 */
export function landWalls(r) {
  for (const g of r.gobs) {
    if (g.dead || r.t < g.spawnAt) continue;
    if (dWalk(g.x, g.y)) g.good = { x: g.x, y: g.y };
    else if (g.good) {
      Object.assign(g, g.good);
      if (!g.aggro && g.spd)
        dMoveTo(g, g.hx, g.hy, g.spd * 0.6, Math.min(0.05, r.t - (g.stepT ?? r.t)));
    }
    g.stepT = r.t;
  }
}
let next = 0;
on('mist:step', () => {
  if (R?.map.land) {
    landWalls(R);
    placesStep(R, Math.min(0.05, Math.max(0, R.t - (R.map.land.t ?? R.t))));
    R.map.land.t = R.t;
  }
  if (!R?.map.land || (R.t < next && R.t > next - 5)) return;
  next = R.t + REST.every;
  landRest(R);
});

// ---------- setting out ----------
/**
 * Opens the trial: a town of its own that is never saved, with a party of three before the gate.
 * Whatever is on the phone stays as it is: from here on, nothing is written to it.
 */
export function startBigLand(seed = 1) {
  Object.assign(store, { set: () => true, remove: () => {} });
  Object.assign(second, { set: async () => true });
  RUN.trial = true;
  RUN.busy = false;
  setS(fresh());
  S.started = true;
  Object.assign(S.res, { food: 500, wood: 500 });
  S.manaCrystals = 1000;
  for (let i = 0; i < 40 && !party(); i++) summonOne();
  S.champs = party() || S.champs;
  S.bench = [];
  TRIAL.land = () => {
    const m = makeLand(seed);
    Object.assign(m.land, wayfinder(m));
    return m;
  };
  try {
    startDungeon(1, { fed: 7, kits: 3, lantern: true });
  } finally {
    TRIAL.land = null;
  }
  // The chests: a camp's own (js/mist.js) where that kind of place keeps it, and one more in every
  // ruin and at every dead end.
  const { land } = R.map;
  R.map.camps.forEach((/** @type {any} */ k, /** @type {number} */ i) => {
    k.name = land.names[i];
    const at = chestAt(land.sites[k.site]);
    if (at) Object.assign(R.map.chests[i], dSnap(at.x, at.y) || at);
  });
  for (const s of land.sites)
    if (s.k === 'nook' || s.k === 'ruin')
      R.map.chests.push({ x: s.x, y: s.y, open: false, site: s.i });
  castPlaces(R);
  // (a pack is set round its camp without a look at what stands there)
  for (const g of [...R.gobs, ...[...land.hidden.values()].flat()]) {
    const at = dSnap(g.x, g.y, false),
      home = dSnap(g.hx, g.hy, false);
    if (at) Object.assign(g, at);
    if (home) Object.assign(g, { hx: home.x, hy: home.y });
  }
  byItself(R, false);
  R.lead = R.units[0];
  landRest(R);
  return R;
}
// A tank, a healer and someone who strikes hard, of those who came.
function party() {
  const all = S.champs.concat(S.bench || []),
    one = (/** @type {string[]} */ roles) =>
      all.filter(c => roles.includes(c.role)).sort((a, b) => b.star - a.star)[0],
    three = [one(['tank']), one(['damage']), one(['healer'])];
  return three.every(Boolean) ? three : null;
}
