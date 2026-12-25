// The battle simulation: each step of a fight (raidStep): the clocks, each champion's turn, each
// monster's turn, bodies kept apart, how it ends. Started by js/raid.js. Hits and damage are
// js/raidhits.js; waking, walking and who is near js/raidmove.js. Beside it: skills, spells and heals
// (js/raidskills.js, js/classskills.js, js/supportskills.js, js/selfheal.js), the monsters' casts and
// tricks (js/raidcasts.js, js/goblintricks.js), and what all of them ask (js/fightkit.js).
import { tickContract } from './contracts.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { SUPPORT } from './skills.js';
import { BAG } from './gear.js';
import { BREAK, RAID } from './dungeons.js';
import { RUN, rand, S } from './core.js';
import { kindOf } from './combat.js';
import { R, rclamp, rdist } from './raid.js';
import { raidBreach } from './raiddefense.js';
import { raidFinish } from './raidresults.js';
import { sipAlone } from './potions.js';
import { raidCastTick, raidOrder, raidUseItem } from './raidorders.js';
import { DASH } from './dash.js';
import { restStep } from './raidrest.js';
import { delveDone, delveLead, delveStep, delveUnit } from './delve.js';
import { dClear, dWalk } from './delvewalk.js';
import { selfHealStep } from './selfheal.js';
import { raidHeal, raidHealUnit, raidLand, raidSkill } from './raidskills.js';
import { monsterBlow, slowed } from './fightkit.js';
import { classStep } from './classskills.js';
import { bannerPace, inSnare, supportStep } from './supportskills.js';
import { castsAlone, castsStep, stepOut, trickStep } from './raidcasts.js';
import { roundShield, shielded, snaresStep } from './goblintricks.js';
import { gatherStep, gatherUnit } from './gather.js';

export function raidAlive() {
  return R.units.filter(u => !u.dead);
}
export function raidAggro() {
  return R.gobs.filter(g => !g.dead && g.aggro);
}
export function raidToast(m) {
  R.msg = m;
  R.msgT = 3;
}
// Bodies are kept this far apart (the end of raidStep). A boss is wider than the others, so it is
// reached, and reaches, from that much further off: with one reach for all, a boss and those who
// fight it hand to hand were pushed out of each other's reach, and stood there for ever.
const APART = 18,
  BOSS_APART = 26,
  // Seconds in which bodies standing in each other are pushed clear. By battle time, not by
  // picture: a phone that draws more often must not push a champion out of reach more often.
  PUSH = 0.05;
/** How much further off monster g is reached, and reaches, hand to hand. */
export const wider = g => (g.boss ? BOSS_APART - APART : 0);
/** How far monster g's attacks reach: its shooting range, or hand to hand. */
const reachOf = g => g.rng || 22 + wider(g);
// Whether champion u stands where awake monster g could attack them: within its reach (close by
// for a melee monster, its shooting range for archers and casters) with a clear line to them.
const inReachOf = (g, u) =>
  !g.dead && rdist(g, u) <= reachOf(g) + RAID.calmReach && (!R.ex || dClear(g, u));
