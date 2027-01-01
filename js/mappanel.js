// The panel of a place on the Map screen (js/map.js): what it is, what it costs and its buttons;
// the summoning chamber's part is also the Recruit screen's (js/lobbymenu.js).
import { t } from './text.js';
import { NORMAL, isNormal, tm } from './mode.js';
import { ELS, PARTY_MAX, SUMMON } from './champions.js';
import { MONSTER } from './monsters.js';
import { BLD, MEALS } from './buildings.js';
import { JOB } from './jobtables.js';
import { ROOMS } from './roomtables.js';
import { roadGate, trail } from './road.js';
import { RAID } from './dungeons.js';
import { RESI, RESN, WX, WXL } from './life.js';
import { S, afford, allC, have } from './core.js';
import { UI } from './dom.js';
import { wxNow } from './weather.js';
import { floorOf, freeChampions, legendFree, shortHanded, starOdds } from './units.js';
import { INN, sleeps } from './lodge.js';
import { lodgeArt } from './lodgeview.js';
import { quarterOpen } from './homes.js';
import { bcost, bldLocked, lodgeBase, lodgeMax, maxHp, repCost, slots, topLevel } from './town.js';
import { hpBarHtml } from './townview.js';
import { isOut } from './wildgate.js';
import { portal, stock } from './money.js';
import { portalPrice, portalWaits } from './portal.js';
import { dmul, gSlots, left } from './defenses.js';
import { jailTab } from './jailview.js';
import { elMul, famOf, fight, mon, partyCap, relicAmt, relicOf, seenL } from './combat.js';
import { atSpot } from './wander.js';
import { wanderPanel } from './wanderview.js';

import { ART, PATCH } from './mapart.js';
import { WAITS } from './stonebridgespots.js';
import { tripNow } from './mapmist.js';
import { MAP_BUTTONS } from './buttons.js';

export const art = k =>
  `<svg viewBox="0 0 100 90" aria-hidden="true">${PATCH}${k === 'lodge' ? lodgeArt(S.lodge ? S.lodge.lv : 1) : ART[k]}</svg>`;
export function matsHtml(c) {
  return (
    `<div class="mh">${t('mats.need')}</div>` +
    Object.keys(c)
      .filter(r => c[r] > 0)
      .map(r => {
        const h = Math.floor(stock(r)),
          n = c[r];
        return `<div class="mr"><span class="mi" aria-hidden="true">${RESI[r]}</span><span class="mb ${h >= n ? 'ok' : ''}"><i style="width:${Math.min(100, (100 * h) / n)}%"></i><em>${RESN[r]} ${h}/${n}</em></span></div>`;
      })
      .join('')
  );
}
// The summoning chamber's text, details and buttons (its panel in town, and the Recruit screen
// from the lobby's menu).
export function chamberParts() {
  const bn = (S.bench || []).length;
  if (!S.started)
    return {
      d: t('bld.chamber.first'),
      body: '',
      btn: `<button class="pb" data-act="summon5">${t('bld.chamber.hero')}</button>`,
    };
  // How full the portal is, and what it waits for: nobody buys a champion (js/portal.js).
  const price = portalPrice(),
    held = Math.floor(portal().held),
    wait = portalWaits(),
    few = freeChampions().length < SUMMON.few;
  const line = wait.crystals
    ? t(few ? 'bld.chamber.fills' : 'bld.chamber.waits', { n: wait.crystals, day: SUMMON.draw })
    : wait.bed
      ? ''
      : t('bld.chamber.soon');
  let body =
      `<div class="mr portalFill"><span class="mi" aria-hidden="true">◆</span><span class="mb ${wait.crystals ? '' : 'ok'}"><i style="width:${Math.min(100, (100 * held) / price)}%"></i><em>${t('bld.chamber.held', { n: held, price })}</em></span></div>` +
      (line ? `<p class="pn" role="status">${line}</p>` : '') +
      (wait.bed ? `<p class="pn">🛏️ ${t('bld.chamber.bed.' + wait.bed)}</p>` : '') +
      `<p class="pn">${t('bld.chamber.odds')} ${starOdds()
        .map(([s, p]) => `${s}★ ${+p.toFixed(1)}%`)
        .join(' · ')}</p><p class="pn">${t('bld.chamber.reserve', { n: bn })}</p>`,
    btn = '';
  if (shortHanded()) {
    body += `<p class="pn">${t('bld.chamber.short')}</p>`;
    btn += `<button class="pb" data-act="found">${t('bld.chamber.found')}</button>`;
  }
  return {
    d:
      t('bld.chamber.summon', { each: SUMMON.each, least: SUMMON.least }) +
      (NORMAL.crowd && isNormal() ? ' ' + t('bld.chamber.hurt') : '') +
      (legendFree('emberlyn') ? ' ' + t('bld.chamber.legend') : ''),
    body,
    btn,
  };
}
/**
 * What a panel says: its title, a line about the place, its details, its buttons, and what comes
 * below the buttons.
 * @typedef {{ title: string, d: string, body: string, btn: string, after: string }} Panel
 */
