// Champions: summoning, stats, classes, XP, the Units screen, skins, synthesizer, resolve, fallen, legends.
import { t } from './text.js';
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
  PROMOTE,
  PROMO_SHARE,
  RI,
  ROLE,
  ROLED,
  SKINS,
  STAR,
  SUMMON_GOLD,
  SUMMON_ODDS,
  SYL1,
  SYL2,
} from './champions.js';
import {
  DESC,
  DPS_LEARN,
  DPS_SKILLS,
  HEAL_LEARN,
  HEAL_SKILLS,
  MAGE_HEADSTART,
  MAGE_SPELLS,
  SKILLS,
} from './skills.js';
import { SKL, TOWER } from './buildings.js';
import { RAID } from './dungeons.js';
import { PERS, SKI, SKN } from './life.js';
import { S, UI, afford, allC, fresh, pick, rand, rnd, save, setS } from './core.js';
import { avatar } from './anim.js';
import { ensureInv, eqBonus, invHtml, rangedOf } from './inventory.js';
import { bondMul, griefFor, relHtml } from './relationships.js';
import { homeTxt, mood } from './lodge.js';
import { jLv, jobTxt } from './town.js';
import { aff, gLv, isOut } from './wildgate.js';
import { elInfo } from './combat.js';
import { matsHtml } from './map.js';
import { wishHtml } from './interior.js';
import { heroOf, heroTag } from './hero.js';
import { draw } from './ui.js';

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
  draw();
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
    draw();
    return;
  }
  const role = pick(['tank', 'healer', 'damage', 'enhancer', 'sabotager']);
  const c = { name: newName(), role, star: rollStar(), tier: tierRoll(), v: vr(), fl: 0, lv: 1 };
  if (SKILLS[role]) c.skill = pick(SKILLS[role]);
  addCls(c);
  ensureInv(c);
  S.bench.push(c);
  save();
  draw();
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
export function unitsHtml() {
  const u = allUnits();
  if (!u.length) return '<p>No champions yet. Summon your first 5 from the Town tab.</p>';
  if (UI.usel >= u.length) UI.usel = 0;
  const x = u[UI.usel],
    c = x.c,
    s = stats(c),
    k = c.cls,
    sub = c.cls || c.skill;
  const crit = 10 + (k === 'Assassin' ? 25 : 0) + Math.round(100 * ((rangedOf(c) || {}).crit || 0)),
    acc = 90 + (k === 'Archer' ? 10 : 0),
    d = DESC[sub] || ROLED[c.role] || '';
  const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const uc = (y, j) =>
    `<button class="ch ${j === UI.usel ? 'on' : ''} ${UI.usw && y.loc !== x.loc ? 'tg' : ''}" data-u="${j}"><div class="ic">${ico(y.c)}</div><b>${heroTag(y.c)}${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>${fearful(y.c) ? '😨 ' : ''}${y.c.grief ? '🖤 ' : ''}Lv ${y.c.lv || 1} · ${y.c.el ? ELS[y.c.el].e + ' ' : ''}${y.c.cls || y.c.skill || ROLE[y.c.role]}</small></button>`;
  return `${S.started && !heroOf() && !S.heroName ? `<button class="cta hmk" data-mkhero="1">${t('bld.chamber.hero')}</button>` : ''}<h2 style="margin:0 0 6px">${t('units.party')}</h2><div class="party">${u.map((y, j) => (y.loc === 'Party' ? uc(y, j) : '')).join('')}${`<div class="ch rm empty"><div class="ic">➕</div><small>${t('units.empty')}</small></div>`.repeat(Math.max(0, PARTY_MAX - S.champs.length))}</div><h2 style="margin:12px 0 6px">${t('units.reserve')}</h2>${u.some(y => y.loc === 'Reserve') ? `<div class="party">${u.map((y, j) => (y.loc === 'Reserve' ? uc(y, j) : '')).join('')}</div>` : `<p style="color:var(--mute);font-size:calc(14px*var(--ts,1));margin:0">${t('units.noReserve')}</p>`}
 <div class="dt">${c.legend ? `<div class="splw"><img class="splash" src="${LEG[c.legend].img}" alt="${t('units.splash', { name: c.name })}"></div>` : ''}<h2 style="margin:0 0 2px">${ico(c)} ${heroTag(c)}${c.name}</h2><div style="color:var(--mute);font-size:calc(14px*var(--ts,1));margin-bottom:8px">${c.hero ? `<b class="hyou">${t('units.yourHero')}</b> · ` : ''}${'★'.repeat(c.star)} · ${ROLE[c.role]}${sub ? ' · ' + (c.el ? ELS[c.el].e + ' ' + ELS[c.el].n + ' ' + sub : sub) : ''} · ${x.loc}</div>
 <div class="stb" role="tablist">${[
   ['combat', t('units.tab.combat')],
   ['social', t('units.tab.social')],
   ['skills', t('units.tab.skills')],
   ['gear', t('units.tab.gear')],
   ['skins', t('units.tab.skins')],
 ]
   .map(
     ([q, l]) =>
       `<button role="tab" aria-selected="${UI.utab === q}" data-ut="${q}" class="${UI.utab === q ? 'on' : ''}">${l}</button>`,
   )
   .join(
     '',
   )}</div>${UI.utab === 'skins' ? skinsHtml(c) : UI.utab === 'skills' ? skillsHtml(c) : UI.utab === 'gear' ? invHtml(c) : UI.utab === 'social' ? socialHtml(c, row) : combatHtml(c, s, row, crit, acc, d) + promoHtml(c)}<button class="cta" id="sw" ${UI.busy || !(S.bench || []).length ? 'disabled' : ''}>${t(UI.usw ? 'units.cancelSwap' : x.loc === 'Reserve' ? (S.champs.length < PARTY_MAX ? 'units.add' : 'units.swapIn') : 'units.swapOut')}</button>
 <p style="font-size:calc(12.5px*var(--ts,1));color:var(--mute);margin:8px 0 0">${t(UI.usw ? (x.loc === 'Party' ? 'units.tapReserve' : 'units.tapParty') : 'units.statsNote')}</p></div>`;
}
/** @param {Champion} c */
export function ico(c) {
  const k = SKINS.find(x => x.id === c.skin);
  if (c.legend && !k) return avatar(c, `<img class="pic" src="${LEG[c.legend].img}" alt="">`);
  return avatar(c, k ? k.e : RI[c.role]);
}
/** @param {Champion} c */
function skinsHtml(c) {
  const own = SKINS.filter(k => k.r === c.role && (S.skins || []).includes(k.id));
  const sc = (id, e, n, bg) => {
    const on = (c.skin || 'default') === id;
    return `<button class="skc ${on ? 'on' : ''}" data-skin="${id}" aria-pressed="${on}"><span class="skb" style="background:${bg}" aria-hidden="true">${e}</span><b>${n}</b><small>${t(on ? 'skin.on' : 'skin.tap')}</small></button>`;
  };
  return `<div class="skg">${sc('default', RI[c.role], t('skin.default'), 'var(--line)')}${own.map(k => sc(k.id, k.e, k.n, k.c)).join('')}<button class="skc lk" data-gostore="1"><span class="ski" aria-hidden="true">🛒</span><b>${t('skin.more')}</b><small>${t('skin.store')}</small></button></div>`;
}
// Star essence a champion dissolves into: more for higher stars, better tiers and deeper climbs.
function essOf(f) {
  return Math.round(20 * f.star * f.star * (1 + 0.25 * (f.tier || 0)) + floorOf(f) * 5);
}
export function synthHtml() {
  const u = allUnits(),
    byN = n => u.find(y => y.c.name === n);
  UI.syF = UI.syF.filter(n => byN(n) && byN(n).loc === 'Reserve' && !isOut(n));
  const card = (y, a, on) =>
    `<button class="ch ${on ? 'on' : ''}" ${a} aria-pressed="${on}"><div class="ic">${ico(y.c)}</div><b>${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>Lv ${y.c.lv || 1} · ✨${essOf(y.c)}</small></button>`;
  let h = `<div class="sth"><h2 style="margin:0">${t('bld.synth')}</h2><button class="chip" id="syb">${t('wild.backToTown')}</button></div><p class="syp">${t('synth.about')}</p>${UI.sym ? `<div class="dt" style="margin:0 0 8px">${UI.sym}</div>` : ''}<p class="syp">${t('synth.have', { n: `<b>✨ ${Math.floor(S.res.essence || 0)}</b>` })}</p>`;
  // Never the hero: they are your main character.
  const rs = u.filter(y => y.loc === 'Reserve' && !isOut(y.c.name) && !y.c.hero);
  h +=
    `<h2>${t('synth.pick')}</h2>` +
    (rs.length
      ? `<div class="party">${rs.map(y => card(y, `data-syf="${y.c.name}"`, UI.syF.includes(y.c.name))).join('')}</div>`
      : `<p class="syp">${t('synth.only')}</p>`);
  const gain = UI.syF.reduce((a, n) => a + essOf(byN(n).c), 0);
  h += `<div class="dt"><b>${t('synth.gain', { n: gain })}</b><button class="cta" id="sygo" ${!UI.syF.length || UI.busy ? 'disabled' : ''}>${UI.syc ? t(UI.syF.length > 1 ? 'synth.confirmMany' : 'synth.confirmOne', { n: UI.syF.length }) : t('synth.go')}</button><p class="syp">${t('synth.gone')}</p></div>`;
  return h;
}
export function bindSynth(el) {
  el.querySelector('#syb').onclick = () => {
    UI.tab = 'town';
    UI.syc = false;
    UI.sym = '';
    draw();
  };
  el.querySelectorAll('[data-syf]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.syf;
        UI.syF = UI.syF.includes(n) ? UI.syF.filter(x => x !== n) : UI.syF.concat(n);
        UI.syc = false;
        UI.sym = '';
        draw();
      }),
  );
  const go = el.querySelector('#sygo');
  if (go)
    go.onclick = () => {
      if (!UI.syc) {
        UI.syc = true;
        draw();
        return;
      }
      synth();
    };
}
function synth() {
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
  draw();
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
/** @param {Champion} c */
function resolveTxt(c) {
  const r = resolve(c);
  return r.e + ' ' + Math.round(c.rs ?? 50) + ' · ' + r.n;
}
export function fallenHtml() {
  const f = S.fallen || [];
  if (!f.length) return '';
  return `<h2>${t('units.fallen')}</h2><p class="syp">${f
    .slice(-20)
    .reverse()
    .map(
      x => `🪦 ${x.n}, ${x.r}, ${x.town ? t('units.fellTown') : t('units.fellOn', { level: x.L })}`,
    )
    .join('<br>')}</p>`;
}
/** @param {Champion} c */
function skillsHtml(c) {
  const bar = (h, per, l) =>
    `<div class="hb" style="height:6px;margin-top:3px"><i style="width:${l >= 10 ? 100 : Math.round((100 * (h % per)) / per)}%;background:var(--acc)"></i></div>`;
  const gr = Object.keys(SKI)
    .map(k => {
      const h = (c.gs || {})[k] || 0,
        l = gLv(c, k);
      return `<tr><td>${SKI[k]} ${SKN[k]}${aff(c, k) > 1 ? ' <span style="color:var(--mute);font-weight:400">· talent</span>' : ''}${bar(h, 6, l)}</td><td>Lv ${l}</td></tr>`;
    })
    .join('');
  const wr = Object.keys(SKL)
    .filter(k => k !== 'arcane' || TOWER.classes.includes(c.cls))
    .map(k => {
      const h = (c.sk || {})[k] || 0,
        l = jLv(c, k);
      return `<tr><td>${SKL[k].e} ${SKL[k].n}${bar(h, 24, l)}</td><td>Lv ${l}</td></tr>`;
    })
    .join('');
  const hs = (c.heals || []).filter(id => HEAL_SKILLS[id]);
  const mp = magePath(c);
  const mage = mp.length
    ? `<h2 style="margin:4px 0 6px">${t('skills.path', { el: ELS[c.el].e + ' ' + ELS[c.el].n })}</h2><table>${mp.map(sp => `<tr style="${sp.known ? '' : 'opacity:.55'}"><td>${sp.known ? '🔮' : '🔒'} ${sp.n}</td><td>${sp.d} <span style="color:var(--mute)">${sp.known ? t('skills.mana', { n: sp.mp }) : t('skills.unlocks', { lv: Math.max(1, sp.lv - (c.star - 1) * MAGE_HEADSTART) })}</span></td></tr>`).join('')}</table>`
    : '';
  const ds = (c.dskills || []).filter(id => DPS_SKILLS[id]);
  const dps = ds.length
    ? `<h2 style="margin:4px 0 6px">${t('skills.combat')}</h2><table>${ds.map(id => `<tr><td>⚔️ ${DPS_SKILLS[id].n}</td><td>${DPS_SKILLS[id].d} <span style="color:var(--mute)">${t('skills.mana', { n: DPS_SKILLS[id].mp })}</span></td></tr>`).join('')}</table>`
    : '';
  const heal = hs.length
    ? `<h2 style="margin:4px 0 6px">${t('skills.healing')}</h2><table>${hs.map(id => `<tr><td>💚 ${HEAL_SKILLS[id].n}</td><td>${HEAL_SKILLS[id].d} <span style="color:var(--mute)">${t('skills.mana', { n: HEAL_SKILLS[id].mp })} · ${t(HEAL_SKILLS[id].type === 'group' ? 'skills.radius' : 'skills.reach', { n: HEAL_SKILLS[id].range || RAID.healRange })}</span></td></tr>`).join('')}</table>`
    : '';
  return (
    heal +
    mage +
    dps +
    `<h2 style="margin:4px 0 6px">${t('skills.gathering')}</h2><table>${gr}</table><p class="syp">${t('skills.gatherAbout')}</p><h2 style="margin:12px 0 6px">${t('skills.crafts')}</h2><table>${wr}</table><p class="syp">${t('skills.craftAbout', { job: `<b>${jobTxt(c)}</b>` })}</p><p class="syp">${Object.values(
      SKL,
    )
      .map(x => x.e + ' ' + x.fx)
      .join('<br>')}</p>`
  );
}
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
export function codexHtml() {
  return `<details class="codex"><summary>${t('units.codex')}</summary>${Object.entries(LEG)
    .map(([id, L]) => {
      const own = allC().some(x => x.legend === id),
        gone = (S.fallen || []).some(f => f.n === L.name);
      return `<div class="lgc"><div class="splw"><img class="splash" src="${L.img}" alt="${t('units.codexSplash', { name: L.name, title: L.title })}"></div><h2 style="margin:0">${L.name}</h2><div class="syp" style="margin:2px 0 6px"><span class="st" style="color:#c58a14">${'★'.repeat(6)}</span> · ${ROLE[L.role]} · ${L.title} · <b>${t(own ? 'units.inRoster' : gone ? 'raid.state.fallen' : 'units.notYet')}</b></div><p style="font-size:calc(14px*var(--ts,1));margin:0 0 6px">${L.bio}</p><b style="font-size:calc(14px*var(--ts,1))">${t('raid.abilities')}</b><ul>${L.kit.map(k => `<li><b>${k[0]}:</b> ${k[1]}</li>`).join('')}</ul><b style="font-size:calc(14px*var(--ts,1))">${t('units.voice')}</b><ul>${L.lines.map(x => `<li>${x}</li>`).join('')}</ul>${own || gone ? '' : `<p class="syp">${t('units.legendChance')}</p>`}</div>`;
    })
    .join('')}</details>`;
}
/** @param {Champion} c */
function combatHtml(c, s, row, crit, acc, d) {
  const k = c.cls,
    m = mood(c),
    cd = k === 'Assassin' ? 220 : 150,
    mx = (c.lv || 1) >= MAX_LV;
  return `<table>${c.born ? row(t('row.stars'), t('row.promoted', { star: c.star, born: c.born })) : ''}${row(t('row.level'), (c.lv || 1) + ' / ' + MAX_LV + (mx ? ' ' + t('row.max') : ''))}${row(t('row.climb'), (floorOf(c) ? t('row.cleared', { n: floorOf(c) }) : t('row.notStarted')) + (mx ? '' : ' · ' + t('row.next', { n: floorOf(c) + 1 })))}${row(t('row.health'), s.hp)}${row(t('row.damage'), s.atk)}${row(t('row.defense'), s.def)}${row(t('row.accuracy'), acc + '%')}${row(t('row.critChance'), crit + '%')}${row(t('row.critDamage'), cd + '%')}${row(t('row.attacks'), rangedOf(c) ? t(rangedOf(c).shots > 1 ? 'row.shots' : 'row.shot', { n: rangedOf(c).shots }) : '1')}${row(t('row.pierce'), t(k === 'Mage' || k === 'Necromancer' || (rangedOf(c) || {}).pierce ? 'row.yes' : 'row.no'))}${k === 'Necromancer' ? row(t('row.special'), t('row.minions')) : ''}${c.el ? row(t('hero.element'), ELS[c.el].e + ' ' + ELS[c.el].n) : ''}${row(t('row.mood'), m.m === 1 ? t('row.none') : t('row.stats', { p: (m.m > 1 ? '+' : '') + Math.round((m.m - 1) * 100) }))}${row(t('row.resolveFx'), (c.rs ?? 50) >= 70 ? t('row.stats', { p: '+5' }) : t('row.none'))}${
    S.champs.includes(c)
      ? row(
          t('row.bonds'),
          (() => {
            const b = Math.round((bondMul(c, S.champs) - 1) * 100);
            return b ? t('row.bondFx', { p: (b > 0 ? '+' : '') + b }) : t('row.none');
          })(),
        )
      : ''
  }${row(t('row.wins'), c.wins || 0)}</table>${d ? `<p style="font-size:calc(14px*var(--ts,1));margin:10px 0 0">${d}</p>` : ''}${
    c.el
      ? (() => {
          const i = elInfo(c.el);
          return `<p class="syp" style="margin-top:10px">${t('units.elNote', { el: ELS[c.el].e + ' ' + ELS[c.el].n, good: i.good.join(', '), bad: i.bad.join(', ') })}</p><div class="chips">${Object.keys(
            ELS,
          )
            .map(
              q =>
                `<button class="chip ${c.el === q ? 'on' : ''}" data-el="${q}" ${c.el === q || S.res.gold < 80 || UI.busy ? 'disabled' : ''}>${ELS[q].e} ${ELS[q].n}</button>`,
            )
            .join('')}</div>`;
        })()
      : ''
  }${c.legend ? `<p class="syp">${LEG[c.legend].kit.map(x => `<b>${x[0]}:</b> ${x[1]}`).join('<br>')}</p>` : ''}`;
}
/** @param {Champion} c */
function socialHtml(c, row) {
  return socialBase(c, row) + wishHtml(c);
}
/** @param {Champion} c */
function socialBase(c, row) {
  const so = c.soc ?? 50,
    sl = t(
      so >= 70 ? 'soc.very' : so >= 45 ? 'soc.friendly' : so >= 25 ? 'soc.reserved' : 'soc.loner',
    );
  return `<table>${row(t('hero.pers'), c.pers || '—')}${row(t('row.soc'), so + ' · ' + sl)}${row(t('row.happy'), mood(c).e + ' ' + Math.round(c.hap ?? 50) + ' · ' + mood(c).n)}${row(t('row.resolve'), resolveTxt(c))}${c.grief ? row(t('row.grieving'), t('row.grief', { name: c.grief.n, h: Math.ceil(c.grief.h) })) : ''}${row(t('row.home'), homeTxt(c))}${row(t('row.job'), jobTxt(c))}${row(t('row.wins'), c.wins || 0)}</table><p class="syp">${PERS[c.pers] || ''} ${so >= 60 ? t('soc.busy') : so < 40 ? t('soc.crowded') : ''}</p>${relHtml(c)}`;
}

// ---------- star promotion ----------
/** @param {Champion} c */
function promoInfo(c) {
  const p = !c.legend && PROMOTE[c.star];
  return p ? { ...p, ready: floorOf(c) >= p.at, paid: afford(p.cost) } : null;
}
/** @param {Champion} c */
function promoHtml(c) {
  const p = promoInfo(c);
  const head = `<h2 style="margin:12px 0 6px">${t('promo.title')}</h2>`;
  const note = UI.promoMsg ? `<div class="dt" style="margin:0 0 8px">${UI.promoMsg}</div>` : '';
  if (!p) return head + note + `<p class="syp">${t('promo.max')}</p>`;
  const can = p.ready && p.paid && !UI.busy,
    ok = 100 - p.fail - p.death;
  return (
    head +
    note +
    `<p class="syp">${t('promo.needs', { from: c.star, to: c.star + 1, level: p.at, name: c.name, now: floorOf(c) >= p.at ? t('promo.done') : t('promo.now', { level: floorOf(c) }) })}</p>` +
    matsHtml(p.cost).replace(t('mats.need'), t('mats.attempt')) +
    `<p class="syp">${t('promo.chances', { ok, fail: p.fail, death: p.death })}</p>` +
    `<button class="cta" id="promo" ${can ? '' : 'disabled'}>${UI.promoArm ? t('promo.confirm', { name: c.name }) : t('promo.go')}</button>`
  );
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
  draw();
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
    o.addEventListener('click', e => e.target.closest('#found') && foundTown());
  }
  const n = (S.fallen || []).length,
    past = S.towns || [];
  o.hidden = false;
  o.innerHTML = `<div class="lostc"><div class="lostp" aria-hidden="true">🏚️</div><h2>${t('lost.title')}</h2><p>${t(n === 1 ? 'lost.one' : 'lost.many', { n, level: S.unlocked || 1 })}</p>${past.length ? `<p class="lostm">${t('lost.past', { n: past.length, deepest: Math.max(S.unlocked || 1, ...past.map(x => x.lv)) })}</p>` : ''}<button class="cta" id="found">${t('lost.found')}</button></div>`;
}
