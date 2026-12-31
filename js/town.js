import { socialHour } from './hold.js';
import { homesHour } from './homes.js';
// Town buildings and jobs: costs, workers, hourly production, building health and repairs.
import { t } from './text.js';
import { BLD, TOWER } from './buildings.js';
import { JOB, JSK } from './jobtables.js';
import { WORKS } from './works.js';
import { ENCHANT } from './gear.js';
import { ING_RATE } from './ingredients.js';
import { S, afford, allC, have, pick, rand, rnd, save } from './core.js';
import { wxMul, wxNow } from './weather.js';
import { newItem } from './inventory.js';
import { bfEvents, griefHour, relHour } from './relationships.js';
import { chefCap, innGuests, innNight, lodgeCost } from './lodge.js';
import { ingFind, isOut, seasonNow } from './wildgate.js';
import { isGuard } from './defenses.js';
import { leisureTxt, wanderHour } from './wander.js';
import { worldNow } from './clock.js';
import { price, spend, townPay } from './money.js';
import { TOWER_COST, canBuildTower } from './mist.js';
import { brewHour } from './potions.js';
import { portalHour } from './portal.js';
import { isHurt } from './hurt.js';
import { jailed } from './jail.js';
import { restLeft } from './trip.js';
import { backToWork } from './posts.js';
export function bcost(k, l) {
  const b = BLD[k].c,
    m = Math.pow(1.5, l),
    o = {};
  for (const r in b)
    // Crystals go up in fives, to keep prices round.
    o[r] = r === 'crystals' ? 5 * Math.round((b[r] / 5) * m) : Math.round(b[r] * m);
  return o;
}
export const an = t => (/^[aeiou]/i.test(t) ? 'an ' : 'a ') + t.toLowerCase();
export const slots = p => Math.min(JOB[p.k]?.max || 3, p.l);
// The highest level a building can reach.
export const topLevel = k => BLD[k].top || 10;
// Why a building can't be built yet, or '' when it can.
export const bldLocked = k =>
  k === 'tower' && (S.unlocked || 1) < TOWER.unlock
    ? t('work.towerLocked', { level: TOWER.unlock })
    : '';
/** @param {Champion} c */
export const arcMul = c => 1 + TOWER.spellPow * (jLv(c, 'arcane') - 1);
/** @param {Champion} c */
export const jLv = (c, k) => 1 + Math.min(9, Math.floor(((c.sk || {})[k] || 0) / 24));
export const wRank = (c, k) => jLv(c, k);
export const wSpeed = (c, k) => (1 + 0.1 * (c.star - 1)) * (1 + 0.1 * (jLv(c, k) - 1));
export function jobFix() {
  have(S.lodge);
  const all = new Set(allC().map(c => c.name)),
    ch = new Set(S.lodge.chefs.filter(Boolean)),
    seen = new Set();
  S.plots.forEach(p => {
    if (!p || !JOB[p.k]) return;
    p.w = (p.w || [])
      .filter(
        n => all.has(n) && !ch.has(n) && !isGuard(n) && !isOut(n) && !seen.has(n) && seen.add(n),
      )
      .slice(0, slots(p));
  });
  backToWork();
}
/** What to know before giving champion c a job: resting, or in the party. @param {Champion} c */
export const jobNote = c =>
  restLeft(c)
    ? t('trip.resting', { left: restLeft(c) })
    : S.champs.includes(c)
      ? t('work.inParty')
      : '';
