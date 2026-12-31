// The battle simulation: each step of a fight (raidStep): the clocks, each champion's turn
// (js/raidchampions.js), each monster's turn (js/raidmonsters.js), bodies kept apart, how it ends.
// Started by js/raid.js. Hits and damage are js/raidhits.js; waking, walking and who is near
// js/raidmove.js. Beside it: skills, spells and heals (js/raidskills.js, js/raidheals.js, js/classskills.js,
// js/supportskills.js, js/selfheal.js), the monsters' casts and tricks (js/raidcasts.js,
// js/goblintricks.js), and what all of them ask (js/fightkit.js).
import { tickContract } from './contracts.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { RAID } from './dungeons.js';
import { RUN, S } from './core.js';
import { R, rclamp, rdist } from './raid.js';
import { raidFinish } from './raidresults.js';
import { restStep } from './raidrest.js';
import { delveDone, delveLead, delveStep } from './delve.js';
import { dClear, dWalk } from './delvewalk.js';
import { raidLand } from './raidskills.js';
import { classStep } from './classskills.js';
import { supportStep } from './supportskills.js';
import { castsStep } from './raidcasts.js';
import { snaresStep } from './goblintricks.js';
import { gatherStep } from './gather.js';
import { roadStep } from './road.js';
import { mistMeals } from './mist.js';
import { tell } from './raidnews.js';
import { guards } from './mistfoes.js';
import { toggleCamp, huntersAt } from './camping.js';
import { buryFallen, tripAmbush } from './trip.js';
import { fellInBattle } from './burial.js';
import { byItself } from './tripmind.js';
import { tripTick } from './triptick.js';
import { guardStep, streetStep } from './openingstreet.js';
import { raidHurtGob } from './raidhits.js';
import { raidMoveTo, raidNearestGob, raidWake } from './raidmove.js';
import { championStep, refreshEnemies } from './raidchampions.js';
import { monsterStep } from './raidmonsters.js';
import { noticesFrom, standsStill } from './roadside.js';
import { pathStep } from './pathfight.js';

export function raidAlive() {
  return R.units.filter(u => !u.dead);
}
export function raidAggro() {
  return R.gobs.filter(g => !g.dead && g.aggro);
}
// (Not over the news that the leader fell: js/raidnews.js.)
export const raidToast = m => tell(R, m);
// Bodies are kept this far apart (the end of raidStep). A boss is wider than the others, so it is
// reached, and reaches, from that much further off: with one reach for all, a boss and those who
// fight it hand to hand were pushed out of each other's reach, and stood there for ever.
const APART = 18,
  BOSS_APART = 26,
  MINI_APART = 32, // (the Granary Troll is twice as wide as a champion)
  // Seconds in which bodies standing in each other are pushed clear. By battle time, not by
  // picture: a phone that draws more often must not push a champion out of reach more often.
  PUSH = 0.05;
