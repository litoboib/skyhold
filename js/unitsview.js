// The Units screen: the champion list and sheet, skins, synthesizer, fallen, codex. Rules live in units.js.
import { t } from './text.js';
import {
  ELS,
  LEG,
  MAX_LV,
  PARTY_MAX,
  PORTRAIT,
  RETRAIN,
  RI,
  ROLE,
  ROLED,
  SKINS,
} from './champions.js';
import {
  DESC,
  DPS_SKILLS,
  HEAL_SKILLS,
  MAGE_HEADSTART,
  SKILLS,
  SUPPORT_LEARN,
  SUPPORT_USE,
  TANK_SKILLS,
} from './skills.js';
import { supportOf } from './supportskills.js';
import { SKL } from './jobtables.js';
import { TOWER } from './buildings.js';
import { RAID } from './dungeons.js';
import { PERS } from './life.js';
import { RUN, S, allC } from './core.js';
import { UI } from './dom.js';
import { avatar } from './anim.js';
import { eqBonus, rangedOf } from './inventory.js';
import { GEAR_REGEN } from './gear.js';
import { invHtml } from './invview.js';
import { skillPic } from './skillart.js';
import { recall, bondMul, relLab, relV } from './relationships.js';
import { homeTxt, mood } from './lodge.js';
import { jLv, jobTxt } from './town.js';
import { isOut, outTxt } from './wildgate.js';
import { askDissolve } from './ask.js';
import { inMist, restLeft, trip } from './trip.js';
import { mistStatus } from './mist.js';
import { accOf, elInfo } from './combat.js';
import { matsHtml } from './mappanel.js';
import { wishHtml } from './wishview.js';
import { heroOf, heroTag } from './hero.js';
import { figLater, figWhenReady } from './fig3d.js';
import { flatFace } from './flatface.js';
import { t3Want } from './town3d.js';
import { taxLine, taxTag } from './taxview.js';
import { R, RCOL } from './raid.js';
import { jailed } from './jail.js';
import { portal, townMoney } from './money.js';
import { portalPrice, townEmpty } from './portal.js';
import { draw } from './ui.js';
import {
  allUnits,
  essOf,
  fearful,
  floorOf,
  magePath,
  promoInfo,
  resolve,
  stats,
  synth,
  foundTown,
  townLost,
} from './units.js';
import { MAP_BUTTONS } from './buttons.js';
import { askFound } from './ask.js';
import { page } from './pages.js';

