// The Granary Troll, the goblin town's mini boss, part of the game's rules (docs/PORTING.md): slow
// and huge, with three moves, each with one clear answer:
//   the ground slam fills a red circle round him: step out, and his fists stick in the ground;
//   the sack he throws at whoever stands far off lands on a red circle: move off it;
//   hurt, he charges down a red line: step aside, and if a wall stops him he is dazed.
// Stuck or dazed (g.daze) he does nothing and is hurt more. In between he strikes like any monster.
// Champions nobody steers step off the red by themselves, a little late (js/raidcasts.js). His kind
// is granary_troll in js/monsters.js, his place RAID.camps in js/dungeons.js, his looks js/trollview.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidAlive, raidToast, reachOf } from './raidfight.js';
import { raidHurtUnit } from './raidhits.js';
import { teach } from './raidcasts.js';
import { angle, monsterBlow } from './fightkit.js';
import { lineAlong, onLine } from './goblintricks.js';
import { dClear, dWalk } from './delvewalk.js';
import { winPays } from './raidresults.js';
import { warnCircle } from './raidmonsters.js';

// Distances are in level units, times in seconds; blow: times his attack.
export const TROLL = {
  rest: 1.6, // between one move and the next, at least
  hurt: 1.5, // how much harder every blow is on him while he is stuck or dazed
  // A circle r wide, `ahead` of his feet, fills for `time`; then his fists stick for `stuck`.
  slam: { first: 2, every: 6, time: 1.5, r: 60, ahead: 16, blow: 1.7, stuck: 2 },
  // At the champion furthest off, between `from` and `far`; it is in the air for the last `flight`.
  sack: { first: 4, every: 9, time: 1.5, r: 36, from: 100, far: 300, blow: 1.2, flight: 0.6 },
  // Only below `below` of his health. He needs `room` before him, and runs at `speed`.
  charge: {
    ...{ below: 0.5, first: 0.5, every: 11, time: 1.3, wide: 24, room: 100, far: 320 },
    ...{ speed: 300, blow: 1.6, dazed: 2.5 },
  },
  crystals: 0.5, // he carries this share of what winning the level pays now
};
export const isTroll = (/** @type {any} */ g) => kindOf(g).trick === 'troll';
/** How much harder a blow lands on monster g: a troll that is stuck or dazed cannot guard himself. */
export const openTo = (/** @type {any} */ g) => (g.daze > 0 && isTroll(g) ? TROLL.hurt : 1);

/** The troll's turn; false: he walks and strikes as monsters do. @param {any} g @param {number} dt */
export function trollStep(g, dt, dazed = false) {
  if (!g.next) {
    const { slam, sack } = TROLL;
    g.next = { slam: R.t + slam.first, sack: R.t + sack.first, charge: 0, any: 0 };
    raidToast(t('raid.troll.wakes', { name: kindOf(g).n }));
    if (!R.auto) emit('sound', 'warn');
  }
  if (dazed) return true;
  if (g.charge) return run(g, dt);
  if (g.aim) {
    if (R.t >= g.aim.end) g.charge = { hit: new Set(), left: TROLL.charge.far };
    return true;
  }
  if (g.windup) {
    const { flight } = TROLL.sack,
      z = g.windup;
    if (g.act === 'sack' && !g.thrown && R.t >= z.end - flight) {
      g.thrown = true;
      R.fx.push({ k: 'sack', x: g.x, y: g.y, x2: z.x, y2: z.y, t: flight, all: flight });
      emit('fx', 'lunge', g, z);
    }
    if (R.t >= z.end) land(g);
    return true;
  }
  if (R.t < g.next.any) return false;
  return charge(g) || sack(g) || slam(g);
}
const ready = (/** @type {any} */ g, /** @type {'slam' | 'sack' | 'charge'} */ move) => {
  if (R.t < g.next[move]) return false;
  g.next[move] = R.t + TROLL[move].every;
  return true;
};
/** Who he can throw or run at: those in sight between these distances, the furthest first. */
const inReach = (/** @type {any} */ g, /** @type {number} */ from, /** @type {number} */ far) =>
  raidAlive()
    .filter(u => !(u.hid > 0) && rdist(u, g) >= from && rdist(u, g) <= far && dClear(g, u))
    .sort((a, b) => rdist(b, g) - rdist(a, g));
