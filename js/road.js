// One expedition, with permanent circles and a fresh layout on the next departure.
// Only the seed and changes to the instance are saved.
import { allC, rand, S, RUN, save } from './core.js';
import { ROAD_LAYOUTS, ROAD_TRIALS, ROADS } from './roadtable.js';
import { DCELL } from './delvewalk.js';
import { previewOption } from './platform.js';
import { R, rdist, startTown, raidForget, raidClose, showBattle } from './raid.js';
import { roadLand } from './roadland.js';
import { sideStart, sideStep } from './roadside.js';
import { levelMap } from './raidmap.js';
import { RAID } from './dungeons.js';
import { PARTY_MAX } from './champions.js';
import { isOut } from './wildgate.js';
import { leaveJobs, backToWork } from './posts.js';
import { bury, fellHow, gearFoundLine } from './burial.js';
import { hurtLine, woke } from './hurt.js';
import { griefFor } from './relationships.js';
import { packTrip, unpackTrip } from './mistpack.js';
import { on, emit } from './hooks.js';
import { dayId } from './hold.js';
import { stashAdd } from './inventory.js';
import { townGain } from './money.js';
import { t } from './text.js';

export const trail = ROADS.goblins;
/** The area on trial that the address asks for (?road=greywatch), or ''. */
export const roadTrial = () => {
  const k = previewOption('road');
  return k && Object.hasOwn(ROAD_TRIALS, k) ? k : '';
};
export const roadEnabled = () => previewOption('road') === 'goblins' || !!roadTrial();
export const roadGate = deg => deg === trail.gate && roadEnabled() && !S.opening;
export const roadName = i => t('field.road.' + (R?.road?.trial || trail.points[i]));
const last = () => trail.areas.length - 1;
// Earlier trial circles 2 and 3 belonged to temporary strips. Only 4 was the town.
export function roadUpgrade() {
  const s = S.road;
  if (!s || s.version) return;
  s.circles = s.circles.filter(i => i < 2 || i === 4).map(i => (i === 4 ? 2 : i));
  if (s.reached != null && s.reached >= 2) s.reached = s.reached >= 4 ? 2 : 1;
  s.version = 2;
}
function departure() {
  const s = S.road,
    day = dayId();
  if (!s) return 1;
  s.trips = { day, n: s.trips?.day === day ? s.trips.n + 1 : 1 };
  return trail.crystalFactor ** (s.trips.n - 1);
}
export const roadOpen = i => !!S.road?.circles.includes(i) && (i <= last() || trail.repeatTown);
const partyReady = () =>
  !RUN.busy &&
  !S.opening &&
  !!S.champs.length &&
  S.champs.length <= PARTY_MAX &&
  !S.champs.some(c => isOut(c.name));
export const roadReady = () => roadEnabled() && partyReady();
export const roadCalm = () =>
  !!R?.road &&
  !R.over &&
  R.units.some(u => !u.dead) &&
  !R.gobs.some(g => !g.dead && g.aggro) &&
  R.units.every(u => u.dead || (u.calm ?? RAID.calm) >= RAID.calm);
export const roadNear = p => !!R?.road && !R.lead.dead && rdist(R.lead, p) < 68;

/** What a find of this area is kept under: a trial area's are counted apart from the road's. */
export const findKey = (/** @type {any} */ c, trial = R?.road?.trial) =>
  trial ? trial + ':' + c.find : c.find;