// A champion's picture for their card: their own art (a legend's, or PORTRAIT by class), else
// their 3D figure (fig3d.js), or without 3D a drawn one (flatface.js), else their role's sign
// while the 3D art loads.
// (Only while a card still shows that sign: cards drawn since the art came have their pictures, and
// drawing them anew would take them from under a finger.)
const redrawCards = () => UI.tab === 'units' && document.querySelector('#units .csign') && draw();
/** @param {Champion} c */
export function cardPic(c) {
  const own =
      (c.legend && LEG[c.legend] && LEG[c.legend].img) || PORTRAIT[c.cls || ''] || PORTRAIT[c.role],
    src = own || figLater(c) || flatFace(c, true);
  if (!src) figWhenReady(redrawCards);
  return src
    ? `<img class="${own ? 'art' : t3Want() ? 'fig' : 'flat'}" src="${src}" alt="">`
    : `<span class="csign">${RI[c.role] || '?'}</span>`;
}
// Who cannot go into the Mist now, and for how long: away on a trip, or resting from
// the last one.
/** @param {Champion} c */
export function mistTag(c) {
  const out = trip(),
    rest = restLeft(c),
    why = inMist(c.name)
      ? out
        ? t('trip.awayLeft', { left: mistStatus(out).left.replaceAll(' ', '\u00a0') })
        : t('trip.away')
      : // (The days and hours stay on one line.)
        rest && t('trip.resting', { left: rest.replaceAll(' ', '\u00a0') });
  return why ? `<span class="ccw">${why}</span>` : '';
}
// A champion's tall card: picture, role and element signs, level, stars and name. attrs: the
// button's class and data attributes.
export function champCard(
  /** @type {{ c: Champion, loc: string }} */ y,
  /** @type {string} */ attrs,
  tag = t('units.partyTag'),
) {
  const c = y.c;
  return `<button ${attrs} style="--rc:${RCOL[c.role] || '#8a7458'}" aria-label="${c.name}">${cardPic(c)}<span class="ccb"><i title="${ROLE[c.role]}">${RI[c.role] || ''}</i>${c.el ? `<i>${ELS[c.el].e}</i>` : ''}${fearful(c) ? '<i>😨</i>' : ''}${c.grief ? '<i>🖤</i>' : ''}</span>${y.loc === 'Party' ? `<span class="ccp">${tag}</span>` : ''}${mistTag(c)}<span class="ccf">${taxTag(c)}<span class="ccl"><small>LV.</small>${c.lv || 1}</span><span class="ccs">${'★'.repeat(c.star)}</span><b>${heroTag(c)}${c.name}</b></span></button>`;
}
// The Champions screen: a tall card for every champion (party first); tap one for their page.
// While swapping, the cards that can take the picked champion's place are lit.
export function gridHtml() {
  const u = allUnits();
  if (!u.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  const x = u[UI.usel] || u[0];
  const card = (/** @type {{ c: Champion, loc: string }} */ y, /** @type {number} */ j) =>
    champCard(
      y,
      `class="ccard ${UI.usw && y.loc !== x.loc ? 'tg' : ''} ${UI.usw && j === UI.usel ? 'on' : ''}" data-u="${j}"`,
    );
  // Party first, then the reserve (allUnits already lists them so).
  const order = u.map((y, j) => card(y, j));
  return `${S.started && !heroOf() && !S.heroName ? `<button class="cta hmk" data-mkhero="1">${t('bld.chamber.hero')}</button>` : ''}<div class="ghead"><h2>${t('lobby.champions')}</h2><span>${t(u.length === 1 ? 'units.countOne' : 'units.count', { n: u.length, party: S.champs.length, max: PARTY_MAX })}</span></div>${UI.usw ? `<p class="mnote gsw">${t(x.loc === 'Party' ? 'units.tapReserve' : 'units.tapParty')} <button class="chip" id="sw">${t('units.cancelSwap')}</button></p>` : ''}<div class="cgrid">${order.join('')}</div>`;
}
export function unitsHtml() {
  const u = allUnits();
  if (!u.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  if (UI.usel >= u.length) UI.usel = 0;
  const x = u[UI.usel],
    c = x.c,
    s = stats(c),
    k = c.cls,
    known = SKILLS[c.role] ? supportOf(c) : [],
    sub = c.cls || known.join(', ');
  const crit = 10 + (k === 'Assassin' ? 25 : 0) + Math.round(100 * ((rangedOf(c) || {}).crit || 0)),
    acc = accOf(c),
    d =
      known.map(id => `${known.length > 1 ? `<b>${id}:</b> ` : ''}${DESC[id]}`).join('<br>') ||
      DESC[sub] ||
      ROLED[c.role] ||
      '';
  const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const st = (
    /** @type {string} */ ic,
    /** @type {string} */ n,
    /** @type {string | number} */ v,
  ) => `<div class="cst"><span>${ic} ${n}</span><b>${v}</b></div>`;
  return `<div class="chead"><button class="cback" data-ugrid="1">${t('units.back')}</button></div><div class="chero"><div class="cfig" style="--rc:${RCOL[c.role] || '#8a7458'}"><span class="cfb">${cardPic(c)}</span></div><div class="cside"><div class="cstars" aria-label="${t(c.star === 1 ? 'units.starOne' : 'units.stars', { n: c.star })}">${'★'.repeat(c.star)}</div><div class="cname"><span class="clv"><small>LV.</small>${c.lv || 1}<small>/${MAX_LV}</small></span><b>${heroTag(c)}${c.name}</b></div><div class="crole">${c.hero ? `<b class="hyou">${t('units.yourHero')}</b> · ` : ''}${ROLE[c.role]}${sub ? ' · ' + (c.el ? ELS[c.el].e + ' ' + sub : sub) : ''}</div><div class="cloc ${x.loc === 'Party' ? 'in' : ''}">${t(x.loc === 'Party' ? 'units.inParty' : 'units.inReserve')}${jailed(c) ? ' · ' + t('lodge.at.jail') : inMist(c.name) ? ' · ' + t('trip.away') : restLeft(c) ? ' · ' + t('trip.resting', { left: restLeft(c) }) : ''}${fearful(c) ? ' · 😨' : ''}${c.grief ? ' · 🖤' : ''}</div>${taxLine(c)}<div class="cstat"><div class="csh">${t('units.status')}</div>${st('❤️', t('row.health'), s.hp)}${st('⚔️', t('row.damage'), s.atk)}${st('🛡️', t('row.defense'), s.def)}${st('🎯', t('row.accuracy'), acc + '%')}${st('💥', t('row.critChance'), crit + '%')}</div></div></div>
 <div class="dt"><h2 class="sr">${heroTag(c)}${c.name}</h2>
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
 ${UI.swmsg ? `<p class="swno" role="status">${UI.swmsg}</p>` : ''}<p style="font-size:calc(12.5px*var(--ts,1));color:var(--mute);margin:8px 0 0">${t(UI.usw ? (x.loc === 'Party' ? 'units.tapReserve' : 'units.tapParty') : 'units.statsNote')}</p></div>`;
}
/** @param {Champion} c */
export function ico(c) {
  const k = SKINS.find(x => x.id === c.skin);
  if (c.legend && !k) return avatar(c, `<img class="pic" src="${LEG[c.legend].img}" alt="">`);
  return avatar(c, k ? k.e : RI[c.role]);
}
/** @param {Champion} c */
export function skinsHtml(c) {
  const own = SKINS.filter(k => k.r === c.role && (S.skins || []).includes(k.id));
  const sc = (id, e, n, bg) => {
    const on = (c.skin || 'default') === id;
    return `<button class="skc ${on ? 'on' : ''}" data-skin="${id}" aria-pressed="${on}"><span class="skb" style="background:${bg}" aria-hidden="true">${e}</span><b>${n}</b><small>${t(on ? 'skin.on' : 'skin.tap')}</small></button>`;
  };
  return `<div class="skg">${sc('default', RI[c.role], t('skin.default'), 'var(--line)')}${own.map(k => sc(k.id, k.e, k.n, k.c)).join('')}<button class="skc lk" data-gostore="1"><span class="ski" aria-hidden="true">🛒</span><b>${t('skin.more')}</b><small>${t('skin.store')}</small></button></div>`;
}
export function synthHtml() {
  const u = allUnits(),
    byN = n => u.find(y => y.c.name === n);
  UI.syF = UI.syF.filter(n => byN(n)?.loc === 'Reserve' && !isOut(n));
  const card = (y, a, on) =>
    `<button class="ch ${on ? 'on' : ''}" ${a} aria-pressed="${on}"><div class="ic">${ico(y.c)}</div><b>${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>${t('walk.lv', { l: y.c.lv || 1 })} · ✨${essOf(y.c)}</small></button>`;
  let h = `<div class="sth"><h2 style="margin:0">${t('bld.synth')}</h2><button class="chip" id="syb">${t('wild.backToTown')}</button></div><p class="syp">${t('synth.about')}</p>${UI.sym ? `<div class="dt" style="margin:0 0 8px">${UI.sym}</div>` : ''}<p class="syp">${t('synth.have', { n: `<b>✨ ${Math.floor(S.res.essence || 0)}</b>` })}</p>`;
  // Never the hero: they are your main character.
  const rs = u.filter(y => y.loc === 'Reserve' && !isOut(y.c.name) && !y.c.hero);
  h +=
    `<h2>${t('synth.pick')}</h2>` +
    (rs.length
      ? `<div class="party">${rs.map(y => card(y, `data-syf="${y.c.name}"`, UI.syF.includes(y.c.name))).join('')}</div>`
      : `<p class="syp">${t('synth.only')}</p>`);
  // Each name left in UI.syF is in the reserve (filtered just above).
  const gain = UI.syF.reduce((a, n) => a + essOf(/** @type {{ c: Champion }} */ (byN(n)).c), 0);
  h += `<div class="dt"><b>${t('synth.gain', { n: gain })}</b><button class="cta" id="sygo" ${!UI.syF.length || UI.busy ? 'disabled' : ''}>${t('synth.go')}</button><p class="syp">${t('synth.gone')}</p></div>`;
  return h;
}
export function bindSynth(el) {
  el.querySelector('#syb').onclick = () => {
    UI.tab = 'town';
    UI.sym = '';
    draw();
  };
  el.querySelectorAll('[data-syf]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.syf;
        UI.syF = UI.syF.includes(n) ? UI.syF.filter(x => x !== n) : UI.syF.concat(n);
        UI.sym = '';
        draw();
      }),
  );
  const go = el.querySelector('#sygo');
  if (go)
    go.onclick = () => {
      const names = [...UI.syF];
      askDissolve(names, () => {
        if (UI.busy) return;
        UI.sym = synth(names);
        UI.syF = [];
        draw();
      });
    };
}
/** @param {Champion} c */
export function resolveTxt(c) {
  const r = resolve(c);
  return r.e + ' ' + Math.round(c.rs ?? 50) + ' · ' + r.n;
}
/** Where and how one of the fallen died, in a few words. @param {Death} x */
const fellTxt = x =>
  x.town
    ? t('units.fellTown')
    : x.by === 'trip' || x.by === 'hunger' || x.by === 'rite'
      ? t('units.fell.' + x.by)
      : t('units.fellOn', { level: x.L });
