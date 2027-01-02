// One champion's turn in a step of the battle (js/raidfight.js): their clocks, what heals and hurts them
// over time, the order they were given, the march, and how a tank, a fighter and those who stay back
// fight by themselves.
import { t } from './text.js';
import { SUPPORT } from './skills.js';
import { BAG } from './gear.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { sipAlone } from './potions.js';
import { raidCastTick, raidOrder, raidUseItem } from './raidorders.js';
import { DASH } from './dash.js';
import { calmStep } from './raidrest.js';
import { delveUnit } from './delve.js';
import { dClear } from './delvewalk.js';
import { selfHealStep } from './selfheal.js';
import { raidSkill } from './raidskills.js';
import { raidHeal, raidHealUnit } from './raidheals.js';
import { bannerPace } from './supportskills.js';
import { castsAlone, stepOut } from './raidcasts.js';
import { roundShield, shielded } from './goblintricks.js';
import { gatherUnit } from './gather.js';
import { ownAim } from './freeshot.js';
import { tankFoe } from './aggro.js';
import { ratherShoot } from './rains.js';
import { rooted } from './setheels.js';
import { ratherStab } from './blades.js';
import { stalk } from './backs.js';
import { closeIn, standBack } from './fightstand.js';
import { exhausted } from './camping.js';
import { raidAilMul, raidHurtUnit, raidStrike } from './raidhits.js';
import { raidMoveTo, raidNearestGob, raidPriorityTarget, unblocked } from './raidmove.js';
import { wider } from './raidfight.js';
import { paceOf, walks } from './pathfight.js';
import { pathOf } from './guardpath.js';

/** What everyone's turn in one step goes by (made in raidStep).
 * @typedef {{ dt: number, alive: any[], aggro: any[], kills: number, fighting: boolean, tank: any,
 *   healers: any[], lead: any, sleeper: any, goal: any, away: {x: number, y: number} }} Step */