function start(
  i,
  seed,
  at,
  /** @type {any[]} */ carry = [],
  /** @type {any} */ previous = null,
  trial = '',
) {
  const T = trial ? ROAD_TRIALS[trial] : null,
    layout = T ? T.layout : trail.areas[i],
    map = roadLand(seed, i, ROAD_LAYOUTS[layout]);
  if (S.road && !T) S.road.reached = Math.max(S.road.reached ?? -1, i);
  if (at) map.start = map[at];
  for (const c of map.chests)
    if (c.find && S.road?.found?.includes(findKey(c, trial))) c.open = true;
  const chance = previous?.road?.chance ?? departure();
  startTown(1, false, {
    map,
    road: { i, seed, layout, chance, ...(T && { trial }) },
    tougher: T ? T.foes : trail.foes[i],
    carry,
  });
  if (previous?.road) {
    R.gear = previous.gear || [];
    R.haul = previous.haul || 0;
  }
  sideStart();
  R.msg = roadName(i);
  save();
}
/** Sets out for an area on trial (ROAD_TRIALS), from wherever it was asked for. */
export function roadTry(/** @type {string} */ key) {
  if (S.road?.run) return roadResume();
  if (!Object.hasOwn(ROAD_TRIALS, key) || !partyReady()) return false;
  S.road ??= { circles: [], version: 2 };
  leaveJobs(S.champs.map(c => c.name));
  start(0, Math.floor(rand() * 0x7fffffff), '', [], null, key);
  return true;
}
export function roadSetOut(i = -1) {
  if (S.road?.run) return roadResume();
  if (roadTrial()) return roadTry(roadTrial());
  if (!Number.isInteger(i) || !roadReady() || (i !== -1 && !roadOpen(i))) return false;
  S.road ??= { circles: [], version: 2 };
  leaveJobs(S.champs.map(c => c.name));
  start(
    Math.max(0, Math.min(last(), i)),
    Math.floor(rand() * 0x7fffffff),
    i < 0 ? '' : i > last() ? 'exit' : 'circle',
  );
  return true;
}
// Whoever fell here is buried and mourned, and some of their gear may be found, as after a dungeon.
// Gives the words for it ('' if nobody fell).
function fallen() {
  const dead = R.units.filter(u => u.dead);
  const now = bury(
    dead.map(u => u.c),
    c =>
      fellHow(
        R,
        dead.find(u => u.name === c.name),
      ),
  );
  const gear = gearFoundLine(now);
  now.forEach(c => griefFor(c.name, 1));
  if (dead.length && !now.length) return hurtLine(woke(dead));
  return dead.length
    ? t('field.road.fallen', { names: dead.map(u => u.name).join(', '), gear }).trim()
    : '';
}
export function roadTravel(home = false) {
  if (!roadCalm() || RUN.closed) return false;
  const { i, seed, trial } = R.road;
  // (An area on trial joins nothing: nobody goes on from it, and its way out leads home.)
  if (
    home
      ? !roadNear(R.map.circle) &&
        !roadNear(R.map.entrance) &&
        !((trial || i === last()) && roadNear(R.map.exit))
      : trial || !roadNear(R.map.exit)
  )
    return false;
  const lost = fallen(),
    tell = () => lost && Object.assign(R, { msg: lost, msgT: 8 });
  const previous = R;
  if (home || i === last()) {
    townGain(R.haul || 0);
    (R.gear || []).forEach(stashAdd);
  }
  const carry = R.units.filter(u => !u.dead);
  RUN.busy = false;
  if (home) {
    delete S.road?.run;
    R.over = true;
    backToWork();
    save();
    if (!lost) return (raidClose(), true);
    // (Somebody is not with them: the page says who before the town is there.)
    R.result = lost;
    emit('raid:hud', true);
  } else {
    emit('raid:close');
    raidForget();
    if (i === last()) {
      if (S.road) S.road.reached = i + 1;
      startTown(1, false, { carry, roadTown: true });
      save();
    } else start(i + 1, seed, '', carry, previous);
    tell();
  }
  return true;
}
export function roadStep() {
  const { i } = R.road;
  sideStep();
  if (R.units.every(u => u.dead)) {
    const lost = fallen();
    R.over = true;
    RUN.busy = false;
    delete S.road?.run;
    R.result = t('field.road.loss') + ' ' + lost;
    backToWork();
    save();
    emit('raid:hud', true);
    return;
  }
  const state = S.road;
  if (!state || R.road.trial) return;
  const n = roadNear(R.map.circle) ? i : i === last() && roadNear(R.map.exit) ? i + 1 : -1;
  if (n >= 0 && roadCalm() && !state.circles.includes(n)) {
    state.circles.push(n);
    R.msg = t('field.road.open', { name: roadName(n) });
    R.msgT = 4;
    save();
  }
}
// Save the moving actors (including live references, as on a Mist trip), never terrain or fog grids.
on('save:prepare', () => {
  if (!S.road || (!R?.road && !R?.roadTown)) return;
  if (R.over) return void delete S.road.run;
  const { map, fog, ...run } = R;
  if (R.loot?.length) run.groundLoot = R.loot;
  run.start = map.start;
  run.freed = map.camps.map(k => k.freed);
  run.open = map.chests.map(c => c.open);
  run.seen = Array.from(fog.seen, (v, j) => (v ? j : -1)).filter(j => j >= 0);
  S.road.run = packTrip(run);
  R.savedAt = R.t;
});
export function roadResume() {
  if (!S.road?.run || RUN.busy) return false;
  roadUpgrade();
  const r = unpackTrip(S.road.run);
  if (r.road) {
    // Finish an old strip on its original terrain, including any active fight.
    r.road.i = Math.min(last(), r.road.i);
    r.road.chance ??= departure();
  }
  // Earlier Fields trials saved a permanent trap. Preserve actual combat snares.
  if (r.road && r.snares) r.snares = r.snares.filter(s => !s.placed);
  // (An area on trial that is no more: they are home, with nothing lost.)
  if (r.road?.trial && !Object.hasOwn(ROAD_TRIALS, r.road.trial)) {
    delete S.road.run;
    backToWork();
    save();
    return false;
  }
  const map = r.road
    ? roadLand(r.road.seed, r.road.i, ROAD_LAYOUTS[r.road.layout ?? 'test'])
    : levelMap(1);
  if (r.start) map.start = r.start;
  map.camps.forEach((k, j) => (k.freed = r.freed[j]));
  map.chests.forEach((c, j) => (c.open = r.open[j]));
  // Who is no more fell; who lives, but is not with the party now (in jail, or hurt), is left out, and never buried.
  r.units = r.units.filter(u => {
    const is = (/** @type {Champion} */ c) => c.name === u.name && c.id === u.c.id,
      own = S.champs.find(is);
    if (own && !isOut(u.name)) u.c = own;
    else u.dead = true; // (and no monster's target any more)
    return !u.dead || !allC().some(is);
  });
  if (!r.units.includes(r.lead)) r.lead = r.units.find(u => !u.dead);
  if (!r.units.some(u => !u.dead)) {
    delete S.road.run;
    backToWork();
    save();
    return false;
  }
  const cols = Math.ceil(map.w / DCELL),
    rows = Math.ceil(map.h / DCELL),
    seen = new Uint8Array(cols * rows);
  for (const j of r.seen) seen[j] = 1;
  leaveJobs(r.units.filter(u => !u.dead).map(u => u.name));
  showBattle({
    ...r,
    loot: r.groundLoot || [],
    groundLoot: undefined,
    map,
    fog: { cols, rows, seen, vis: new Uint8Array(seen.length), t: 0 },
    fx: [],
    txt: [],
    last: 0,
    sel: null,
    info: null,
  });
  return true;
}