export function fallenHtml() {
  const f = S.fallen || [];
  if (!f.length) return '';
  return `<h2>${t('units.fallen')}</h2><p class="syp">${f
    .slice(-20)
    .reverse()
    .map(x => `🪦 ${x.n}, ${x.r}, ${fellTxt(x)}`)
    .join('<br>')}</p>`;
}
/** @param {Champion} c */
export function skillsHtml(c) {
  const bar = (h, per, l) =>
    `<div class="hb" style="height:6px;margin-top:3px"><i style="width:${l >= 10 ? 100 : Math.round((100 * (h % per)) / per)}%;background:var(--acc)"></i></div>`;
  const wr = Object.keys(SKL)
    .filter(k => k !== 'arcane' || TOWER.classes.includes(c.cls || ''))
    .map(k => {
      const h = (c.sk || {})[k] || 0,
        l = jLv(c, k);
      return `<tr><td>${SKL[k].e} ${SKL[k].n}${bar(h, 24, l)}</td><td>${t('walk.lv', { l })}</td></tr>`;
    })
    .join('');
  const hs = (c.heals || []).filter(id => HEAL_SKILLS[id]);
  const mp = magePath(c);
  const mage = mp.length
    ? `<h2 style="margin:4px 0 6px">${t('skills.path', { el: ELS[c.el].e + ' ' + ELS[c.el].n })}</h2><table>${mp.map(sp => `<tr style="${sp.known ? '' : 'opacity:.55'}"><td>${sp.known ? skillPic('m:' + sp.n) : '🔒'} ${sp.n}</td><td>${sp.d} <span style="color:var(--mute)">${sp.known ? t('skills.mana', { n: sp.mp }) : t('skills.unlocks', { lv: Math.max(1, sp.lv - (c.star - 1) * MAGE_HEADSTART) })}</span></td></tr>`).join('')}</table>`
    : '';
  const ds = (c.dskills || []).filter(id => DPS_SKILLS[id]);
  const dps = ds.length
    ? `<h2 style="margin:4px 0 6px">${t('skills.combat')}</h2><table>${ds.map(id => `<tr><td>${skillPic('d:' + id)} ${DPS_SKILLS[id].n}</td><td>${DPS_SKILLS[id].d} <span style="color:var(--mute)">${t('skills.mana', { n: DPS_SKILLS[id].mp })}</span></td></tr>`).join('')}</table>`
    : '';
  // What their role alone gives them: a tank's own, the healer's Shield Bubble, and the skills
  // of an enhancer or a sabotager (as on the wheel in battle: raidAbilities, js/raidorders.js).
  const own = (
    /** @type {string} */ id,
    /** @type {string} */ n,
    /** @type {string} */ d,
    mp = 0,
  ) =>
    `<tr><td style="white-space:nowrap">${skillPic(id)} ${n}</td><td>${d}${mp ? ` <span style="color:var(--mute)">${t('skills.mana', { n: mp })}</span>` : ''}</td></tr>`;
  const bubble =
    c.role === 'healer'
      ? own('b:bubble', t('raid.ab.bubble'), t('raid.ab.bubbleNote'), RAID.bubble.mp)
      : '';
  const role =
    c.role === 'tank'
      ? own('t:taunt', t('raid.ab.taunt'), t('raid.ab.tauntNote'), RAID.skill.tank.mp) +
        own('c:sweep', t('raid.ab.sweep'), t('raid.ab.sweepNote')) +
        own('w:wall', t('raid.tag.shieldWall'), t('raid.ab.wallNote')) +
        own('k:bash', t('raid.ab.bash'), t('raid.ab.bashNote'), RAID.bash.mp) +
        (c.tskills || [])
          .map(id => TANK_SKILLS[id])
          .map((k, i) => (k ? own('r:' + c.tskills?.[i], k.n, k.d, k.mp) : ''))
          .join('')
      : SKILLS[c.role]
        ? supportOf(c)
            .map(k => own('s:' + k, k, DESC[k], SUPPORT_USE[k].mp))
            .join('')
        : '';
  const roles = role
    ? `<h2 style="margin:4px 0 6px">${t('skills.combat')}</h2><table>${role}</table>${SKILLS[c.role] && supportOf(c).length < SUPPORT_LEARN[SUPPORT_LEARN.length - 1] ? `<p class="syp">${t('skills.moreStars', { n: supportOf(c).length, most: SUPPORT_LEARN[SUPPORT_LEARN.length - 1] })}</p>` : ''}`
    : '';
  const heal =
    hs.length || bubble
      ? `<h2 style="margin:4px 0 6px">${t('skills.healing')}</h2><table>${bubble}${hs.map(id => `<tr><td>${skillPic('h:' + id)} ${HEAL_SKILLS[id].n}</td><td>${HEAL_SKILLS[id].d} <span style="color:var(--mute)">${t('skills.mana', { n: HEAL_SKILLS[id].mp })} · ${t(HEAL_SKILLS[id].type === 'group' ? 'skills.radius' : 'skills.reach', { n: HEAL_SKILLS[id].range || RAID.healRange })}</span></td></tr>`).join('')}</table>`
      : '';
  return (
    roles +
    heal +
    mage +
    dps +
    `<h2 style="margin:4px 0 6px">${t('skills.crafts')}</h2><table>${wr}</table><p class="syp">${t('skills.craftAbout', { job: `<b>${jobTxt(c)}</b>` })}</p><p class="syp">${Object.values(
      SKL,
    )
      .map(x => x.e + ' ' + x.fx)
      .join('<br>')}</p>`
  );
}
export function codexHtml() {
  return `<details class="codex"><summary>${t('units.codex')}</summary>${Object.entries(LEG)
    .map(([id, L]) => {
      const own = allC().some(x => x.legend === id),
        gone = (S.fallen || []).some(f => f.n === L.name);
      return `<div class="lgc"><div class="splw"><img class="splash" src="${L.img}" alt="${t('units.codexSplash', { name: L.name, title: L.title })}"></div><h2 style="margin:0">${L.name}</h2><div class="syp" style="margin:2px 0 6px"><span class="st" style="color:#c58a14">${'★'.repeat(6)}</span> · ${ROLE[L.role]} · ${L.title} · <b>${t(own ? 'units.inRoster' : gone ? 'raid.state.fallen' : 'units.notYet')}</b></div><p style="font-size:calc(14px*var(--ts,1));margin:0 0 6px">${L.bio}</p><b style="font-size:calc(14px*var(--ts,1))">${t('raid.abilities')}</b><ul>${L.kit.map(k => `<li><b>${k[0]}:</b> ${k[1]}</li>`).join('')}</ul><b style="font-size:calc(14px*var(--ts,1))">${t('units.voice')}</b><ul>${L.lines.map(x => `<li>${x}</li>`).join('')}</ul>${own || gone ? '' : `<p class="syp">${t('units.legendChance')}</p>`}</div>`;
    })
    .join('')}</details>`;
}
// The health their gear gives back, fights included (js/selfheal.js).
/** @param {Champion} c */
const regenTxt = c => {
  const n = eqBonus(c).regen;
  return n ? t('row.regenNote', { n: '+' + n, s: GEAR_REGEN.every }) : t('row.none');
};
/** @param {Champion} c */
export function combatHtml(c, s, row, crit, acc, d) {
  const k = c.cls,
    m = mood(c),
    cd = k === 'Assassin' ? 220 : 150,
    mx = (c.lv || 1) >= MAX_LV,
    rg = rangedOf(c);
  return `<table>${c.born ? row(t('row.stars'), t('row.promoted', { star: c.star, born: c.born })) : ''}${row(t('row.level'), (c.lv || 1) + ' / ' + MAX_LV + (mx ? ' ' + t('row.max') : ''))}${row(t('row.climb'), (floorOf(c) ? t('row.cleared', { n: floorOf(c) }) : t('row.notStarted')) + (mx ? '' : ' · ' + t('row.next', { n: floorOf(c) + 1 })))}${row(t('row.health'), s.hp)}${row(t('row.damage'), s.atk)}${row(t('row.defense'), s.def)}${row(t('row.regen'), regenTxt(c))}${row(t('row.accuracy'), acc + '%')}${row(t('row.critChance'), crit + '%')}${row(t('row.critDamage'), cd + '%')}${row(t('row.attacks'), rg ? t((rg.shots ?? 1) > 1 ? 'row.shots' : 'row.shot', { n: rg.shots ?? 1 }) : '1')}${row(t('row.pierce'), t(k === 'Mage' || k === 'Necromancer' || (rangedOf(c) || {}).pierce ? 'row.yes' : 'row.no'))}${k === 'Necromancer' ? row(t('row.special'), t('row.minions')) : ''}${c.el ? row(t('hero.element'), ELS[c.el].e + ' ' + ELS[c.el].n) : ''}${row(t('row.mood'), m.m === 1 ? t('row.none') : t('row.stats', { p: (m.m > 1 ? '+' : '') + Math.round((m.m - 1) * 100) }))}${row(t('row.resolveFx'), (c.rs ?? 50) >= 70 ? t('row.stats', { p: '+5' }) : t('row.none'))}${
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
          return `<p class="syp" style="margin-top:10px">${t('units.elNote', { el: ELS[c.el].e + ' ' + ELS[c.el].n, good: i.good.join(', '), bad: i.bad.join(', '), cost: RETRAIN })}</p><div class="chips">${Object.keys(
            ELS,
          )
            .map(
              q =>
                `<button class="chip ${c.el === q ? 'on' : ''}" data-el="${q}" ${c.el === q || townMoney() < RETRAIN || UI.busy || isOut(c.name) ? 'disabled' : ''}>${ELS[q].e} ${ELS[q].n}</button>`,
            )
            .join('')}</div>`;
        })()
      : ''
  }${c.legend ? `<p class="syp">${LEG[c.legend].kit.map(x => `<b>${x[0]}:</b> ${x[1]}`).join('<br>')}</p>` : ''}`;
}
/** @param {Champion} c */
export function socialHtml(c, row) {
  const diary = c.memories?.length
    ? `<section class="recollections"><h3>${t('soc.memories')}</h3><ol>${c.memories.map(m => `<li>${recall(m)}</li>`).join('')}</ol></section>`
    : '';
  return socialBase(c, row) + diary + wishHtml(c);
}
/** @param {Champion} c */
export function socialBase(c, row) {
  const so = c.soc ?? 50,
    sl = t(
      so >= 70 ? 'soc.very' : so >= 45 ? 'soc.friendly' : so >= 25 ? 'soc.reserved' : 'soc.loner',
    );
  return `<table>${row(t('hero.pers'), c.pers || '—')}${row(t('row.soc'), so + ' · ' + sl)}${row(t('row.happy'), mood(c).e + ' ' + Math.round(c.hap ?? 50) + ' · ' + mood(c).n)}${row(t('row.resolve'), resolveTxt(c))}${c.grief ? row(t('row.grieving'), t('row.grief', { name: c.grief.n, h: Math.ceil(c.grief.h) })) : ''}${row(t('row.home'), homeTxt(c))}${row(t('row.job'), jobTxt(c))}${row(t('row.wins'), c.wins || 0)}</table><p class="syp">${PERS[c.pers] || ''} ${so >= 60 ? t('soc.busy') : so < 40 ? t('soc.crowded') : ''}</p>${relHtml(c)}`;
}