const room = o => (o.mini ? MINI_APART : o.boss ? BOSS_APART : APART);
/** How much further off monster g is reached, and reaches, hand to hand. */
export const wider = g => room(g) - APART;
/** How far monster g's attacks reach: its shooting range, or hand to hand. */
export const reachOf = g => g.rng || 22 + wider(g);
// Who the party marches behind: the tank, else the first still standing.
const tank0 = alive => alive.find(u => u.beh === 'tank') || alive[0];
// The player's Camp button. Waking the party puts the player in charge: left to itself it would
// go straight back to bed.
export function raidCamp() {
  if (!R?.mist || R.over || !R.speed) return;
  if (R.mist.sleepUntil) byItself(R, false);
  raidToast(toggleCamp(R));
  emit('mist:step');
}
// The clocks of the whole battle.
function tickBattle(dt) {
  R.t += dt;
  for (const k in R.buff) R.buff[k] = Math.max(0, R.buff[k] - dt);
  for (const k in R.debuff) R.debuff[k] = Math.max(0, R.debuff[k] - dt);
  R.msgT = Math.max(0, R.msgT - dt);
  if (R.msgNext && !(R.msgT > 0)) raidToast(R.msgNext);
}
// From the watchtower the party hears of a hunt a few seconds before it comes.
function towerWarns() {
  const m = R.mist;
  if (
    S.watchtower &&
    m.hunt < m.duration &&
    R.t >= m.hunt - 4 &&
    R.t < m.hunt &&
    m.warned !== m.hunt &&
    R.gobs.some(g => !g.dead && !g.aggro && !g.boss)
  ) {
    m.warned = m.hunt;
    raidToast(
      t(huntersAt(R, m.hunt) === 2 ? 'raid.mist.tower2' : 'raid.mist.tower1', {
        left: Math.ceil(m.hunt - R.t),
      }),
    );
  }
}
// Party anchor: the tank leads; the rest follow at role-based distances. Where they march to, and
// which way is behind the leader.
function formUp(alive, aggro, fighting, tank, next) {
  const lead = tank || alive[0];
  const camp =
      R.mode === 'defense' ? R.map.hold : next || R.map.camps[R.map.camps.length - 1] || R.map.exit,
    head = tank0(alive);
  // Packs sleep apart (raidWake): once the party has reached the camp, it goes on to the camp's
  // nearest sleeping monster.
  if (next && head && rdist(head, next) < 120) R.reached = next.i;
  const sleeper =
      next && head && R.reached === next.i
        ? raidNearestGob(
            head,
            R.gobs.filter(g => g.camp === next.i && !g.dead && !g.aggro),
          )
        : null,
    goal = sleeper || camp;
  // Enemy centre, used to decide what "behind the tank" means.
  const ec = fighting
    ? {
        x: aggro.reduce((a, g) => a + g.x, 0) / aggro.length,
        y: aggro.reduce((a, g) => a + g.y, 0) / aggro.length,
      }
    : goal;
  const away = (() => {
    const dx = lead.x - ec.x,
      dy = lead.y - ec.y,
      d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  })();
  return { lead, sleeper, goal, away };
}
// Wake camps the party walks into.
function wakeStep(alive) {
  R.gobs.forEach(g => {
    if (
      !g.dead &&
      !g.aggro &&
      !g.denSleeper &&
      !standsStill(g) &&
      (!R.mist || !g.returning) &&
      R.t >= g.spawnAt &&
      alive.some(
        u =>
          Math.abs(u.x - g.x) < noticesFrom(g) && // (most of the map is further off than this alone)
          rdist(u, g) < noticesFrom(g) &&
          dClear(u, g) &&
          guards(R, g, u),
      )
    )
      raidWake(g);
  });
}
// Shadow clones fight the nearest goblin until they fade.
function cloneStep(k, aggro, dt) {
  if (k.dead) return;
  k.life -= dt;
  k.cd -= dt;
  k.hitT = Math.max(0, k.hitT - dt);
  if (k.guard) return guardStep(k, dt);
  if (k.life <= 0) {
    k.dead = true;
    R.fx.push({ k: 'puff', x: k.x, y: k.y, t: 0.5 });
    return;
  }
  const g = raidNearestGob(k, aggro);
  if (!g) return;
  if (rdist(k, g) > 24 + wider(g)) raidMoveTo(k, g.x, g.y, 110, dt);
  else if (k.cd <= 0) {
    raidHurtGob(g, Math.max(1, k.atk * RAID.heroDmg - g.def), k, '');
    R.fx.push({ k: 'slash', x: g.x, y: g.y, a: k.face, t: 0.2 });
    k.cd = RAID.atkCd.melee;
  }
}
// In a dungeon break, the next wave comes early once the field is clear.
function wavesEarly() {
  if (R.mode === 'defense' && !R.gobs.some(g => !g.dead && R.t >= g.spawnAt)) {
    const nx = R.gobs.filter(g => !g.dead).reduce((a, g) => Math.min(a, g.spawnAt), Infinity);
    if (nx < Infinity) R.gobs.forEach(g => g.spawnAt === nx && (g.spawnAt = R.t));
  }
}
// Keep bodies from stacking.
function spreadBodies(alive, fighting, dt) {
  const marching = R.ex && !R.auto && (R.dest || !fighting);
  const push = Math.min(1, dt / PUSH) / 2; // (each of the two gives way by half)
  const bodies = alive.concat(
    R.clones,
    R.gobs.filter(g => !g.dead && g.aggro),
  );
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i],
        b = bodies[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy),
        m = Math.max(room(a), room(b)) - d;
      // On the march, champions slip past each other in narrow corridors.
      if (marching && a.c && b.c) continue;
      // Nobody's body stops the troll at his run (js/troll.js).
      if (a.charge || b.charge) continue;
      if (m > 0 && d > 0.01) {
        const px = (dx / d) * m * push,
          py = (dy / d) * m * push;
        // Never into a wall.
        if (dWalk(a.x - px, a.y - py, !!a.c)) {
          a.x -= px;
          a.y -= py;
        }
        if (dWalk(b.x + px, b.y + py, !!b.c)) {
          b.x += px;
          b.y += py;
        }
      }
    }
  bodies.forEach(o => {
    o.x = rclamp(o.x, 20, R.map.w - 20);
    o.y = rclamp(o.y, 20, R.map.h - 20);
  });
}
// The marks and numbers over the fight run out.
function fadeMarks(dt) {
  R.fx.forEach(f => (f.t -= dt));
  R.fx = R.fx.filter(f => f.t > 0);
  R.txt.forEach(f => {
    f.t -= dt;
    f.y -= 22 * dt;
  });
  R.txt = R.txt.filter(f => f.t > 0).slice(-60);
}
const chiefFell = () => R.mode === 'raid' && R.gobs.some(g => g.boss && !g.mini && g.dead);
// End conditions.
function endStep(alive, dt) {
  const dead = R.units.filter(u => u.dead).length;
  if (dead && !R.mist) fellInBattle(R);
  if (R.road) return roadStep();
  if (R.mode === 'street') return streetStep(dt);
  if (R.mode === 'defense') {
    if (R.gobs.every(g => g.dead)) {
      R.endT += dt;
      if (R.endT > 1.5) raidFinish(true);
    } else if (!alive.length) raidFinish(false);
    return;
  }
  if (R.mist) {
    tickContract(R, dt);
    if (dead) buryFallen(R);
    if (dead >= RAID.loseDead || dead === R.units.length) raidFinish(false);
    else if (R.t >= R.mist.duration) raidFinish(true);
    else emit('mist:step');
    return;
  }
  // Won once every room on the way is cleared; side rooms are up to you. The goblin town is won as
  // soon as its warchief falls, whoever of his is left (the owner, 30 December 2026): the player may
  // go home then, or fight on. A battle that plays itself fights to the last goblin.
  const all = R.map.camps.every(k => k.freed || k.side);
  if (!R.won && (all || chiefFell())) {
    R.won = true;
    if (R.ex && !R.auto && !delveDone()) raidToast(t(all ? 'raid.levelCleared' : 'raid.chiefDown'));
  }
  if (R.won && (R.ex && !R.auto ? delveDone() : all)) {
    R.endT += dt;
    if (R.endT > 1.5) raidFinish(true);
  } else if (dead >= RAID.loseDead || !alive.length) raidFinish(R.won);
}
/** One step of the battle, dt seconds long. (The order of all this is the order the dice are thrown
 * in: another order would deal other battles. docs/MODULES.md, section 10.) @param {number} dt */