// Follow each bend until a fight or a fresh order interrupts. Only the remaining
// waypoint indices travel with the order, not the landscape.
import { delveTap } from './delve.js';
export function roadWalk(toCircle, east = false, side = false) {
  if (!R?.road || R.over) return;
  const m = R.map,
    target = toCircle ? m.circle : m.exit;
  if (side && !toCircle && m.sideRoad) return sideWalk(m);
  // On the return journey stay on the party's side of the ridge.
  const detour = m.fork && (toCircle ? R.lead.x > m.entrance.x : east);
  const points = detour ? m.road.concat(m.eastRoad) : m.road;
  const steps = points
    .map((p, i) => i)
    .filter(j => {
      const { y } = points[j];
      if (detour && j < m.road.length && y <= m.eastRoad[0].y && y >= m.eastRoad.at(-1).y)
        return false;
      return y < Math.max(target.y, R.lead.y) - 2 && y > Math.min(target.y, R.lead.y) + 2;
    })
    .sort((a, b) => points[b].y - points[a].y);
  if (target.y > R.lead.y) steps.reverse();
  steps.push(toCircle ? -1 : -2);
  nextBend(steps);
}
// Toward the way out by the side path: up the road to where it leaves, along it bend by bend (it need not run
// north all the way), then up the road again. Whoever is on it already goes on from the nearest bend.
const SIDE = 1000; // (a bend of the side path is counted from here)
function sideWalk(m) {
  const alt = m.sideRoad,
    at = R.lead,
    same = (p, q) => p.x === q.x && p.y === q.y,
    leaves = m.eastRoad ? m.eastRoad.findIndex(p => same(p, alt[0])) : -1;
  if (leaves > 0) return spurWalk(m, leaves);
  const north = m.road.map((p, j) => j).sort((a, b) => m.road[b].y - m.road[a].y),
    before = north.filter(j => m.road[j].y > alt[0].y + 2 && m.road[j].y < at.y - 2),
    after = north.filter(j => m.road[j].y < alt.at(-1).y - 2 && m.road[j].y < at.y - 2);
  let from = 0;
  if (!before.length && at.y <= alt[0].y + 2) {
    // (Past the fork: on the side path if that is no further off than the road, and then on to the end of the
    // stretch they are on. Else it is behind them.)
    const off = (line, j) => {
      const p = line[j - 1],
        q = line[j],
        dx = q.x - p.x,
        dy = q.y - p.y,
        k = Math.max(0, Math.min(1, ((at.x - p.x) * dx + (at.y - p.y) * dy) / (dx * dx + dy * dy)));
      return Math.hypot(at.x - p.x - dx * k, at.y - p.y - dy * k);
    };
    let best = Infinity;
    for (let j = 1; j < alt.length; j++) if (off(alt, j) < best) [best, from] = [off(alt, j), j];
    if (rdist(at, alt[from]) < 60) from++;
    const main = m.road.map((p, j) => j).filter(j => j && m.road[j].y < alt[0].y - 2),
      road = Math.min(...main.map(j => off(m.road, j)));
    if (road < best - 20) return roadWalk(false); // (it is behind them: on by the road)
  }
  const steps = before.concat(
    alt.map((p, j) => SIDE + j).slice(from),
    after.filter(j => from < alt.length || m.road[j].y < at.y - 2),
  );
  steps.push(-2);
  nextBend(steps);
}
// A side path that leaves the second road and ends blind, as the dig end of Greywatch Rise does: by the road to
// the fork, by the second road to where the path leaves it, along it to its end; then back and on to the way out.
// Whoever is on the way already goes on from the bend ahead of them.
function spurWalk(m, leaves) {
  const alt = m.sideRoad,
    at = R.lead,
    same = (p, q) => p.x === q.x && p.y === q.y,
    fork = m.road.findIndex(p => same(p, m.eastRoad[0])),
    joins = m.road.findIndex(p => same(p, m.eastRoad.at(-1))),
    east = j => m.road.length + j,
    // Each bend of the way there, by its number for nextBend.
    there = m.road
      .slice(0, fork + 1)
      .map((p, j) => j)
      .concat(
        m.eastRoad.slice(1, leaves + 1).map((p, j) => east(j + 1)),
        alt.slice(1).map((p, j) => SIDE + j + 1),
      ),
    spot = n => (n >= SIDE ? alt[n - SIDE] : (m.road[n] ?? m.eastRoad[n - m.road.length]));
  let from = 0,
    best = Infinity;
  for (let j = 1; j < there.length; j++) {
    const p = spot(there[j - 1]),
      q = spot(there[j]),
      dx = q.x - p.x,
      dy = q.y - p.y,
      k = Math.max(0, Math.min(1, ((at.x - p.x) * dx + (at.y - p.y) * dy) / (dx * dx + dy * dy))),
      off = Math.hypot(at.x - p.x - dx * k, at.y - p.y - dy * k);
    if (off < best) [best, from] = [off, j];
  }
  if (rdist(at, spot(there[from])) < 60) from++;
  const steps = there.slice(from).concat(
    m.eastRoad.slice(leaves + 1).map((p, j) => east(leaves + 1 + j)),
    m.road.map((p, j) => j).slice(joins + 1),
  );
  steps.push(-2);
  nextBend(steps);
}
export function nextBend(steps) {
  const i = steps.shift(),
    p =
      i === -1
        ? R.map.circle
        : i === -2
          ? R.map.exit
          : i >= SIDE
            ? R.map.sideRoad[i - SIDE]
            : (R.map.road[i] ?? R.map.eastRoad[i - R.map.road.length]);
  delveTap(p.x, p.y, 'step');
  if (R.dest && steps.length) R.dest.bends = steps;
}
