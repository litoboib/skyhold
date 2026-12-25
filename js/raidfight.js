// The battle simulation: each step of a fight (raidStep), hits and damage, monsters waking and
// moving, champions' basic attacks. Started by js/raid.js. Beside it: skills, spells and heals
// (js/raidskills.js, js/classskills.js, js/supportskills.js, js/selfheal.js), the monsters' casts and
// tricks (js/raidcasts.js, js/goblintricks.js), and what all of them ask (js/fightkit.js).
import { loadInfo, itemWeight } from './pack.js';
import { tickContract } from './contracts.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { SUPPORT } from './skills.js';
import { BAG, ENCHANT } from './gear.js';
import { BREAK, RAID } from './dungeons.js';
import { AILMENTS, FXCOL } from './monsters.js';
import { RUN, rand, S } from './core.js';
import { newItem, gradeName } from './inventory.js';
import { remember, relAdd, relV } from './relationships.js';
import { accOf, elMul, famOf, hitChance, kindOf } from './combat.js';
import { R, RCOL, rclamp, rdist } from './raid.js';
import { raidBreach } from './raiddefense.js';
import { raidFinish } from './raidresults.js';
import { sipAlone } from './potions.js';
import { raidCastTick, raidOrder, raidUseItem } from './raidorders.js';
import { DASH, dashFree } from './dash.js';
import { restStep } from './raidrest.js';
import { delveDone, delveLead, delveStep, delveUnit } from './delve.js';
import { dClear, dMoveTo, dWalk } from './delvewalk.js';
import { leechHit, selfHealStep } from './selfheal.js';
import { raidHeal, raidHealUnit, raidLand, raidSkill } from './raidskills.js';
import { monsterBlow, slowed } from './fightkit.js';
import { classStep, gritted, openWound, pace, raiseByChance } from './classskills.js';
import { bannerPace, inSnare, supportStep } from './supportskills.js';
import { castsAlone, castsStep, stepOut, trickStep } from './raidcasts.js';
import {
  heldFast,
  lineZones,
  pastShield,
  roundShield,
  roundSnares,
  snaresStep,
} from './goblintricks.js';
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
export function raidHurtGob(g, d, u, kind) {
  if (g.dead) return;
  if (u) u.calm = 0; // attacking puts a champion in combat (see raidStep)
  if (R.debuff.Wither > 0) d *= SUPPORT.Wither;
  if (u && u.rune && u.rune.els.includes(famOf(g.family || R.mon).weak)) d *= 1 + ENCHANT.weak;
  if (u && u.c && u.c.legend === 'emberlyn' && !u.clone) d *= 2 - u.hp / u.max;
  if (u && u.ails) d *= raidAilMul(u, 'weak');
  // Count landed hits, never missed shots or damage over time.
  if (R.ex && u?.c && !u.clone && (kind === '' || kind === 'crit')) {
    const last = g.lastHit;
    if (
      last &&
      last.u !== u &&
      !last.u.dead &&
      R.t - last.at < RAID.combo.within &&
      R.t >= (g.comboAt || 0) &&
      (relV(last.u.name, u.name) >= RAID.combo.friends || last.u.beh === 'tank' || u.beh === 'tank')
    ) {
      d *= RAID.combo.blow;
      g.comboAt = R.t + RAID.combo.every;
      R.txt.push({ x: g.x, y: g.y - 34, s: t('raid.linked'), col: '#ffde78', big: true, t: 1 });
      if (!R.auto) emit('sound', 'linked');
    }
    g.lastHit = { u, at: R.t };
  }
  if (kind === '' || kind === 'crit') d = pastShield(g, d, u);
  leechHit(u, g, d, kind);
  g.hp -= d;
  g.hitT = 0.15;
  if (kind !== 'bleed')
    emit('fx', 'hit', g, u, FXCOL[g.family || R.mon] || '#d0453a', kind === 'crit');
  if (!g.aggro) raidWake(g);
  if (u) g.threat.set(u, (g.threat.get(u) || 0) + d * (u.beh === 'tank' ? RAID.tankThreat : 1));
  if (d >= 1 && kind !== 'burst')
    R.txt.push({
      x: g.x,
      y: g.y - 14,
      s: Math.round(d) + '',
      col: kind === 'crit' ? '#ffd34d' : kind === 'bleed' ? '#ff4d5e' : '#fff',
      big: kind === 'crit',
      t: 0.8,
    });
  if (g.hp <= 0) {
    g.dead = true;
    R.killed++;
    if (R.mist) {
      R.mist.crystals += g.crystals;
      emit('loot', g, g.crystals);
      if (rand() < 0.08) {
        const gear = newItem(R.LS);
        if (loadInfo(R).free < itemWeight(gear))
          raidToast(t('field.noGear', { name: gradeName(gear) }));
        else {
          R.mist.gear.push(gear);
          note(R, t('raid.mist.found', { item: gradeName(gear) }));
        }
      }
      if (g.boss) note(R, t('trip.slew', { name: kindOf(g).n }));
    }
    raiseByChance(u, g);
    R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
    emit(
      'fx',
      'burst',
      g.x,
      g.y,
      FXCOL[g.family || R.mon] || '#d0453a',
      g.boss ? 26 : 9,
      g.boss ? 120 : 70,
    );
    if (g.boss) emit('fx', 'shake', 7);
    const left = R.gobs.filter(x => !x.dead && x.camp === g.camp).length;
    if (!left) {
      const k = R.map.camps[g.camp];
      k.freed = true;
      k.cheer = 4;
      raidToast(
        t(
          R.mode === 'raid'
            ? 'raid.liberated'
            : R.mode === 'defense'
              ? 'raid.stopped'
              : 'raid.campCleared',
          {
            name: k.name,
          },
        ),
      );
      // The last district already gets the battle victory fanfare.
      if (R.mode !== 'raid') emit('sound', 'win');
      else if (!R.auto && R.map.camps.some(c => !c.freed)) emit('sound', 'liberate');
    }
  }
}
// Ailment id (AILMENTS) on champion u from monster g; the same one again starts it over.
export function raidAfflict(u, g, id) {
  const A = AILMENTS[id];
  u.ails = (u.ails || []).filter(a => a.id !== id);
  u.ails.push({ id, amt: A.eff === 'dot' ? g.atk * A.pow : 0, left: A.dur, next: 1, from: g });
}
// What champion u's ailments of one effect ('slow', 'weak') leave of their speed or damage:
// 1 with none, less with each.
export const raidAilMul = (u, eff) =>
  (u.ails || []).reduce(
    (m, a) => (AILMENTS[a.id].eff === eff ? m * (1 - AILMENTS[a.id].pow) : m),
    1,
  );