/** @param {Champion} c */
export function jobTxt(c) {
  const gd = S.def && S.def.guards.find(x => x.n === c.name);
  if (gd) return t(gd.pat ? 'work.guardPatrol' : 'work.guardWatch');
  if (S.lodge && S.lodge.chefs.includes(c.name)) return t('work.chef');
  if (jailed(c)) return t('lodge.at.jail');
  if (isHurt(c)) return t('hurt.at');
  if (isOut(c.name)) return t('trip.away');
  const p = S.plots.find(p => p && (p.w || []).includes(c.name));
  return p
    ? t('work.at', { job: JOB[p.k].t, place: BLD[p.k].n.toLowerCase() })
    : t('work.free', { what: leisureTxt(c) });
}
export function prodHour(time = worldNow()) {
  socialHour(time);
  innNight(time);
  relHour();
  griefHour();
  wanderHour();
  bfEvents();
  homesHour(time);
  if (S.lodge && S.lodge.hp > 0)
    S.lodge.chefs.filter(Boolean).forEach(n => {
      const c = allC().find(x => x.name === n);
      if (c) {
        c.sk = c.sk || {};
        c.sk.cook = (c.sk.cook || 0) + 1;
      }
    });
  if (S.def)
    S.def.guards.forEach(g => {
      const c = allC().find(x => x.name === g.n);
      if (!c) return;
      c.sk = c.sk || {};
      c.sk.guard = (c.sk.guard || 0) + 1;
      c.rs = Math.min(100, (c.rs ?? 50) + (g.pat ? 0.5 : 0.2));
      if (g.pat && !wxNow().w.nopat && rand() < 0.2 / 3) {
        const r = pick(['wood', 'stone']),
          v = 3 + rnd(6);
        S.res[r] += v;
        have(S.def);
        S.def.found[r] = (S.def.found[r] || 0) + v;
      }
    });
  const byN = n => allC().find(c => c.name === n);
  S.stash = S.stash || [];
  S.plots.forEach(p => {
    if (!p || !JOB[p.k] || p.hp <= 0) return;
    let r = 0;
    (p.w || []).forEach(n => {
      const c = byN(n);
      if (!c) return;
      r += wSpeed(c, JSK[p.k]);
      c.wx = (c.wx || 0) + 1;
      c.sk = c.sk || {};
      c.sk[JSK[p.k]] = (c.sk[JSK[p.k]] || 0) + 1;
    });
    // Steady work (the herb garden, the quarry): a day of it is 24 hours on the world's clock, day
    // and night as for every job, and brings JOB.steady, spread evenly over those hours.
    const job = JOB[p.k];
    if (job.steady && job.res) {
      if (!r) return;
      S.res[job.res] = (S.res[job.res] || 0) + job.steady / 24;
      p.made = (p.made || 0) + job.steady / 24;
      return;
    }
    r *= (1 + 0.15 * (p.l - 1)) * wxMul(p.k);
    if (!r) return;
    if (p.k === 'tower') {
      p.made = (p.made || 0) + (p.w || []).length;
      return;
    }
    if (p.k === 'farm') {
      S.res.food = (S.res.food || 0) + 3 * r;
      p.made = (p.made || 0) + 3 * r;
      // Farmers also bring in ingredients for the pantry (js/ingredients.js), by season.
      ingFind('farm', null, seasonNow(), 3 * r * ING_RATE.farm);
      return;
    }
    // The Apothecary makes only what the player has ordered, and paid for (js/potions.js).
    if (p.k === 'apoth') return brewHour(p, r, time);
    const per = 3,
      cost = WORKS.gear;
    p.prog = Math.min(5, (p.prog || 0) + r / per);
    while (p.prog >= 1 && afford(cost)) {
      for (const k in cost) S.res[k] -= cost[k];
      p.prog -= 1;
      p.made = (p.made || 0) + 1;
      S.stash.push(newItem(p.l * 2 + Math.floor((S.unlocked || 1) / 2)));
    }
  });
  const L = S.lodge;
  if (L && L.hp <= 0) L.fedOK = false;
  else if (L) {
    const f = Math.min(innGuests().length, chefCap());
    if ((S.res.food || 0) >= f) {
      S.res.food -= f;
      L.fedOK = true;
    } else L.fedOK = false;
  }
  portalHour();
}
// The tower's best enchanter right now, and the success chance of a rune of element r.
export function enchChance(ws, r) {
  if (!ws.length) return 0;
  const best = ws.reduce((a, c) => (jLv(c, 'arcane') > jLv(a, 'arcane') ? c : a)),
    m = ws.some(c => c.el === r && jLv(c, 'arcane') === jLv(best, 'arcane')) ? ENCHANT.match : 0;
  return Math.min(ENCHANT.max, ENCHANT.base + ENCHANT.perLv * (jLv(best, 'arcane') - 1) + m);
}
export const enchCost = it => ({
  crystals: price(ENCHANT.crystals[0] + ENCHANT.crystals[1] * it.p),
  ore: Math.round(ENCHANT.ore[0] + ENCHANT.ore[1] * it.p),
});
// Try to put rune r on item it at tower p: pays the cost, then true if it took, false if it
// fizzled, null if it could not be tried (no apprentice, the same rune, or not enough to pay).
export function enchant(p, it, r) {
  const ws = (p.w || []).map(n => allC().find(c => c.name === n)).filter(Boolean),
    c = enchCost(it);
  // (Nor for a rune it already has: that would change nothing.)
  if (!ws.length || it.r === r || !spend(c)) return null;
  if (rand() >= enchChance(ws, r)) return false;
  it.r = r;
  return true;
}
export const maxHp = p => 100 + 40 * (p.l - 1),
  lodgeMax = L => 200 + 100 * (L.lv - 1),
  lodgeBase = L => (L.lv >= 2 ? lodgeCost(L.lv) : { wood: 100, stone: 70 });
