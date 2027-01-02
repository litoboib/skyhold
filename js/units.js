import { die } from './burial.js';
import { partWays } from './hold.js';
import { jailed } from './jail.js';
import { settleMode, townDays } from './mode.js';
// Champions: summoning, stats, classes, XP, synthesizer, resolve, fallen, legends. The Units screen is in unitsview.js, the synthesizer's in synthview.js.
import { t } from './text.js';
import { WORKS } from './works.js';
import { emit } from './hooks.js';
import {
  BASE,
  CLASSES,
  CLS,
  ELS,
  LEG,
  LV_BONUS,
  MAX_LV,
  MODELS,
  MULT,
  PARTY_MAX,
  PROMO_SHARE,
  PROMOTE,
  STAR,
  SUMMON_ODDS,
  SYL1,
  SYL2,
  byName,
} from './champions.js';
import {
  DPS_LEARN,
  TANK_SKILLS,
  HEAL_LEARN,
  HEAL_SKILLS,
  MAGE_HEADSTART,
  MAGE_SPELLS,
  SKILLS,
  SUPPORT_LEARN,
} from './skills.js';
import { PERS } from './life.js';
import { RUN, S, afford, allC, fresh, pick, rand, rnd, save, setS, shuffle } from './core.js';
import { ensureInv, eqBonus, setBonus, stashAdd } from './inventory.js';
import { griefFor } from './relationships.js';
import { skillsOf } from './relearn.js';
import { mood } from './lodge.js';
import { worldNow } from './clock.js';
import { isOut, outTxt } from './wildgate.js';
import { spend } from './money.js';
import { pathOf, ultimateOf } from './guardpath.js';
export const vr = () => Math.round((0.9 + rand() * 0.2) * 100) / 100;
export function newName() {
  S.used = S.used || [];
  let n,
    i = 0;
  do {
    n = pick(SYL1) + pick(SYL2);
    i++;
  } while (S.used.includes(n) && i < 500);
  if (S.used.includes(n)) n += ' ' + (S.used.length + 1);
  S.used.push(n);
  return n;
}
export function tierRoll() {
  const w = [40, 28, 18, 10, 4];
  let r = rnd(100),
    i = 0;
  while (r >= w[i]) {
    r -= w[i];
    i++;
  }
  return i;
}
// The first party of a town: the hero (js/hero.js) and the champions who answer their call, up to
// PARTY_MAX in all. The party always holds a tank and a healer, and a damage dealer too unless the
// hero is an enhancer or a sabotager.
export function summon(hero) {
  const roles = [
    'tank',
    'healer',
    'damage',
    pick(['tank', 'healer', 'damage']),
    pick(['tank', 'healer', 'damage']),
  ];
  if (hero) {
    const i = roles.indexOf(hero.role);
    roles.splice(i >= 0 ? i : roles.length - 1, 1);
  }
  roles.length = Math.min(roles.length, PARTY_MAX - (hero ? 1 : 0));
  shuffle(roles);
  const big = rnd(roles.length);
  S.champs = roles.map((role, i) =>
    i === big
      ? { name: newName(), role, star: 3, tier: 3, v: vr() }
      : { name: newName(), role, star: 1 + rnd(2), tier: tierRoll(), v: vr() },
  );
  S.champs.forEach(c => {
    addCls(c);
    ensureInv(c);
  });
  if (hero) {
    ensureInv(hero);
    S.champs.unshift(hero);
  }
  S.started = true;
  settleMode();
  S.clearedAt = worldNow();
  save();
  emit('redraw');
}
// Base stat multiplier from stars. Promoted champions (c.born = star they were summoned at)
// get only PROMO_SHARE of the gain, so a summoned champion of the same star is stronger.
/** @param {Champion} c */
function starMul(c) {
  const b = c.born ?? c.star;
  return STAR[b] + PROMO_SHARE * (STAR[c.star] - STAR[b]);
}
/** @param {Champion} c */
export function stats(c) {
  const m =
      starMul(c) *
      MULT[c.tier] *
      (c.v || 1) *
      (1 + LV_BONUS * ((c.lv || 1) - 1)) *
      mood(c).m *
      ((c.rs ?? 50) >= 70 ? 1.05 : 1),
    b = BASE[c.role];
  const k = CLS[c.cls] || { hp: 1, atk: 1, def: 0 };
  const q = eqBonus(c),
    set = setBonus(c),
    hp =
      Math.round(b.hp * m * k.hp * (1 + WORKS.barracks * S.b.barracks) * (pathOf(c)?.hp ?? 1)) +
      q.hp,
    atk = Math.round(b.atk * m * k.atk * (1 + WORKS.forge * S.b.forge)) + q.atk;
  return {
    // (A set always adds at least 1. A hair off, so that 5% of 100 is not 6.)
    hp: hp + Math.ceil(hp * set.hp - 1e-9),
    atk: atk + Math.ceil(atk * set.atk - 1e-9),
    def: Math.round(b.def * m) + k.def + q.def,
  };
}
// Picks a healer's own set of spells: always at least one that heals a single ally quickly.
/** @param {Champion} c */
function pickHeals(c) {
  const ids = shuffle(Object.keys(HEAL_SKILLS)),
    n = Math.min(ids.length, HEAL_LEARN[c.star] || 2),
    out = ids.slice(0, n);
  if (!out.some(id => ['instant', 'cast'].includes(HEAL_SKILLS[id].type))) {
    const q = ids.find(id => HEAL_SKILLS[id].type === 'instant');
    if (q) out[n - 1] = q;
  }
  return out;
}
/** @param {Champion} c */
export function addCls(c) {
  if (c.role === 'healer' && !c.heals) c.heals = pickHeals(c);
  if (!c.pers) c.pers = pick(Object.keys(PERS));
  if (c.soc == null)
    c.soc = Math.max(
      5,
      Math.min(
        95,
        30 +
          rnd(41) +
          (c.pers === 'Cheerful' || c.pers === 'Kind'
            ? 15
            : c.pers === 'Loner' || c.pers === 'Shy'
              ? -20
              : 0),
      ),
    );
  if (c.role === 'damage' && !c.cls) c.cls = pick(CLASSES);
  if (c.cls === 'Mage' && !c.el) c.el = pick(Object.keys(ELS));
  if (c.rs == null) c.rs = 35 + rnd(31) + c.star * 3;
  if (c.role === 'damage' && !c.dskills) c.dskills = pickDps(c);
  if (SKILLS[c.role] && !c.sskills) learnSupport(c);
  if (c.role === 'tank' && !c.tskills) learnTank(c);
  // Their 3D model, kept for good (also given to champions from before it existed).
  const models = MODELS[c.cls || ''] || MODELS[c.role];
  if (!c.model && models) c.model = byName(c.name, models);
}
// Enhancers and sabotagers know as many skills as their stars allow (SUPPORT_LEARN), chosen by
// chance; `most` more at a time. Whoever is given one from the start (c.skill: the hero's own choice)
// begins with that.
/** @param {Champion} c */
function learnSupport(c, most = Infinity) {
  const has = (c.sskills = c.sskills || (c.skill ? [c.skill] : [])),
    more = shuffle(SKILLS[c.role].filter(k => !has.includes(k)));
  delete c.skill;
  has.push(...more.slice(0, Math.max(0, Math.min(most, SUPPORT_LEARN[c.star] - has.length))));
}
// A mage's elemental path, with which spells they know right now.
/** @param {Champion} c */
export function magePath(c) {
  const path = c.cls === 'Mage' && c.el && MAGE_SPELLS[c.el];
  if (!path) return [];
  const eff = (c.lv || 1) + (c.star - 1) * MAGE_HEADSTART;
  return path.map(sp => ({ ...sp, known: eff >= sp.lv }));
}
/** The spells of their element a mage casts now: all they know; on a path only the strongest, until the
 * path's ultimate takes its place. @param {Champion} c */