// kind 'ail': health lost to an ailment (a bleed...), which armor, walls and wards do not lessen
// and no friend can step in front of. Kind 'slam': a red circle, which alone reaches a dashing one.
export function raidHurtUnit(u, d, from, kind) {
  // (Not a Shoulder Charge, js/classskills.js: whoever runs at a monster can be hit.)
  if (u.dead || (u.dash && !kind)) return;
  u.calm = 0; // in combat (see raidStep)
  if (kind === 'ail') d = Math.max(1, Math.round(d));
  else
    d = Math.max(
      1,
      Math.round(
        d *
          (u.wall > 0 ? RAID.wallTakes : 1) *
          gritted(u) *
          (R.buff.Ward > 0 ? SUPPORT.Ward : 1) *
          (u.c && u.c.legend === 'emberlyn' && !u.clone ? 0.75 : 1) -
          u.def,
      ),
    );
  // A close friend may throw themselves in front of a killing blow, once per battle.
  if (kind !== 'ail' && !u.clone && u.hp + (u.sh || 0) + (u.bub || 0) - d <= 0 && !u.saved) {
    const bf = raidAlive().find(
      o =>
        o !== u &&
        relV(o.name, u.name) >= RAID.save.friends &&
        o.hp > d &&
        rdist(o, u) < RAID.save.r,
    );
    if (bf && rand() < RAID.save.chance) {
      u.saved = 1;
      remember(u.c, { kind: 'rescue', who: bf.name });
      bf.hp -= Math.round(d * RAID.save.takes);
      R.saves.push(t('raid.threw', { a: bf.name, b: u.name }));
      raidToast(t('raid.shields', { a: bf.name, b: u.name }));
      relAdd(bf.name, u.name, 10);
      return;
    }
  }
  // A healer's Shield Bubble soaks damage first, then a Vigor shield.
  const bb = Math.min(u.bub || 0, d);
  if (bb) u.bub -= bb;
  d -= bb;
  const ab = Math.min(u.sh || 0, d);
  if (ab) u.sh -= ab;
  d -= ab;
  u.hp -= d;
  u.hitT = 0.15;
  if (kind !== 'ail')
    emit('fx', 'hit', u, from, '#e04a3a', d > u.max * 0.18 || (from && from.boss));
  u.hits = (u.hits || 0) + 1;
  R.txt.push({
    x: u.x,
    y: u.y - 16,
    s: '-' + d,
    col: kind === 'ail' ? '#ff4d5e' : '#ff8a7a',
    t: 0.8,
  });
  if (u.hp > 0) return;
  u.foe = from?.k; // for the memorial (js/burial.js)
  raidFall(u, t(u.minion ? 'raid.crumbles' : 'raid.fell', { name: u.name }));
}
// Champion u falls. (Shadow clones and the risen go the same way, clones without a word.)
export function raidFall(u, say) {
  u.hp = 0;
  u.dead = true;
  u.diedAt = R.map.camps.findIndex(k => !k.freed);
  if (!u.clone || u.minion) raidToast(say);
  emit('fx', 'burst', u.x, u.y, '#9a948c', 14, 60);
  emit('fx', 'shake', 5);
  if (!R.auto && (!u.clone || u.minion)) emit('sound', 'fallen');
  R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.8 });
}
// Monster w has noticed the party: it wakes with its own pack, and any sleeping monster standing
// within RAID.packCall of one of them joins in. The rest of the room sleeps on, so a careful
// party can pull one pack at a time. (Bosses and dungeon-break waves wake their whole camp.)
export function raidWake(w) {
  const woke = [],
    wake = g => {
      if (g.dead || g.aggro || R.t < g.spawnAt) return;
      if (R.mist) g.returning = false;
      g.aggro = true;
      woke.push(g);
      const near = raidAlive().reduce((a, u) => (!a || rdist(u, g) < rdist(a, g) ? u : a), null);
      if (near) g.threat.set(near, 5);
    };
  const whole = w.boss || w.pack == null || w.pack < 0 || R.mode === 'defense';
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
  if (R?.mist && o.c && !o.clone && loadInfo(R).heavy) spd *= 0.85;
  if (o.ails && o.ails.length) spd *= raidAilMul(o, 'slow');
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
// Only automatic basic attacks use this policy. Orders, aimed spells and the
// nearest-enemy button have their own targets. A melee attacker won't cross
// the whole battlefield to finish a distant enemy.
export function raidPriorityTarget(u, enemies, tank, priority, limit) {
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
    if (value < score || (value === score && d < distance)) {
      best = g;
      score = value;
      distance = d;
    }
  }
  return best;
}

