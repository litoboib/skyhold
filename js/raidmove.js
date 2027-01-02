// Who stands where in a battle and who is near, part of the game's rules (docs/PORTING.md): waking a
// pack, walking to a spot, the nearest monster and the one to go for first, where danger is about to
// land, and a dash. The step that calls these is js/raidfight.js.
import { marchPace } from './pathheals.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { loadInfo } from './pack.js';
import { dClear, dMoveTo } from './delvewalk.js';
import { pace } from './classskills.js';
import { heldFast, lineZones, roundSnares } from './goblintricks.js';
import { raidAilMul } from './raidhits.js';
import { emit } from './hooks.js';
import { caughtOut } from './roadside.js';
import { DASH, dashFree } from './dash.js';

// Monster w has noticed the party: it wakes with its own pack, and any sleeping monster standing
// within RAID.packCall of one of them joins in. The rest of the room sleeps on, so a careful
// party can pull one pack at a time. (Bosses and dungeon-break waves wake their whole camp; a mini boss only those who
// stand near it.)
export function raidWake(w) {
  const woke = [],
    wake = g => {
      if (g.dead || g.aggro || R.t < g.spawnAt) return;
      if (R.mist) g.returning = false;
      if (g.denSleeper) g.denSleeper = false;
      caughtOut(g);
      g.aggro = true;
      woke.push(g);
      const near = raidAlive().reduce((a, u) => (!a || rdist(u, g) < rdist(a, g) ? u : a), null);
      if (near) g.threat.set(near, 5);
    };
  const whole = !w.mini && (w.boss || w.pack == null || w.pack < 0 || R.mode === 'defense');
  // In the Mist, scouts and bosses may be a long way from their pack.
  R.gobs.forEach(
    g =>
      g.camp === w.camp &&
      (whole || g.pack === w.pack) &&
      (!R.mist || g === w || (!g.returning && rdist(w, g) < RAID.aggroR)) &&
      wake(g),
  );
  for (let i = 0; i < woke.length; i++)
    R.gobs.forEach(
      g =>
        g.camp === w.camp &&
        (!R.mist || !g.returning) &&
        rdist(g, woke[i]) < RAID.packCall &&
        wake(g),
    );
}
export function raidMoveTo(o, tx, ty, spd, dt) {
  if (o.snared > 0 || heldFast(o)) return false; // (in a snare: js/fightkit.js has all the ways)
  // (Their feet planted for a blow: js/freeshot.js. A dash is stronger than that.)
  if (R && o.stand > R.t && !o.dash) return false;
  if (R?.mist && o.c && !o.clone && loadInfo(R).heavy) spd *= 0.85;
  spd *= marchPace(o, o.ails?.length ? raidAilMul(o, 'slow') : 1);
  spd *= pace(o);
  if (R?.snares?.length && o.c && !o.clone) ({ x: tx, y: ty } = roundSnares(o, tx, ty));
  if (R && R.map.grid) return dMoveTo(o, tx, ty, spd, dt);
  const dx = tx - o.x,
    dy = ty - o.y,
    d = Math.hypot(dx, dy);
  if (d < 2) return true;
  const s = Math.min(d, spd * dt);
  o.x += (dx / d) * s;
  o.y += (dy / d) * s;
  o.face = Math.atan2(dy, dx);
  return false;
}
export function raidNearestGob(p, list, maxD = Infinity) {
  let b = /** @type {any} */ (null), // the nearest monster (monsters are not typed yet)
    bd = maxD;
  list.forEach(g => {
    if (g.dead) return;
    const d = rdist(p, g);
    if (d < bd) {
      bd = d;
      b = g;
    }
  });
  return b;
}
/** Those of a list with no wall between them and p: no arrow, bolt or spell goes through a house.
 * @param {any} p @param {any[]} list */
export const unblocked = (p, list) => list.filter(g => dClear(p, g));
// Only automatic basic attacks use this policy. Orders, aimed spells and the
// nearest-enemy button have their own targets. A melee attacker won't cross
// the whole battlefield to finish a distant enemy. held: the one they fight now, which they keep
// to unless another counts for more.
export function raidPriorityTarget(u, enemies, tank, priority, limit, held = null) {
  let best = /** @type {any} */ (null),
    score = Infinity,
    distance = Infinity;
  for (const g of enemies) {
    if (g.dead || !g.aggro) continue;
    const d = rdist(u, g);
    if (d > limit || !dClear(u, g)) continue;
    const target = g.tgt && !g.tgt.dead ? g.tgt : null;
    const support = target && (target.beh === 'healer' || target.beh === 'ranged');
    const value =
      priority === 'finish'
        ? g.hp
        : priority === 'guard' && support
          ? target.beh === 'healer'
            ? 0
            : 1
          : tank && target === tank
            ? 2
            : 3;
    // (Of two that count the same: the one they are on already, else the nearer.)
    if (value < score || (value === score && best !== held && (g === held || d < distance))) {
      best = g;
      score = value;
      distance = d;
    }
  }
  return best;
}
export function dangerZones() {
  return R.gobs.filter(g => !g.dead && g.windup).concat(lineZones());
}
/** Champion u dashes to the first of these spots they can reach (none: nothing happens). Unless the
 * player steers them, they then stay out of the red circles there are until those have gone off.
 * @param {any} u @param {{ x: number, y: number }[]} spots */
export function raidDash(u, spots, steered = false) {
  for (const p of spots) {
    if (!dashFree(u, p)) continue;
    u.rush = null;
    u.dash = { ...p, end: R.t + DASH.time };
    u.evadeUntil = Math.max(u.dash.end, ...(steered ? [] : dangerZones().map(g => g.windup.end)));
    u.readyStep = R.t + DASH.wait;
    u.order = null;
    u.cast = null;
    if (u === R.lead) R.dest = null;
    emit('sound', 'dodge');
    return;
  }
}