export function raidStep(dt) {
  if (!R || R.over || RUN.hold || RUN.closed) return;
  tickBattle(dt);
  // Hunger comes first: whoever starves now takes no part in the rest of the step.
  if (R.mist) mistMeals(R, dt);
  const alive = raidAlive();
  if (!alive.length) return R.road ? roadStep() : raidFinish(R.won);
  if (R.mist) {
    delveLead();
    towerWarns();
    tripAmbush(R, alive);
    tripTick(R, dt);
  }
  raidLand();
  const aggro = raidAggro(),
    kills = R.killed;
  const fighting = aggro.length > 0,
    tank = alive.find(u => u.beh === 'tank'),
    healers = alive.filter(u => u.beh === 'healer'),
    next = R.map.camps.find(k => !k.freed && !k.side);
  if (R.ex) delveStep(dt);
  castsStep(fighting);
  snaresStep(fighting);
  gatherStep();
  classStep(dt);
  supportStep(dt);
  pathStep(dt);
  restStep();
  /** @type {import('./raidchampions.js').Step} */
  const f = {
    dt,
    alive,
    aggro,
    kills,
    fighting,
    tank,
    healers,
    ...formUp(alive, aggro, fighting, tank, next),
  };
  alive.forEach((u, idx) => championStep(f, u, idx));
  refreshEnemies(f);
  wakeStep(alive);
  R.clones.forEach(k => cloneStep(k, f.aggro, dt));
  R.clones = R.clones.filter(k => !k.dead);
  wavesEarly();
  R.gobs.forEach(g => monsterStep(g, alive, dt));
  spreadBodies(alive, fighting, dt);
  fadeMarks(dt);
  R.map.camps.forEach(k => (k.cheer = Math.max(0, k.cheer - dt)));
  endStep(alive, dt);
}