// Prefer an imminent hit on a healer or a wounded ally to chasing a distant
// monster. Real party members take precedence over summoned decoys.
function intercept(u, enemies) {
  let best = /** @type {any} */ (null),
    score = Infinity;
  for (const g of enemies) {
    const ally = g.tgt;
    if (g.dead || !ally || ally.dead || ally === u || ally.clone || ally.beh === 'tank') continue;
    const gap = Math.max(0, rdist(g, ally) - reachOf(g));
    const cost =
      gap +
      rdist(u, g) * 0.35 -
      (ally.beh === 'healer' ? 30 : 0) -
      (ally.hp / ally.max < RAID.retreatAt ? 40 : 0);
    if (cost < score) {
      best = g;
      score = cost;
    }
  }
  return best;
}
// Damage bonus from the enhancers' active skills.
export function raidBuffMul() {
  const B = R.buff;
  return (
    (B.Fury > 0 ? SUPPORT.Fury : 1) *
    (B.Focus > 0 ? SUPPORT.Focus : 1) *
    (B.Pierce > 0 ? SUPPORT.Pierce : 1)
  );
}
/** What monster g's armor takes off a blow now. */
export const armorOf = g => (R.buff.Pierce > 0 ? 0 : g.def);
// Whether champion u's ranged shot lands on monster g: accuracy against the monster's agility
// (RAID.acc). A dodged shot still puts both in the fight and shows "Miss".
export function raidShotLands(u, g) {
  if (R.buff.Focus > 0) return true;
  const p = hitChance(accOf(u.c), g.agi || 0) / 100;
  if (rand() < p) return true;
  u.calm = 0;
  if (!g.aggro) raidWake(g);
  if (!g.threat.has(u)) g.threat.set(u, 1);
  R.missed = (R.missed || 0) + 1;
  R.txt.push({ x: g.x, y: g.y - 14, s: t('raid.miss'), col: '#b8c0cc', t: 0.8 });
  return false;
}
// A warning locks onto a point. Moving out works even without a dash (js/dash.js).
const warnCircle = () => raidToast(t('raid.circle'));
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
// One attack from champion u against monster g.
export function raidStrike(u, g) {
  const B = R.buff,
    crit =
      openWound(u, g) ||
      rand() <
        RAID.crit.chance +
          (u.c.cls === 'Assassin' ? RAID.crit.assassin : 0) +
          ((u.rw && u.rw.crit) || 0) +
          ((u.rune && u.rune.crit) || 0) +
          (B.Edge > 0 ? SUPPORT.Edge : 0);
  const cm = crit
      ? (u.c.cls === 'Assassin' ? RAID.crit.deep : RAID.crit.blow) +
        (B.Edge > 0 ? RAID.crit.edge : 0)
      : 1,
    rm = raidBuffMul() * (u.c.el ? elMul(u.c.el, g.family || R.mon) : 1) * (u.ambush || 1),
    pierce =
      B.Pierce > 0 || u.c.cls === 'Mage' || u.c.cls === 'Necromancer' || (u.rw && u.rw.pierce);
  const hit = s => Math.max(1, u.atk * s * cm * rm * RAID.heroDmg - (pierce ? 0 : g.def));
  u.ambush = 0;
  emit('fx', 'lunge', u, g);
  if (u.rw) {
    for (let i = 0; i < u.rw.shots; i++)
      if (raidShotLands(u, g)) raidHurtGob(g, hit(u.rw.hit), u, crit ? 'crit' : '');
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: u.rw.shots });
  } else if (u.beh === 'ranged' || u.beh === 'healer') {
    const lands = raidShotLands(u, g);
    if (lands) raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    if (lands && u.c.cls === 'Mage')
      R.gobs.forEach(o => {
        // (Not one of a wave that has not come yet.)
        if (o !== g && !o.dead && !(R.t < o.spawnAt) && rdist(o, g) < RAID.splash.r)
          raidHurtGob(o, hit(RAID.splash.pow), u, '');
      });
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.22, col: RCOL[u.c.role] });
  } else {
    raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    R.fx.push({ k: 'slash', x: g.x, y: g.y, a: u.face, t: 0.2 });
  }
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
import { mistMeals, note } from './mist.js';
import { guards } from './mistfoes.js';
import { toggleCamp, huntersAt, exhausted } from './camping.js';
import { buryFallen, tripAmbush } from './trip.js';
import { fellInBattle } from './burial.js';
import { byItself } from './tripmind.js';
import { tripTick } from './triptick.js';
import { guardStep, streetStep } from './openingstreet.js';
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
      const peel = R.plan
        ? intercept(u, aggro)
        : aggro
            .filter(g => g.tgt && g.tgt !== u && !g.tgt.dead)
            .sort((a, b) => rdist(a, a.tgt) - rdist(b, b.tgt))[0];
      const foe = peel || near;
      u.state = peel ? 'peel' : 'hold';
      if (rdist(u, foe) > 26 + wider(foe)) raidMoveTo(u, foe.x, foe.y, u.spd, dt);
      else if (u.cd <= 0) {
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
        ? raidPriorityTarget(u, aggro, tank, R.plan.priority, nd + 45) || near
        : (tank &&
            aggro.filter(g => g.tgt === tank).sort((a, b) => rdist(a, u) - rdist(b, u))[0]) ||
          near;
      u.state = 'fight';
      if (rdist(u, foe) > 24 + wider(foe)) raidMoveTo(u, foe.x, foe.y, u.spd, dt);
      else if (u.cd <= 0) {
        raidStrike(u, foe);
        u.cd = RAID.atkCd.melee;
      }
    } else {
      // Ranged and healers stay back and kite anything that gets into melee range.
      if (raidCastTick(u, nd, dt)) return;
      const want = u.beh === 'healer' ? RAID.healerBack : RAID.rangedBack;
      if (nd < RAID.kiteAt) {
        const dx = u.x - near.x,
          dy = u.y - near.y,
          d = Math.hypot(dx, dy) || 1;
        raidMoveTo(
          u,
          u.x + (dx / d) * 60 + away.x * 30,
          u.y + (dy / d) * 60 + away.y * 30,
          u.spd * 1.15,
          dt,
        );
        u.state = 'kite';
        u.kites = (u.kites || 0) + dt;
      } else {
        const px = lead.x + away.x * want - away.y * side,
          py = lead.y + away.y * want + away.x * side;
        // (Without a tank the first of the party is the one the others gather round, and "so far
        // behind the leader" is behind themselves: they would back away without end.)
        const placed = RAID.firstStands && u === lead && nd >= want;
        if (!placed && rdist(u, { x: px, y: py }) > 12) raidMoveTo(u, px, py, u.spd, dt);
        u.state = 'back';
      }
      if (u.beh === 'healer') {
        if (!(castsAlone(u) && raidHeal(u, alive, aggro)) && u.cd <= 0 && nd < RAID.shootRange) {
          raidStrike(u, near);
          u.cd = RAID.atkCd.ranged;
        }
      } else if (u.cd <= 0) {
        const foe = R.plan
          ? raidPriorityTarget(u, aggro, tank, R.plan.priority, RAID.shootRange)
          : (tank && aggro.filter(g => g.tgt === tank && rdist(g, u) < RAID.shootRange)[0]) ||
            raidNearestGob(u, aggro, RAID.shootRange);
        if (foe) {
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