export function spellsOf(c) {
  const known = magePath(c).filter(sp => sp.known);
  return !pathOf(c) ? known : ultimateOf(c) ? [] : known.slice(-1);
}
// A tank learns what their stars allow (TANK_SKILLS): on being summoned and on gaining a star.
/** @param {Champion} c */
function learnTank(c) {
  const has = c.tskills || [];
  c.tskills = Object.keys(TANK_SKILLS).filter(
    id => has.includes(id) || c.star >= TANK_SKILLS[id].star,
  );
}
// Picks a damage dealer's own random skills, from those of their class.
/** @param {Champion} c */
function pickDps(c) {
  const ids = shuffle(skillsOf(c.cls));
  return ids.slice(0, Math.min(ids.length, DPS_LEARN[c.star] || 1));
}
/** A champion comes through the portal and waits in the reserve; saved at once. Nobody pays here:
 * the portal calls them once it holds the price (portalHour in js/portal.js). */
export function newcomer() {
  S.bench = S.bench || [];
  if (legendFree('emberlyn') && rand() < 0.015) {
    const L = makeLegend('emberlyn');
    S.bench.push(L);
    S.legendNew = true;
    save();
    return L;
  }
  const role = pick(['tank', 'healer', 'damage', 'enhancer', 'sabotager']);
  const c = { name: newName(), role, star: rollStar(), tier: tierRoll(), v: vr(), fl: 0, lv: 1 };
  addCls(c);
  ensureInv(c);
  S.bench.push(c);
  save();
  return c;
}
/** The same at once and for nothing: for the tests and the developer panel only. */
export function summonOne() {
  if (RUN.busy) return;
  newcomer();
  emit('redraw');
}
// Current summon odds as [[stars, percent], ...], given how deep the dungeon is unlocked.
export function starOdds() {
  const hi = SUMMON_ODDS.high.filter(h => (S.unlocked || 1) >= h.at).map(h => [h.star, h.pct]),
    rest = 100 - hi.reduce((a, h) => a + h[1], 0),
    tot = SUMMON_ODDS.base.reduce((a, b) => a + b[1], 0);
  return SUMMON_ODDS.base.map(([s, p]) => [s, (p * rest) / tot]).concat(hi);
}
function rollStar() {
  let r = rand() * 100;
  for (const [s, p] of starOdds()) {
    if (r < p) return s;
    r -= p;
  }
  return 1;
}
// Dungeon climb: c.fl is the highest dungeon level this champion has cleared themselves.
/** @param {Champion} c */
export const floorOf = c => c.fl || 0;
/** @param {Champion} c */
export function setFloor(c, f) {
  c.fl = f;
  c.lv = Math.min(MAX_LV, f + 1);
}
// One-time upgrade of saves from before personal climbs. Party 1 members get credit for the
// levels already cleared; reserve champions keep their current level.
export function climbFix() {
  if (S.climbV) return;
  allC().forEach(c => {
    const party = S.champs.includes(c) ? (S.unlocked || 1) - 1 : 0;
    setFloor(c, Math.min(MAX_LV - 1, Math.max((c.lv || 1) - 1, party)));
    delete c.xp;
  });
  S.climbV = 1;
}
export function allUnits() {
  return S.champs
    .map((c, i) => ({ c, loc: 'Party', i }))
    .concat((S.bench || []).map((c, i) => ({ c, loc: 'Reserve', i })));
}
// Star essence a champion dissolves into: more for higher stars, better tiers and deeper climbs.
export function essOf(f) {
  return Math.round(20 * f.star * f.star * (1 + 0.25 * (f.tier || 0)) + floorOf(f) * 5);
}
// Dissolves the named reserve champions into star essence; returns what to tell the player.
/** @param {string[]} names @returns {string} */
/**
 * Champion c is dissolved, gone for good: the town keeps their star essence and their gear, and
 * their friends grieve. The caller saves. @param {Champion} c
 */