/** The summoning chamber (the portal that calls champions). @returns {Panel | null} */
function chamberPanel() {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  title = t('bld.chamber');
  ({ d, body, btn } = chamberParts());
  if (quarterOpen())
    body = `<button class="pb" data-act="openhm">${t('homes.button')}</button>` + body;
  return { title, d, body, btn, after };
}
/** Today's weather, hour by hour. @returns {Panel | null} */
function weatherPanel() {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  const x = wxNow(),
    ci = Math.floor(x.h / 4);
  title = x.w.e + ' ' + x.w.n;
  d = x.w.d + (x.phase === 'night' ? ' ' + t('wx.night') : '');
  body =
    `<div class="mh">${t('wx.today')}</div>` +
    x.f
      .map(
        (k, i) =>
          `<div class="pn" style="margin:3px 0;${i === ci ? 'color:var(--hudt);font-weight:700' : ''}">${WX[k].e} ${WXL[i]}: ${WX[k].n}${i === ci ? ' ' + t('wx.now') : ''}</div>`,
      )
      .join('') +
    `<p class="pn">${t('wx.about')}</p>`;
  return { title, d, body, btn, after };
}
/** A champion strolling on the map (js/wanderview.js). @returns {Panel | null} */
function walkerPanel(/** @type {string} */ id) {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  const w = wanderPanel(id);
  if (!w) return null;
  ({ t: title, d, body } = w);
  return { title, d, body, btn, after };
}
/** The Town Hall: guards, walls and the jail. @returns {Panel | null} */
function guardPanel() {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  have(S.def);
  const D = S.def;
  title = t('bld.guard');
  d = t('bld.guard.about');
  body = `<p class="pn">${t('bld.guard.state', { n: D.guards.length, max: gSlots(), patrol: D.guards.filter(g => g.pat).length, wall: D.wall, cut: Math.round((1 - dmul()) * 100) })}</p>`;
  btn = `<button class="pb" data-act="opendef">${t('bld.guard.open')}</button><button class="pb" data-act="openjail">${jailTab()}</button><button class="pb" data-act="inside">${t('bld.enter')}</button>`;
  return { title, d, body, btn, after };
}
/** The Explorers' Guild. @returns {Panel | null} */
function wildPanel() {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  title = t('map.wild');
  d = t('guild.about');
  body = tripNow();
  btn = `<button class="pb" data-act="openwild">${t(body ? 'guild.open' : 'guild.plan')}</button>`;
  return { title, d, body, btn, after };
}
/** The inn: beds, chefs, its health and repair. @returns {Panel | null} */
function lodgePanel() {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  have(S.lodge);
  const L = S.lodge,
    rs = L.rooms.filter(Boolean).length,
    ch = L.chefs.filter(Boolean).length;
  title = t('bld.lodge', { lv: L.lv });
  d = t('bld.lodge.about', { cost: INN.night });
  const rx = L.hp > 0 ? atSpot('lodge') : [];
  body = `<p class="pn">${t('bld.lodge.state', { rooms: rs, max: L.rooms.length, stable: allC().filter(c => sleeps(c) === 'stable').length, chefs: ch, lv: L.lv, menu: MEALS[L.lv - 1] })}</p><p class="pn">${t('bld.lodge.relax', { who: rx.length ? rx.map(c => c.name).join(', ') : t('bld.lodge.nobody') })}</p>`;
  btn =
    `<button class="pb" data-act="openlg">${t('bld.lodge.open')}</button>` +
    (L.hp > 0 ? `<button class="pb" data-act="inside">${t('bld.enter')}</button>` : '');
  {
    const mh = lodgeMax(L);
    body = hpBarHtml(L.hp, mh) + body;
    if (L.hp < mh) {
      const rc = repCost(lodgeBase(L), L.hp, mh);
      body +=
        (L.hp <= 0 ? `<p class="pn">${t('bld.lodge.wrecked')}</p>` : '') +
        matsHtml(rc).replace(t('mats.need'), t('mats.repair'));
      btn += `<button class="pb" data-act="repair" ${afford(rc) && !UI.busy ? '' : 'disabled'}>${t('bld.repair')}</button>`;
    }
  }
  return { title, d, body, btn, after };
}
/** The Enchanter's promotions. @returns {Panel | null} */
function synthPanel() {
  const has = !!S.started;
  const bn = (S.bench || []).length;
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  title = t('bld.synth');
  d = t('bld.synth.about');
  body = `<p class="pn">${t('bld.synth.reserve', { n: bn })}</p>`;
  btn = `<button class="pb" data-act="opensy" ${!has || UI.busy ? 'disabled' : ''}>${t('bld.synth.open')}</button>`;
  return { title, d, body, btn, after };
}
/** The dungeon portal: which level, whom they may meet, and the way in. @returns {Panel | null} */
function portalPanel() {
  const has = !!S.started;
  const full = S.champs.length > 0; // any party can enter; PARTY_MAX is the most
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  title = t('bld.portal');
  UI.sel = Math.max(1, Math.min(UI.sel, partyCap()));
  const L = mon(UI.sel),
    cap = partyCap(),
    low = S.champs.length ? S.champs.reduce((a, c) => (floorOf(c) < floorOf(a) ? c : a)) : null;
  const short =
    full && S.champs.length < PARTY_MAX
      ? ' ' + t('portal.short', { n: S.champs.length, max: PARTY_MAX })
      : '';
  d = !has
    ? t('portal.noHero')
    : !full
      ? t('portal.empty')
      : UI.sel === RAID.level
        ? tm('portal.raid', { level: UI.sel, n: RAID.camps.length })
        : !seenL(UI.sel)
          ? t('portal.unknown', { level: UI.sel })
          : tm('portal.level', {
              level: UI.sel,
              n: Math.round(L.count * RAID.share),
              foes: L.name.toLowerCase(),
            }) + (L.bn ? ' ' + t('portal.bottleneck') : '');
  d += short;
  if (full)
    body = `<div class="lvr"><button data-act="lvm" aria-label="${t('portal.prev')}">−</button><span>${t('portal.levelN', { level: UI.sel })}</span><button data-act="lvp" aria-label="${t('portal.next')}">+</button></div>`;
  // (What the page is for, choosing a level and going in, must be in sight on a phone: the
  // button comes right after the level, and the rest, whom you may meet too, below it.)
  if (full)
    after = `${seenL(UI.sel) ? matchupHtml(L.name) : ''}<p class="pn">${(S.firstDone || []).includes(UI.sel) ? t('portal.claimed') : t('portal.reward', { relic: seenL(UI.sel) ? relicOf(UI.sel)[1] + ' ' + relicOf(UI.sel)[2] + ' ×' + relicAmt(UI.sel) : t('portal.unknownRelic') })}</p>${cap < S.unlocked && low ? `<p class="pn">${t('portal.cap', { level: cap, name: low.name, done: floorOf(low) ? t('portal.cleared', { level: floorOf(low) }) : t('portal.none') })}</p>` : ''}${UI.sel === RAID.level ? `<p class="pn">${t('portal.tougher')}</p>` : ''}<p class="pn">${t('portal.growth')}</p><p class="pn">${t('portal.breaks', { left: `<b class="cdv">${left()}</b>` })}</p>`;
  // Someone out in the Mist cannot fight here too: say who, and where to change the party.
  const gone = S.champs.filter(c => isOut(c.name));
  if (gone.length)
    body = `<p class="pn">${t('trip.partyAway', { names: gone.map(c => c.name).join(', ') })}</p>${body}`;
  btn = `<button class="pb" data-act="enter" ${!full || UI.busy || gone.length ? 'disabled' : ''}>${t(UI.busy ? 'portal.busy' : UI.sel === RAID.level ? 'portal.liberate' : !seenL(UI.sel) ? 'portal.enterUnknown' : L.bn ? 'portal.breakthrough' : 'portal.enter')}</button>`;
  if (UI.sel === 1 && roadGate(trail.gate)) btn = '<p class="pn">' + t('field.road.gate') + '</p>';
  if (UI.sel === 1)
    after += `<div class="mistOffer"><b>${t('portal.mist')}</b>${tripNow() || `<p>${t('portal.mistPlan')}</p><button class="pb" data-act="openwild">${t('guild.plan')}</button>`}</div>`;
  return { title, d, body, btn, after };
}
/** A building lot: the building on it (workers, the next level, repair), or the one chosen to build. @returns {Panel | null} */
function plotPanel(/** @type {any} */ i) {
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  const p = S.plots[i];
  if (p) {
    title = t('bld.plot', { name: BLD[p.k].n, lv: p.l });
    d = BLD[p.k].d + '.';
    if (p.l >= topLevel(p.k)) body = `<p class="pn">${t('bld.max')}</p>`;
    else {
      const c = bcost(p.k, p.l);
      body = matsHtml(c).replace(t('mats.need'), t('mats.up', { lv: p.l + 1 }));
      btn = `<button class="pb" data-act="up" ${afford(c) && !UI.busy ? '' : 'disabled'}>${t('bld.upgrade', { lv: p.l + 1 })}</button>`;
    }
    if (JOB[p.k]) {
      body =
        `<p class="pn">${t('bld.workers', { n: (p.w || []).length, max: slots(p) })}</p>` + body;
      btn = `<button class="pb" data-act="openwk">${t('bld.manage')}</button>` + btn;
    }
    if (p.k === 'memorial') {
      const gN = allC().filter(c => c.grief).length,
        fl = (S.fallen || []).slice(-4).reverse();
      body =
        `<p class="pn">${t('bld.grieving', { n: gN })}${fl.length ? '<br>' + t('bld.remembered', { names: fl.map(x => x.n).join(', ') }) : ''}</p>` +
        body;
    }
    if (p.hp > 0 && ROOMS[p.k])
      btn += `<button class="pb" data-act="inside">${t('bld.enter')}</button>`;
    const mh = maxHp(p);
    if (p.hp < mh) {
      const rc = repCost(bcost(p.k, p.l - 1), p.hp, mh);
      body =
        hpBarHtml(p.hp, mh) +
        (p.hp <= 0
          ? `<p class="pn">${t('bld.wrecked')}</p>`
          : `<p class="pn">${t('bld.repairFirst')}</p>`) +
        matsHtml(rc).replace(t('mats.need'), t('mats.repair'));
      btn =
        (JOB[p.k] ? `<button class="pb" data-act="openwk">${t('bld.manage')}</button>` : '') +
        `<button class="pb" data-act="repair" ${afford(rc) && !UI.busy ? '' : 'disabled'}>${t('bld.repair')}</button>`;
    } else body = hpBarHtml(p.hp, mh) + body;
  } else if (UI.bk) {
    const c = bcost(UI.bk, 0),
      lk = bldLocked(UI.bk);
    title = BLD[UI.bk].n;
    d = BLD[UI.bk].d + '.';
    body = (lk ? `<p class="pn">🔒 ${lk}</p>` : '') + matsHtml(c);
    btn = `<button class="pb" data-act="build" ${afford(c) && !UI.busy && !lk ? '' : 'disabled'}>${t('bld.build')}</button>`;
  } else return null;
  return { title, d, body, btn, after };
}
/** A workshop that waits to be built (WAITS): what to build, its price, and the way to a free lot. */
function waitPanel(/** @type {string} */ model) {
  const k = WAITS[model],
    lot = S.plots.findIndex(p => !p);
  return {
    title: t('sbm.' + model),
    d: t('sbm.wait.' + model, { name: BLD[k].n }),
    body: matsHtml(bcost(k, 0)),
    btn:
      lot < 0
        ? `<p class="pn">${t('sbm.wait.nolot')}</p>`
        : `<button class="pb" data-sel="${lot}">${t('sbm.wait.lot')}</button>`,
    after: '',
  };
}
/** The panel of the place chosen on the map (UI.msel), or '' when there is none to show. */
export function panelHtml(side) {
  if (UI.msel === null) return '';
  const panel =
    typeof UI.msel === 'string' && UI.msel in WAITS
      ? waitPanel(UI.msel)
      : UI.msel === 'chamber'
        ? chamberPanel()
        : UI.msel === 'weather'
          ? weatherPanel()
          : typeof UI.msel === 'string' && UI.msel.startsWith('w:')
            ? walkerPanel(UI.msel.slice(2))
            : UI.msel === 'guard'
              ? guardPanel()
              : UI.msel === 'wild'
                ? wildPanel()
                : UI.msel === 'lodge'
                  ? lodgePanel()
                  : UI.msel === 'synth'
                    ? synthPanel()
                    : UI.msel === 'portal'
                      ? portalPanel()
                      : plotPanel(UI.msel);
  if (!panel) return '';
  const { title, d, body, btn, after } = panel;
  return `<div class="ip ${side}" role="region" aria-label="${t('panel.details')}"><button class="x" data-act="close" aria-label="${t('panel.close')}">✕</button><h3>${title}</h3><p class="pd">${d}</p>${body}${btn}${after}</div>`;
}
export function matchupHtml(mn) {
  const F = famOf(mn),
    w = F.weak,
    r = F.resist,
    mg = S.champs.filter(c => c.el);
  return `<p class="pn">${t('portal.matchup', { fam: F.n, weak: ELS[w].e + ' ' + ELS[w].n, resist: ELS[r].e + ' ' + ELS[r].n })}${mg.length ? ' ' + t('portal.mages', { list: mg.map(c => ELS[c.el].e + (elMul(c.el, mn) > 1 ? '✓' : elMul(c.el, mn) < 1 ? '✗' : '')).join(' ') }) : ''}</p><p class="pn">${t('portal.meet', { list: F.roster.map(([k]) => MONSTER[k].e + ' ' + MONSTER[k].n.toLowerCase()).join(', ') })}</p>`;
}

// What the Portal's buttons do (js/buttons.js): which level, and going in.
MAP_BUTTONS.on('lvm', () => {
  UI.sel = Math.max(1, UI.sel - 1);
});
MAP_BUTTONS.on('lvp', () => {
  UI.sel = Math.min(partyCap(), UI.sel + 1);
});
MAP_BUTTONS.on('enter', () => {
  if (UI.sel !== 1 || !roadGate(trail.gate)) fight(UI.sel);
  return false;
});