/** @param {Champion} c */
export function promoHtml(c) {
  const p = promoInfo(c);
  const head = `<h2 style="margin:12px 0 6px">${t('promo.title')}</h2>`;
  const note = UI.promoMsg ? `<div class="dt" style="margin:0 0 8px">${UI.promoMsg}</div>` : '';
  if (!p) return head + note + `<p class="syp">${t('promo.max')}</p>`;
  const out = isOut(c.name),
    can = p.ready && p.paid && !UI.busy && !out,
    ok = 100 - p.fail - p.death;
  return (
    head +
    note +
    `<p class="syp">${t('promo.needs', { from: c.star, to: c.star + 1, level: p.at, name: c.name, now: floorOf(c) >= p.at ? t('promo.done') : t('promo.now', { level: floorOf(c) }) })}</p>` +
    matsHtml(p.cost).replace(t('mats.need'), t('mats.attempt')) +
    `<p class="syp">${t('promo.chances', { ok, fail: p.fail, death: p.death })}</p>` +
    `<button class="cta" id="promo" ${can ? '' : 'disabled'}>${t('promo.go')}</button>` +
    (out ? `<p class="syp">${outTxt(c)}</p>` : '')
  );
}
/** @param {Champion} c */
export function relHtml(c) {
  const L = allC()
    .filter(o => o !== c)
    .map(o => ({ o, v: relV(c.name, o.name) }))
    .filter(x => Math.abs(x.v) >= 5)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 6);
  return (
    `<h2 style="margin:12px 0 6px">${t('rel.title')}</h2>` +
    (L.length
      ? `<table>${L.map(x => {
          const l = relLab(x.v);
          return `<tr><td>${ico(x.o)} ${x.o.name}</td><td>${l.e} ${l.n} <span style="color:var(--mute);font-weight:400">(${Math.round(x.v)})</span></td></tr>`;
        }).join('')}</table>`
      : `<p class="syp">${t('rel.none')}</p>`) +
    (() => {
      const ev = (S.evts || [])
        .filter(e => e.a === c.name || e.b === c.name)
        .slice(-3)
        .reverse();
      return ev.length
        ? `<h2 style="margin:12px 0 6px">${t('rel.recent')}</h2>` +
            ev.map(e => `<p class="syp" style="margin:4px 0">💞 ${e.txt}</p>`).join('')
        : '';
    })() +
    `<p class="syp">${t('rel.note')}</p>`
  );
}
// ---------- A fallen town ----------
// Starts over on a fresh island (foundTown in units.js), back on the town screen.
export function newTown() {
  UI.sel = 1;
  UI.msel = null;
  UI.bk = null;
  UI.tab = 'town';
  foundTown();
}
// Shows the "all lost" screen over everything while the town has fallen.
export function lostCheck() {
  let o = document.getElementById('lost');
  const empty = townEmpty() && !RUN.busy && !R;
  if (!townLost() && !empty) {
    if (o) o.hidden = true;
    return;
  }
  if (!o) {
    o = document.createElement('div');
    o.id = 'lost';
    document.body.appendChild(o);
    o.addEventListener(
      'click',
      e => /** @type {Element} */ (e.target).closest('#found') && newTown(),
    );
  }
  const n = (S.fallen || []).length,
    past = S.towns || [];
  o.hidden = false;
  // Nobody is left, for now: the days fly by until the portal brings someone (js/portal.js).
  if (empty) {
    const held = Math.floor(portal().held),
      price = portalPrice();
    o.innerHTML = `<div class="lostc"><div class="lostp" aria-hidden="true">🌀</div><h2>${t('lost.empty')}</h2><p>${t('lost.empty.text')}</p><div class="mr portalFill"><span class="mi" aria-hidden="true">◆</span><span class="mb"><i style="width:${Math.min(100, (100 * held) / price)}%"></i><em>${t('bld.chamber.held', { n: held, price })}</em></span></div><p class="lostm">${t('lost.empty.town')}</p></div>`;
    return;
  }
  o.innerHTML = `<div class="lostc"><div class="lostp" aria-hidden="true">🏚️</div><h2>${t('lost.title')}</h2><p>${t(n === 1 ? 'lost.one' : 'lost.many', { n, level: S.unlocked || 1 })}</p>${past.length ? `<p class="lostm">${t('lost.past', { n: past.length, deepest: Math.max(S.unlocked || 1, ...past.map(x => x.lv)) })}</p>` : ''}<button class="cta" id="found">${t('lost.found')}</button></div>`;
}

// From the Map (js/buttons.js): the way to the Synthesis page, and founding a new town.
MAP_BUTTONS.on('opensy', () => {
  UI.tab = 'synth';
  UI.msel = null;
  UI.sym = '';
});
MAP_BUTTONS.on('found', () => {
  // (A battle may begin while the question is open: a town in a fight is not left.)
  askFound(() => {
    if (!UI.busy) newTown();
  });
  return false;
});

// The Synthesis page (js/pages.js).
page('synth', 'synth', 'tt', el => {
  el.innerHTML = synthHtml();
  bindSynth(el);
});
