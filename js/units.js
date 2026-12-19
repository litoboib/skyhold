// Champions: summoning, stats, classes, XP, synthesizer, resolve, fallen, legends. The Units screen is in unitsview.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import {
  BASE,
  CLASSES,
  CLS,
  ELS,
  LEG,
  LV_BONUS,
  MAX_LV,
  MULT,
  PARTY_MAX,
  PROMO_SHARE,
  PROMOTE,
  ROLE,
  STAR,
  SUMMON_GOLD,
  SUMMON_ODDS,
  SYL1,
  SYL2,
} from './champions.js';
import {
  DPS_LEARN,
  DPS_SKILLS,
  HEAL_LEARN,
  HEAL_SKILLS,
  MAGE_HEADSTART,
  MAGE_SPELLS,
  SKILLS,
} from './skills.js';
import { PERS } from './life.js';
import { S, afford, allC, fresh, pick, rand, rnd, save, setS } from './core.js';
import { UI } from './dom.js';
import { ensureInv, eqBonus } from './inventory.js';
import { griefFor } from './relationships.js';
import { mood } from './lodge.js';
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
// The first party of a town: the hero (js/hero.js) and four champions who answer their call.
// The party always holds a tank, a healer and a damage dealer.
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
  roles.sort(() => rand() - 0.5);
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
  S.clearedAt = Date.now();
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
  const q = eqBonus(c);
  return {
    hp: Math.round(b.hp * m * k.hp * (1 + 0.06 * S.b.barracks)) + q.hp,
    atk: Math.round(b.atk * m * k.atk * (1 + 0.06 * S.b.forge)) + q.atk,
    def: Math.round(b.def * m) + k.def + q.def,
  };
}
// Picks a healer's own set of spells: always at least one that heals a single ally quickly.
/** @param {Champion} c */
function pickHeals(c) {
  const ids = Object.keys(HEAL_SKILLS).sort(() => rand() - 0.5),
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
}
// A mage's elemental path, with which spells they know right now.
/** @param {Champion} c */
export function magePath(c) {
  const path = c.cls === 'Mage' && c.el && MAGE_SPELLS[c.el];
  if (!path) return [];
  const eff = (c.lv || 1) + (c.star - 1) * MAGE_HEADSTART;
  return path.map(sp => ({ ...sp, known: eff >= sp.lv }));
}
// Picks a damage dealer's own random skills, from those that suit melee or ranged fighters.
/** @param {Champion} c */
function pickDps(c) {
  const style = c.cls === 'Brawler' || c.cls === 'Assassin' ? 'melee' : 'ranged',
    ids = Object.keys(DPS_SKILLS)
      .filter(id => DPS_SKILLS[id].for.includes(style) || DPS_SKILLS[id].for.includes(c.cls))
      .sort(() => rand() - 0.5);
  return ids.slice(0, Math.min(ids.length, DPS_LEARN[c.star] || 1));
}
export function summonOne() {
  S.bench = S.bench || [];
  const cost = SUMMON_GOLD;
  if (UI.busy || S.res.gold < cost || S.bench.length >= 10) return;
  S.res.gold -= cost;
  if (legendFree('emberlyn') && rand() < 0.015) {
    S.bench.push(makeLegend('emberlyn'));
    S.legendNew = true;
    save();
    emit('redraw');
    return;
  }
  const role = pick(['tank', 'healer', 'damage', 'enhancer', 'sabotager']);
  const c = { name: newName(), role, star: rollStar(), tier: tierRoll(), v: vr(), fl: 0, lv: 1 };
  if (SKILLS[role]) c.skill = pick(SKILLS[role]);
  addCls(c);
  ensureInv(c);
  S.bench.push(c);
  save();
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
export function synth() {
  if (UI.busy || !UI.syF.length) return;
  let gain = 0;
  S.stash = S.stash || [];
  const n = UI.syF.length,
    gm = [];
  UI.syF.forEach(nm => {
    const i = S.bench.findIndex(c => c.name === nm);
    if (i < 0) return;
    const f = S.bench[i];
    gm.push(...griefFor(nm, 0.5));
    gain += essOf(f);
    Object.values(f.eq || {}).forEach(it => {
      if (it) S.stash.push(it);
    });
    (f.inv || []).forEach(it => {
      if (it) S.stash.push(it);
    });
    S.bench.splice(i, 1);
  });
  S.res.essence = (S.res.essence || 0) + gain;
  UI.sym =
    t(n > 1 ? 'synth.dissolvedMany' : 'synth.dissolvedOne', { n, gain }) +
    (gm.length ? ' ' + gm.slice(0, 2).join(' ') : '');
  UI.syF = [];
  UI.syc = false;
  save();
  emit('redraw');
}
/** @param {Champion} c */
export function resolve(c) {
  const r = Math.max(c.legend === 'emberlyn' ? 40 : 0, c.rs ?? 50);
  return r >= 70
    ? { e: '🔥', n: 'Determined' }
    : r >= 40
      ? { e: '🛡️', n: 'Steady' }
      : r >= 20
        ? { e: '😟', n: 'Shaken' }
        : { e: '😨', n: 'Fearful' };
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
/** @param {Champion} c */
export function tryPromote(c) {
  const p = promoInfo(c);
  if (!p || !p.ready || !p.paid || UI.busy) return;
  for (const r in p.cost) S.res[r] -= p.cost[r];
  const roll = rand() * 100;
  if (roll < p.death) {
    const inParty = S.champs.includes(c);
    S.champs = S.champs.filter(x => x !== c);
    S.bench = (S.bench || []).filter(x => x !== c);
    S.stash = S.stash || [];
    Object.values(c.eq || {})
      .concat(c.inv || [])
      .forEach(it => it && S.stash.push(it));
    S.fallen = (S.fallen || []).concat({ n: c.name, r: c.cls || ROLE[c.role], L: floorOf(c) });
    const gm = griefFor(c.name, 1);
    UI.promoMsg =
      t('promo.died', { name: c.name }) + (gm.length ? ' ' + gm.slice(0, 2).join(' ') : '');
    UI.usel = 0;
    if (inParty) S.report = S.report || '';
  } else if (roll < p.death + p.fail) {
    UI.promoMsg = t('promo.failed', { name: c.name, star: c.star });
  } else {
    c.born = c.born ?? c.star;
    c.star++;
    c.rs = Math.min(100, (c.rs ?? 50) + 10);
    UI.promoMsg = `✨ Success! ${c.name} rose to ${c.star}★.`;
  }
  save();
}

// ---------- A fallen town ----------
// Fallen: no champions left and not enough gold to summon one. Short-handed: even spending all
// the gold, the town can't put 5 champions in a party.
export const townLost = () =>
  !!S.started && !UI.busy && allC().length === 0 && S.res.gold < SUMMON_GOLD;
export const shortHanded = () =>
  !!S.started && !UI.busy && allC().length + Math.floor(S.res.gold / SUMMON_GOLD) < PARTY_MAX;
// Starts over on a fresh island, remembering the towns that came before.
export function foundTown() {
  const past = (S.towns || []).concat({
    lv: S.unlocked || 1,
    fallen: (S.fallen || []).length,
    hero: S.heroName || '',
    at: Date.now(),
  });
  setS(fresh());
  S.towns = past;
  UI.sel = 1;
  UI.msel = null;
  UI.bk = null;
  UI.tab = 'town';
  save();
  emit('redraw');
}
export function lostCheck() {
  let o = document.getElementById('lost');
  if (!townLost()) {
    if (o) o.hidden = true;
    return;
  }
  if (!o) {
    o = document.createElement('div');
    o.id = 'lost';
    document.body.appendChild(o);
    o.addEventListener(
      'click',
      e => /** @type {Element} */ (e.target).closest('#found') && foundTown(),
    );
  }
  const n = (S.fallen || []).length,
    past = S.towns || [];
  o.hidden = false;
  o.innerHTML = `<div class="lostc"><div class="lostp" aria-hidden="true">🏚️</div><h2>${t('lost.title')}</h2><p>${t(n === 1 ? 'lost.one' : 'lost.many', { n, level: S.unlocked || 1 })}</p>${past.length ? `<p class="lostm">${t('lost.past', { n: past.length, deepest: Math.max(S.unlocked || 1, ...past.map(x => x.lv)) })}</p>` : ''}<button class="cta" id="found">${t('lost.found')}</button></div>`;
}