// Who the party marches behind: the tank, else the first still standing.
const tank0 = alive => alive.find(u => u.beh === 'tank') || alive[0];
import { mistMeals } from './mist.js';
import { tankFoe } from './aggro.js';
import { closeIn, standBack } from './fightstand.js';
import { guards } from './mistfoes.js';
import { toggleCamp, huntersAt, exhausted } from './camping.js';
import { buryFallen, tripAmbush } from './trip.js';
import { fellInBattle } from './burial.js';
import { byItself } from './tripmind.js';
import { tripTick } from './triptick.js';
import { guardStep, streetStep } from './openingstreet.js';
import { raidAfflict, raidAilMul, raidHurtGob, raidHurtUnit, raidStrike } from './raidhits.js';
import { raidMoveTo, raidNearestGob, raidPriorityTarget, raidWake } from './raidmove.js';
// The monster champion u is on already, for choosing their next: they keep to it (but not to one
// whose shield is up to them: js/goblintricks.js).
const kept = u => (u.fights && !u.fights.dead && !shielded(u.fights, u) ? u.fights : null);
// A warning locks onto a point. Moving out works even without a dash (js/dash.js).
const warnCircle = () => raidToast(t('raid.circle'));
// The player's Camp button. Waking the party puts the player in charge: left to itself it would
// go straight back to bed.
export function raidCamp() {
  if (!R?.mist || R.over || !R.speed) return;
  if (R.mist.sleepUntil) byItself(R, false);
  raidToast(toggleCamp(R));
  emit('mist:step');
}
export function raidStep(dt) {
  if (!R || R.over || RUN.hold || RUN.closed) return;
  R.t += dt;
  for (const k in R.buff) R.buff[k] = Math.max(0, R.buff[k] - dt);
  for (const k in R.debuff) R.debuff[k] = Math.max(0, R.debuff[k] - dt);
  R.msgT = Math.max(0, R.msgT - dt);
  // Hunger comes first: whoever starves now takes no part in the rest of the step.
  if (R.mist) mistMeals(R, dt);
  const alive = raidAlive();
  if (!alive.length) return raidFinish(R.won);
  if (R.mist) {
    delveLead();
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
    tripAmbush(R, alive);
    tripTick(R, dt);
  }
  raidLand();
  let aggro = raidAggro(),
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
  restStep();
  // Party anchor: the tank leads; the rest follow at role-based distances.
  const lead = tank || alive[0];
  const camp = R.mode === 'defense' ? R.map.hold : next || R.map.camps[R.map.camps.length - 1],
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
  // The first champion or their skill can kill a target earlier in this
  // same step. Do not waste the next champion's attack or mana on it.
  function refreshEnemies() {
    if (kills !== R.killed) {
      aggro = aggro.filter(g => !g.dead);
      kills = R.killed;
    }
  }
  alive.forEach((u, idx) => {
    refreshEnemies();
    u.cd -=
      (exhausted(R.mist) ? 0.8 : 1) *
      (dt / (R.buff.Haste > 0 ? SUPPORT.Haste : 1)) *
      bannerPace(u) *
      raidAilMul(u, 'slow');
    u.scd -= dt;
    u.hitT = Math.max(0, u.hitT - dt);
    if (u.tagT) u.tagT = Math.max(0, u.tagT - dt);
    if (!u.tagT) u.tag = '';
    // Out of combat: a champion who for RAID.calm seconds has not attacked, cast a spell (spent
    // mana), been hit or been a monster's target. Only then do their health and mana slowly
    // refill; in combat, health comes back only from a healer's spells, potions and what their own
    // skill or gear gives (js/selfheal.js), and mana only from a mana potion.
    if (u.mp < (u.mpWas ?? u.mp) || aggro.some(g => g.tgt === u || inReachOf(g, u))) u.calm = 0;
    u.calm = (u.calm || 0) + dt;
    if (u.calm >= RAID.calm) {
      u.mp = Math.min(u.mmax, u.mp + RAID.manaRest[u.beh] * dt);
      u.hp = Math.min(u.max, u.hp + u.max * RAID.hpRest * dt);
    }
    u.mpWas = u.mp;
    u.hid = Math.max(0, (u.hid || 0) - dt);
    u.wall = Math.max(0, (u.wall || 0) - dt);
    u.wcd = Math.max(0, (u.wcd || 0) - dt);
    u.ccd = Math.max(0, (u.ccd || 0) - dt);
    u.bcd = Math.max(0, (u.bcd || 0) - dt);
    u.kcd = Math.max(0, (u.kcd || 0) - dt);
    u.bubT = Math.max(0, (u.bubT || 0) - dt);
    if (!u.bubT) u.bub = 0;
    for (const id in u.hcd) u.hcd[id] -= dt;
    (u.hots || []).forEach(h => {
      h.left -= dt;
      h.next -= dt;
      if (h.next <= 0) {
        h.next += 1;
        raidHealUnit(h.from, u, h.amt, true);
      }
    });
    u.hots = (u.hots || []).filter(h => h.left > 0);
    // Ailments wear off; those that hurt (a bleed, poison) take their health every second.
    (u.ails || []).forEach(a => {
      a.left -= dt;
      a.next -= dt;
      if (a.next <= 0 && a.amt) {
        a.next += 1;
        raidHurtUnit(u, a.amt, a.from, 'ail');
      }
    });
    u.ails = (u.ails || []).filter(a => a.left > 0);
    if (u.dead) return;
    selfHealStep(u, dt);
    u.bagCd = Math.max(0, u.bagCd - dt);
    u.hgcd = Math.max(0, (u.hgcd || 0) - dt);
    if (R.mist?.sleepUntil) {
      u.state = 'hold';
      return;
    }
    // On auto, champions drink a potion from their own bag when close to falling.
    if (fighting && !u.manual && u.hp / u.max < BAG.autoAt && u.bagCd <= 0) {
      const i = sipAlone(u.c, u.hp / u.max);
      if (i >= 0) raidUseItem(u, i);
    }
    if (u.dash) {
      if (raidMoveTo(u, u.dash.x, u.dash.y, DASH.speed, dt) || R.t >= u.dash.end) {
        u.dash = null;
        u.home = { x: u.x, y: u.y };
      }
      return;
    }
    if (u.rush) return; // (js/classskills.js runs them at their monster)
    if (!u.order && u.evadeUntil > R.t) return;
    if (stepOut(u, dt) || gatherUnit(u, dt)) return;
    if (u.order && raidOrder(u, aggro, alive, fighting, dt)) return;
    // A long heal begun with no monster awake goes on to its end like any other.
    if (R.ex && !R.auto && !fighting && raidCastTick(u, Infinity, dt)) return;
    // Exploring: the party goes only where you send it (js/delve.js).
    if (R.ex && !R.auto && delveUnit(u, aggro, alive, fighting, dt)) return;
    const side = ((idx % 3) - 1) * 34;
    if (!fighting) {
      // March in formation toward the next camp.
      if (u === lead) {
        const d = rdist(u, goal);
        if (d > 40) raidMoveTo(u, goal.x, goal.y, u.spd * 0.9, dt);
      } else {
        const back = R.plan
          ? u.slot.depth - lead.slot.depth
          : u.beh === 'melee'
            ? 40
            : u.beh === 'tank'
              ? 20
              : 80;
        const lane = R.plan ? u.slot.side - lead.slot.side : -side;
        raidMoveTo(
          u,
          lead.x + away.x * back + away.y * lane,
          lead.y + away.y * back - away.x * lane,
          u.spd,
          dt,
        );
      }
      u.state = 'march';
      return;
    }
    if (!aggro.length) return;
    if (castsAlone(u)) raidSkill(u, aggro);
    refreshEnemies();
    const near = raidNearestGob(u, aggro);
    if (!near) return;
    if (roundShield(u, aggro, dt)) return;
    const nd = rdist(u, near);
    if (u.beh === 'tank') {
      // Peel: go for goblins chasing anyone else first.
      // (With a plan: by the aggro bars, js/aggro.js.)
      const lost = R.plan ? tankFoe(u, aggro, R.ex && !R.auto ? R.lead : null) : null;
      const peel = R.plan
        ? lost?.g
        : aggro
            .filter(g => g.tgt && g.tgt !== u && !g.tgt.dead)
            .sort((a, b) => rdist(a, a.tgt) - rdist(b, b.tgt))[0];
      const foe = peel || near;
      u.state = peel && lost?.lost !== false ? 'peel' : 'hold';
      if (closeIn(u, foe, 26 + wider(foe), alive, dt) && u.cd <= 0) {
        raidStrike(u, foe);
        u.cd = RAID.atkCd.tank;
      }
    } else if (u.beh === 'melee') {
      if (u.retreat && (u.hp / u.max >= RAID.returnAt || !healers.some(h => !h.dead)))
        u.retreat = false;
      if (!u.retreat && u.hp / u.max < RAID.retreatAt && healers.some(h => !h.dead)) {
        u.retreat = true;
        u.tag = t('raid.state.retreat');
        u.tagT = 1.5;
      }
      if (u.retreat) {
        const h = raidNearestGob(u, healers);
        raidMoveTo(u, h.x + away.x * 20 + side * 0.3, h.y + away.y * 20, u.spd * 1.1, dt);
        u.state = 'retreat';
        return;
      }
      const foe = R.plan
        ? raidPriorityTarget(u, aggro, tank, R.plan.priority, nd + 45, kept(u)) || near
        : (tank &&
            aggro.filter(g => g.tgt === tank).sort((a, b) => rdist(a, u) - rdist(b, u))[0]) ||
          near;
      u.state = 'fight';
      if (closeIn(u, foe, 24 + wider(foe), alive, dt) && u.cd <= 0) {
        raidStrike(u, foe);
        u.cd = RAID.atkCd.melee;
      }
    } else {
      // Ranged and healers stay back and kite anything that gets into melee range.
      if (raidCastTick(u, nd, dt)) return;
      const want = u.beh === 'healer' ? RAID.healerBack : RAID.rangedBack;
      // (Without a tank the first of the party is the one the others gather round, and "so far
      // behind the leader" is behind themselves: they would back away without end.)
      const spot = {
          x: lead.x + away.x * want - away.y * side,
          y: lead.y + away.y * want + away.x * side,
        },
        placed = RAID.firstStands && u === lead && nd >= want;
      u.state = standBack(u, spot, near, nd, aggro, away, placed, dt);
      if (u.state === 'kite') u.kites = (u.kites || 0) + dt;
      if (u.beh === 'healer') {
        if (!(castsAlone(u) && raidHeal(u, alive, aggro)) && u.cd <= 0 && nd < RAID.shootRange) {
          raidStrike(u, near);
          u.cd = RAID.atkCd.ranged;
        }
      } else if (u.cd <= 0) {
        const foe = R.plan
          ? raidPriorityTarget(u, aggro, tank, R.plan.priority, RAID.shootRange, kept(u))
          : (tank && aggro.filter(g => g.tgt === tank && rdist(g, u) < RAID.shootRange)[0]) ||
            raidNearestGob(u, aggro, RAID.shootRange);
        if (foe) {
          u.fights = foe;
          raidStrike(u, foe);
          u.cd = RAID.atkCd.ranged;
        } else if (near) raidMoveTo(u, near.x, near.y, u.spd, dt);
      }
    }
  });
  refreshEnemies();
  // Wake camps the party walks into.
  R.gobs.forEach(g => {
    if (
      !g.dead &&
      !g.aggro &&
      (!R.mist || !g.returning) &&
      R.t >= g.spawnAt &&
      alive.some(u => rdist(u, g) < RAID.aggroR && dClear(u, g) && guards(R, g, u))
    )
      raidWake(g);
  });
  // Shadow clones fight the nearest goblin until they fade.
  R.clones.forEach(k => {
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
  });
  R.clones = R.clones.filter(k => !k.dead);
  // In a dungeon break, the next wave comes early once the field is clear.
  if (R.mode === 'defense' && !R.gobs.some(g => !g.dead && R.t >= g.spawnAt)) {
    const nx = R.gobs.filter(g => !g.dead).reduce((a, g) => Math.min(a, g.spawnAt), Infinity);
    if (nx < Infinity) R.gobs.forEach(g => g.spawnAt === nx && (g.spawnAt = R.t));
  }
  // Goblins.
  R.gobs.forEach(g => {
    if (g.dead || R.t < g.spawnAt) return;
    g.hitT = Math.max(0, g.hitT - dt);
    g.cd -= dt;
    g.slow = Math.max(0, g.slow - dt);
    g.wob += dt * 6;
    if (g.dots && g.dots.length) {
      g.dots.forEach(d => {
        d.left -= dt;
        d.next -= dt;
        if (d.next <= 0 && !g.dead) {
          d.next += 1;
          raidHurtGob(g, d.amt, d.from, 'bleed');
        }
      });
      if (g.dead) return; // A fatal bleed ends the monster's turn.
      g.dots = g.dots.filter(d => d.left > 0);
    }
    if (!g.aggro) {
      // Invaders march on the town gate until someone stops them.
      if (R.mode === 'defense') {
        const gt = R.map.gate,
          tx = gt.x + ((g.wob * 7) % 80) - 40;
        if (g.y > gt.y + 28) g.gateT = (g.gateT || 0) + dt;
        if (
          raidMoveTo(g, tx, gt.y + 30, g.spd * BREAK.march * (g.slow > 0 ? SUPPORT.Slow : 1), dt) ||
          g.gateT > BREAK.atGate
        )
          raidBreach(g);
      }
      return;
    }
    if (R.mode === 'defense' && g.y > R.map.gate.y + 20) return raidBreach(g);
    g.taunt = Math.max(0, g.taunt - dt);
    if (trickStep(g, alive, dt) || inSnare(g)) return;
    if (g.windup) {
      const zone = g.windup;
      if (R.t >= zone.end) {
        g.windup = null;
        g.cd = (g.mcd || R.mcd) / (R.debuff.Slow > 0 ? SUPPORT.Slow : 1);
        emit('fx', 'slam', zone.x, zone.y, zone.radius);
        const ail = g.boss && kindOf(g).inflict;
        for (const u of alive) {
          // (Whoever is dashing: where they are going to.)
          const at = u.dash || u;
          if (!u.dead && rdist(at, zone) < zone.radius && dClear(g, at)) {
            raidHurtUnit(
              u,
              monsterBlow(
                g,
                (u === zone.target ? RAID.circle.blow : RAID.circle.beside) *
                  (g.boss ? RAID.bossBlow : 1),
              ),
              g,
              'slam',
            );
            // A boss strikes only this way, so its bleed or chill comes with it.
            if (ail && !u.dead && rand() < ail[1]) raidAfflict(u, g, ail[0]);
          }
        }
      }
      return;
    }
    if (g.taunt > 0 && g.tgt && !g.tgt.dead) {
      // stay on the taunting tank
    } else {
      let best = null,
        bv = -1;
      g.threat.forEach((v, u) => {
        if (!u.dead && !(u.hid > 0) && v > bv) {
          bv = v;
          best = u;
        }
      });
      g.tgt =
        best ||
        raidNearestGob(g, alive.filter(u => !(u.hid > 0)).concat(R.clones.filter(k => !k.dead)));
      if (g.tgt && !g.threat.size) g.threat.set(g.tgt, 1);
    }
    const t = g.tgt;
    if (!t || t.dead) return;
    const d = rdist(g, t);
    const slow = slowed(g);
    // Melee monsters close in; archers and casters attack from their range.
    if (R.ex && g.rng && d < 54 && !g.taunt) {
      const p = {
        x: g.x + ((g.x - t.x) / Math.max(1, d)) * 26,
        y: g.y + ((g.y - t.y) / Math.max(1, d)) * 26,
      };
      if (p.x > 20 && p.x < R.map.w - 20 && p.y > 20 && p.y < R.map.h - 20 && dClear(g, p))
        raidMoveTo(g, p.x, p.y, g.spd * slow * 0.65, dt);
    }
    if (d > reachOf(g)) {
      const wing = R.ex && !g.rng && !g.taunt && d > 52 && d < 150 ? g.wing * 28 : 0;
      const p = { x: t.x + ((t.y - g.y) / d) * wing, y: t.y - ((t.x - g.x) / d) * wing };
      const aim = wing && dClear(g, p) ? p : t;
      raidMoveTo(g, aim.x, aim.y, g.spd * slow, dt);
    } else if (R.ex && g.cd <= 0 && !t.clone && (g.boss || (g.captain && !g.warned))) {
      g.windup = {
        target: t,
        x: t.x,
        y: t.y,
        radius: g.boss ? RAID.circle.boss : RAID.circle.r,
        from: R.t,
        end: R.t + RAID.circle.time,
      };
      g.warned = true;
      if (!R.auto) {
        warnCircle();
        emit('sound', 'warn');
      }
    } else if (g.cd <= 0) {
      const K = kindOf(g);
      if (g.rng)
        R.fx.push(
          K.shot === 'bolt'
            ? { k: 'bolt', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.22, col: K.sc || '#b07cff' }
            : { k: 'arrow', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.18, n: 1 },
        );
      else emit('fx', 'lunge', g, t);
      raidHurtUnit(
        t,
        monsterBlow(g, !(R.debuff.Silence > 0) && rand() < RAID.crit.foe ? RAID.crit.foeBlow : 1),
        g,
      );
      // Some monsters' hits leave an ailment (a dire wolf's bite may make them bleed).
      if (K.inflict && !t.dead && !t.dash && rand() < K.inflict[1]) raidAfflict(t, g, K.inflict[0]);
      g.cd = ((g.mcd || R.mcd) * (g.boss ? 1.3 : 1)) / slow;
      if (!g.rng) R.fx.push({ k: 'claw', x: t.x, y: t.y, t: 0.15 });
    }
  });
  // Keep bodies from stacking.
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
        m = (a.boss || b.boss ? BOSS_APART : APART) - d;
      // On the march, champions slip past each other in narrow corridors.
      if (marching && a.c && b.c) continue;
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
  R.fx.forEach(f => (f.t -= dt));
  R.fx = R.fx.filter(f => f.t > 0);
  R.txt.forEach(f => {
    f.t -= dt;
    f.y -= 22 * dt;
  });
  R.txt = R.txt.filter(f => f.t > 0).slice(-60);
  R.map.camps.forEach(k => (k.cheer = Math.max(0, k.cheer - dt)));
  // End conditions.
  const dead = R.units.filter(u => u.dead).length;
  if (dead && !R.mist) fellInBattle(R);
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
  // Won once every room on the way is cleared; side rooms are up to you.
  if (!R.won && R.map.camps.every(k => k.freed || k.side)) {
    R.won = true;
    if (R.ex && !R.auto && !delveDone()) raidToast(t('raid.levelCleared'));
  }
  if (R.won && (!R.ex || R.auto || delveDone())) {
    R.endT += dt;
    if (R.endT > 1.5) raidFinish(true);
  } else if (dead >= RAID.loseDead || !alive.length) raidFinish(R.won);
}