export function repCost(base, hp, mx) {
  const f = (0.5 * (mx - hp)) / mx,
    o = {};
  for (const r in base) {
    const v = Math.ceil(base[r] * f);
    if (v > 0) o[r] = v;
  }
  return o;
}
export function hpFix() {
  S.plots.forEach(p => {
    if (p && p.hp == null) p.hp = maxHp(p);
  });
  if (S.lodge && S.lodge.hp == null) S.lodge.hp = lodgeMax(S.lodge);
}
export function calcB() {
  S.b = {
    forge: 0,
    barracks: 0,
    workshop: 0,
    farm: 0,
    smithy: 0,
    apoth: 0,
    watch: 0,
    memorial: 0,
    tower: 0,
  };
  S.plots.forEach(p => {
    if (p && p.hp > 0) S.b[p.k] = (S.b[p.k] || 0) + p.l;
  });
}

// ---------- what a tap on a place's panel pays for (the Map screen asks: act in js/map.js) ----------
// Each says whether it was done: false when it may not be, or the town cannot pay.
/** The inn is mended in full. */
export function repairLodge() {
  have(S.lodge);
  const L = S.lodge,
    m = lodgeMax(L),
    rc = repCost(lodgeBase(L), L.hp, m);
  if (!spend(rc)) return false;
  L.hp = m;
  save();
  return true;
}
/** The building on plot i is mended in full. @param {number} i */
export function repairPlot(i) {
  const p = S.plots[i];
  if (!p) return false;
  const m = maxHp(p),
    rc = repCost(bcost(p.k, p.l - 1), p.hp, m);
  if (!spend(rc)) return false;
  p.hp = m;
  save();
  return true;
}
/** Building k goes up on the empty plot i, or the one standing there rises a level.
 * @param {number} i @param {string} k */
export function buildOrRaise(i, k) {
  const p = S.plots[i];
  // (a building has a top level, as the plot screen says; the save check allows 10 at most)
  if ((p && (p.hp < maxHp(p) || p.l >= topLevel(k))) || (!p && bldLocked(k))) return false;
  const c = bcost(k, p ? p.l : 0);
  if (!spend(c)) return false;
  if (p) {
    p.l++;
    p.hp = (p.hp ?? 0) + 40;
  } else S.plots[i] = { k, l: 1, hp: 100 };
  save();
  return true;
}
/** The watchtower that looks into the Mist (TOWER_COST in js/mist.js). */
export function buildWatchtower() {
  if (!canBuildTower(S)) return false;
  S.res.wood -= TOWER_COST.wood;
  townPay(TOWER_COST.crystals);
  S.watchtower = true;
  save();
  return true;
}