export function dissolve(c) {
  const gain = essOf(c),
    grief = griefFor(c.name, 0.5);
  partWays(c);
  for (const it of Object.values(c.eq || {}).concat(c.inv || [])) if (it) stashAdd(it);
  S.champs = S.champs.filter(x => x !== c);
  S.bench = (S.bench || []).filter(x => x !== c);
  S.res.essence = (S.res.essence || 0) + gain;
  return { gain, grief };
}
export function synth(names) {
  // (Someone may have been buried while the question waited.)
  // Nobody is dissolved out of jail or the Mist: whoever was jailed while it waited stays, and so does
  // their debt.
  const held = S.bench.filter(c => isOut(c.name) && names.includes(c.name)).map(outTxt);
  names = names.filter(nm => S.bench.some(c => c.name === nm && !isOut(nm)));
  if (RUN.busy) return '';
  if (!names.length) return held.join(' ');
  let gain = 0;
  const n = names.length,
    gm = [];
  names.forEach(nm => {
    const f = S.bench.find(c => c.name === nm);
    if (!f) return;
    const gone = dissolve(f);
    gm.push(...gone.grief);
    gain += gone.gain;
  });
  save();
  return (
    t(n > 1 ? 'synth.dissolvedMany' : 'synth.dissolvedOne', { n, gain }) +
    (gm.length ? ' ' + gm.slice(0, 2).join(' ') : '') +
    held.map(m => ' ' + m).join('')
  );
}
/** @param {Champion} c */
export function resolve(c) {
  const r = Math.max(c.legend === 'emberlyn' ? 40 : 0, c.rs ?? 50);
  return r >= 70
    ? { e: '🔥', n: t('mood.determined') }
    : r >= 40
      ? { e: '🛡️', n: t('mood.steady') }
      : r >= 20
        ? { e: '😟', n: t('mood.shaken') }
        : { e: '😨', n: t('mood.fearful') };
}
/** @param {Champion} c */
export const fearful = c => c.legend !== 'emberlyn' && (c.rs ?? 50) < 20;
function makeLegend(id) {
  const L = LEG[id],
    c = {
      name: L.name,
      legend: id,
      role: L.role,
      star: 6,
      tier: 4,
      v: 1.05,
      rs: 75,
      hap: 60,
      pers: 'Hot-headed',
      soc: 55,
    };
  S.used = S.used || [];
  S.used.push(L.name);
  addCls(c);
  ensureInv(c);
  return c;
}
export const legendFree = id =>
  !allC().some(x => x.legend === id) && !(S.fallen || []).some(f => f.n === LEG[id].name);