// The first champion or their skill can kill a target earlier in this
// same step. Do not waste the next champion's attack or skill on it.
export function refreshEnemies(/** @type {Step} */ f) {
  if (f.kills !== R.killed) {
    f.aggro = f.aggro.filter(g => !g.dead);
    f.kills = R.killed;
  }
}
// The monster champion u is on already, for choosing their next: they keep to it (but not to one
// whose shield is up to them: js/goblintricks.js).
const kept = u => (u.fights && !u.fights.dead && !shielded(u.fights, u) ? u.fights : null);
// Their clocks run on, and what works on them by the second does its work.
function tickChampion(/** @type {Step} */ f, u) {
  const { dt } = f;
  u.cd -=
    (exhausted(R.mist) ? 0.8 : 1) *
    (dt / (R.buff.Haste > 0 ? SUPPORT.Haste : 1)) *
    bannerPace(u) *
    raidAilMul(u, 'slow');
  u.scd -= dt;
  u.hitT = Math.max(0, u.hitT - dt);
  if (u.tagT) u.tagT = Math.max(0, u.tagT - dt);
  if (!u.tagT) u.tag = '';
  calmStep(u, f.aggro, dt); // (in combat or out of it: js/raidrest.js)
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
}
// March in formation toward the next camp.
function march(/** @type {Step} */ f, u, side) {
  const { dt, lead, sleeper, goal, away } = f;
  if (u === lead) {
    const d = rdist(u, goal);
    // (Round the corner of a house from a sleeper they see nothing yet, and it does not wake.)
    if (d > 40 || (sleeper && !dClear(u, sleeper))) raidMoveTo(u, goal.x, goal.y, u.spd * 0.9, dt);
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
}
function tankTurn(/** @type {Step} */ f, u, near) {
  const { dt, alive } = f;
  // Peel: go for goblins chasing anyone else first.
  // (With a plan: by the aggro bars, js/aggro.js.)
  const lost = R.plan ? tankFoe(u, f.aggro, R.ex && !R.auto ? R.lead : null) : null;
  const peel = R.plan
    ? lost?.g
    : f.aggro
        .filter(g => g.tgt && g.tgt !== u && !g.tgt.dead)
        .sort((a, b) => rdist(a, a.tgt) - rdist(b, b.tgt))[0];
  const foe = peel || near;
  u.state = peel && lost?.lost !== false ? 'peel' : 'hold';
  if (closeIn(u, foe, 26 + wider(foe), alive, dt) && u.cd <= 0) {
    raidStrike(u, foe);
    u.cd = paceOf(u);
  }
}
function meleeTurn(/** @type {Step} */ f, u, near, nd, side) {
  const { dt, alive, tank, healers, away } = f;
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
  let foe = R.plan
    ? raidPriorityTarget(u, f.aggro, tank, R.plan.priority, nd + 45, kept(u)) || near
    : (tank && f.aggro.filter(g => g.tgt === tank).sort((a, b) => rdist(a, u) - rdist(b, u))[0]) ||
      near;
  if (!R.plan || R.plan.priority === 'assist') foe = ratherStab(u, foe);
  u.state = 'fight';
  if (stalk(u, foe, dt)) return;
  if (closeIn(u, foe, 24 + wider(foe), alive, dt) && u.cd <= 0) {
    raidStrike(u, foe);
    u.cd = paceOf(u);
  }
}
// Ranged and healers stay back and kite anything that gets into melee range.
function backTurn(/** @type {Step} */ f, u, near, nd, side) {
  const { dt, alive, tank, lead, away } = f;
  if (raidCastTick(u, nd, dt)) return;
  const want =
    u.beh === 'healer' ? RAID.healerBack : ((walks(u) && pathOf(u.c).back) ?? RAID.rangedBack);
  // (Without a tank the first of the party is the one the others gather round, and "so far
  // behind the leader" is behind themselves: they would back away without end.)
  const spot = {
      x: lead.x + away.x * want - away.y * side,
      y: lead.y + away.y * want + away.x * side,
    },
    placed = (RAID.firstStands && u === lead && nd >= want) || rooted(u, f.aggro);
  u.state = standBack(u, spot, near, nd, f.aggro, away, placed, dt);
  if (u.state === 'kite') u.kites = (u.kites || 0) + dt;
  if (u.beh === 'healer') {
    const healed = castsAlone(u) && raidHeal(u, alive, f.aggro),
      foe = !healed && u.cd <= 0 && raidNearestGob(u, unblocked(u, f.aggro), RAID.shootRange);
    if (foe) {
      raidStrike(u, foe);
      u.cd = paceOf(u);
    }
  } else if (u.cd <= 0) {
    let foe = R.plan
      ? raidPriorityTarget(u, f.aggro, tank, R.plan.priority, RAID.shootRange, kept(u))
      : (tank && f.aggro.filter(g => g.tgt === tank && rdist(g, u) < RAID.shootRange)[0]) ||
        raidNearestGob(u, unblocked(u, f.aggro), RAID.shootRange);
    // (Nobody is turned away from whom the player's plan names: the weakest, or the healer's hunter.)
    if (foe && (!R.plan || R.plan.priority === 'assist')) foe = ratherShoot(u, foe, tank);
    if (foe) {
      u.fights = foe;
      raidStrike(u, foe);
      u.cd = paceOf(u);
    } else if (near) raidMoveTo(u, near.x, near.y, u.spd, dt);
  }
}
/** Champion u's turn, the idx-th of those standing. @param {Step} f @param {any} u @param {number} idx */
export function championStep(f, u, idx) {
  const { dt, alive, fighting } = f;
  refreshEnemies(f);
  tickChampion(f, u);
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
  if (stepOut(u, dt) || gatherUnit(u, dt) || ownAim(u, fighting, dt)) return;
  if (u.order && raidOrder(u, f.aggro, alive, fighting, dt)) return;
  // A long heal begun with no monster awake goes on to its end like any other.
  if (R.ex && !R.auto && !fighting && raidCastTick(u, Infinity, dt)) return;
  // Exploring: the party goes only where you send it (js/delve.js).
  if (R.ex && !R.auto && delveUnit(u, f.aggro, alive, fighting, dt)) return;
  const side = ((idx % 3) - 1) * 34;
  if (!fighting) {
    march(f, u, side);
    return;
  }
  if (!f.aggro.length) return;
  if (castsAlone(u)) raidSkill(u, f.aggro);
  refreshEnemies(f);
  const near = raidNearestGob(u, f.aggro);
  if (!near) return;
  if (roundShield(u, f.aggro, dt)) return;
  const nd = rdist(u, near);
  if (u.beh === 'tank') tankTurn(f, u, near);
  else if (u.beh === 'melee') meleeTurn(f, u, near, nd, side);
  else backTurn(f, u, near, nd, side);
}