/** The red circle of a slam or a sack begins to fill. */
function circle(
  /** @type {any} */ g,
  /** @type {'slam' | 'sack'} */ act,
  /** @type {{ x: number, y: number }} */ at,
) {
  const { r, time } = TROLL[act];
  g.windup = { target: null, x: at.x, y: at.y, radius: r, from: R.t, end: R.t + time };
  Object.assign(g, { act, thrown: false, heads: angle(g, at) });
  if (R.auto) return;
  warnCircle();
  emit('sound', 'warn');
}
function slam(/** @type {any} */ g) {
  const foe = g.tgt;
  if (!foe || foe.dead || rdist(g, foe) > reachOf(g) + 8 || !ready(g, 'slam')) return false;
  const a = angle(g, foe),
    { ahead } = TROLL.slam;
  circle(g, 'slam', { x: g.x + Math.cos(a) * ahead, y: g.y + Math.sin(a) * ahead });
  return true;
}
function sack(/** @type {any} */ g) {
  const S = TROLL.sack,
    foe = R.t >= g.next.sack && inReach(g, S.from, S.far)[0];
  if (!foe || !ready(g, 'sack')) return false;
  circle(g, 'sack', foe);
  return true;
}
// The circle is full: his fists, or the sack, come down on whoever stands in it.
function land(/** @type {any} */ g) {
  const z = g.windup,
    act = /** @type {'slam' | 'sack'} */ (g.act);
  g.windup = null;
  g.next.any = R.t + TROLL.rest;
  if (R.msg === t('raid.circle')) R.msgT = 0; // (this one is over: what to do next may be said)
  emit('fx', 'slam', z.x, z.y, z.radius);
  if (!R.auto) emit('sound', 'burst');
  // (Whoever is dashing: where they are going to, as with a circle in js/raidmonsters.js.)
  for (const u of [...raidAlive(), ...R.clones]) {
    const at = u.dash || u;
    if (!u.dead && rdist(at, z) < z.radius && dClear(z, at))
      raidHurtUnit(u, monsterBlow(g, TROLL[act].blow), g, 'slam');
  }
  if (act === 'slam') daze(g, TROLL.slam.stuck, 'raid.troll.stuck');
  else R.fx.push({ k: 'puff', x: z.x, y: z.y, t: 0.5 });
}
// For so long he does nothing, and every blow on him lands harder.
function daze(/** @type {any} */ g, /** @type {number} */ time, /** @type {string} */ says) {
  g.daze = time;
  g.next.any = R.t + time + TROLL.rest / 2;
  R.txt.push({ x: g.x, y: g.y - 34, s: t(says), col: '#ffde78', big: true, t: 1.2 });
  teach('raid.teach.troll');
}
function charge(/** @type {any} */ g) {
  const C = TROLL.charge;
  if (g.hp > g.max * C.below || g.snared > 0 || g.pin > 0) return false;
  if (!g.next.charge) g.next.charge = R.t + C.first;
  if (R.t < g.next.charge) return false;
  const foe = inReach(g, 0, C.far)[0],
    line = foe && lineAlong(g, angle(g, foe), 0, C);
  if (!line || line.far < C.room || !ready(g, 'charge')) return false;
  g.aim = line;
  Object.assign(g, { act: 'charge', heads: line.a });
  if (!R.auto) emit('sound', 'warn');
  teach('raid.teach.charge');
  return true;
}
// Down the red line, over whoever still stands on it, until its end or a wall.
function run(/** @type {any} */ g, /** @type {number} */ dt) {
  const C = TROLL.charge,
    l = g.aim,
    dx = Math.cos(l.a),
    dy = Math.sin(l.a);
  let crash = false;
  // (In short steps: a slow phone's long ones would jump over a wall, or a champion.)
  for (let go = Math.min(C.speed * dt, g.charge.left); go > 0 && !crash; go -= 8) {
    const by = Math.min(8, go);
    crash = !dWalk(g.x + dx * (by + 14), g.y + dy * (by + 14)) || !onLand(g, dx, dy);
    if (crash) break;
    g.x += dx * by;
    g.y += dy * by;
    g.charge.left -= by;
    for (const u of [...raidAlive(), ...R.clones])
      if (!u.dead && !g.charge.hit.has(u) && rdist(u.dash || u, g) < C.wide && onLine(l, u)) {
        g.charge.hit.add(u);
        raidHurtUnit(u, monsterBlow(g, C.blow), g, 'slam');
      }
  }
  g.face = l.a;
  if (!crash && g.charge.left > 0.01) return true;
  g.charge = g.aim = null;
  if (crash) {
    emit('fx', 'shake', 5);
    emit('fx', 'slam', g.x, g.y, 30);
    if (!R.auto) emit('sound', 'burst');
    daze(g, C.dazed, 'raid.troll.crash');
  } else g.next.any = R.t + TROLL.rest;
  return true;
}
const onLand = (
  /** @type {any} */ g,
  /** @type {number} */ dx,
  /** @type {number} */ dy,
  edge = 30,
) =>
  g.x + dx * edge > 0 &&
  g.x + dx * edge < R.map.w &&
  g.y + dy * edge > 0 &&
  g.y + dy * edge < R.map.h;
/** He has fallen: what he guarded is the party's, once the town is won (js/raidresults.js). */
export function trollFell(/** @type {any} */ g) {
  if (!isTroll(g) || R.mode !== 'raid') return;
  R.spoils = (R.spoils || 0) + 1;
  const n = Math.floor(winPays(R.LS) * TROLL.crystals);
  if (!n) return;
  R.haul = (R.haul || 0) + n;
  emit('loot', g, n);
}