// ---------- star promotion ----------
/** @param {Champion} c */
export function promoInfo(c) {
  const p = !c.legend && PROMOTE[c.star];
  return p ? { ...p, ready: floorOf(c) >= p.at, paid: afford(p.cost) } : null;
}
// The star promotion rite: success, failure or death. Returns what to tell the player and whether
// the champion died or, in a Normal town, was hurt (null when the rite could not start).
/** @param {Champion} c @returns {{ msg: string, died: boolean, hurt: boolean } | null} */
export function tryPromote(c) {
  const p = promoInfo(c);
  if (!p || !p.ready || RUN.busy || isOut(c.name) || !spend(p.cost)) return null;
  let msg = '',
    died = false,
    hurt = false;
  const roll = rand() * 100;
  if (roll < p.death) {
    const inParty = S.champs.includes(c);
    const gm = die(c, { L: floorOf(c), by: 'rite' });
    died = !allC().includes(c);
    hurt = !died;
    msg =
      t(died ? 'promo.died' : 'promo.hurt', { name: c.name, star: c.star }) +
      (gm.length ? ' ' + gm.slice(0, 2).join(' ') : '');
    if (inParty) S.report = S.report || '';
  } else if (roll < p.death + p.fail) {
    msg = t('promo.failed', { name: c.name, star: c.star });
  } else {
    c.born = c.born ?? c.star;
    c.star++;
    if (c.role === 'tank') learnTank(c);
    c.rs = Math.min(100, (c.rs ?? 50) + 10);
    msg = t('promo.success', { name: c.name, star: c.star });
    if (SKILLS[c.role]) {
      const had = (c.sskills || []).length;
      learnSupport(c, 1);
      const now = (c.sskills || []).slice(had)[0];
      if (now) msg += ' ' + t('promo.learned', { name: c.name, skill: now });
    }
  }
  save();
  return { msg, died, hurt };
}

// ---------- A fallen town ----------
// Fallen: only a town that had already fallen when towns still did (SAVE_STEPS 5 → 6 in
// js/core.js); now the portal brings someone (js/portal.js). Short-handed: too few to fill a party.
export const townLost = () => !!S.fell && !RUN.busy && allC().length === 0;
export const shortHanded = () => !!S.started && !RUN.busy && freeChampions().length < PARTY_MAX;
/**
 * The champions the portal counts on: with fewer than SUMMON.few of them it draws crystals out of
 * the mist by itself. Whoever is in jail is not one of them (js/jail.js), but like everyone who
 * lives in town still counts for the price.
 */
export const freeChampions = () => allC().filter(c => !jailed(c));
// Starts over on a fresh island, remembering the towns that came before.
export function foundTown() {
  const past = (S.towns || []).concat({
    lv: S.unlocked || 1,
    fallen: (S.fallen || []).length,
    hero: S.heroName || '',
    at: Date.now(),
    ...(S.mode ? { mode: S.mode } : {}),
    ...(S.hardened ? { changed: 1 } : {}),
    ...(townDays() ? { days: townDays() } : {}),
  });
  setS(fresh());
  S.towns = past;
  save();
  emit('redraw');
}
