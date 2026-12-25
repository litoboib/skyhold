// The Map screen: building art, detail panels, build bar, map actions.
import { t } from './text.js';
import { previewLoad } from './pack.js';
import { board } from './contracts.js';
import { ELS, PARTY_MAX, SUMMON } from './champions.js';
import { MONSTER } from './monsters.js';
import { BLD, BLD_CAT, JOB, MEALS, ROOMS } from './buildings.js';
import { expeditionPlan, shortage, TOWER_COST, canBuildTower } from './mist.js';
import { RAID, TRIP } from './dungeons.js';
import { COST } from './economy.js';
import { RESI, RESN, WX, WXL } from './life.js';
import { S, afford, allC, have, save } from './core.js';
import { UI, tapRepeats } from './dom.js';
import { wxNow } from './weather.js';
import { floorOf, freeChampions, legendFree, shortHanded, starOdds } from './units.js';
import { newTown } from './unitsview.js';
import { INN, sleeps } from './lodge.js';
import { lodgeArt } from './lodgeview.js';
import { quarterOpen } from './homes.js';
import { openHomes } from './homesview.js';
import { bcost, bldLocked, lodgeBase, lodgeMax, maxHp, repCost, slots, topLevel } from './town.js';
import { hpBarHtml, hpMini } from './townview.js';
import { isOut } from './wildgate.js';
import { portal, spend, stock, townMoney, townPay } from './money.js';
import { portalPrice, portalWaits } from './portal.js';
import { trip, tripWhy } from './trip.js';
import { mistStatus } from './mist.js';
import { openTrip } from './tripview.js';
import { farHtml } from './findsview.js';
import { tripOdds } from './tripodds.js';
import { DAY, LIMIT, dmul, gSlots, left } from './defenses.js';
import { worldNow } from './clock.js';
import { jailTab } from './jailview.js';
import { elMul, famOf, fight, mon, partyCap, relicAmt, relicOf, seenL } from './combat.js';
import { atSpot } from './wander.js';
import { WALK, walkersHtml, wanderPanel, wanderTalk } from './wanderview.js';
import { askFound } from './ask.js';
import { enterRoom } from './interior.js';
import { openingCheck } from './openingview.js';
import { potionsAll } from './potions.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { placeSpots } from './stonebridgespots.js';
import { mapPct, sbMapBind, sbMapHtml } from './sbmap.js';
import { t3Want } from './town3d.js';

const PATCH =
  '<ellipse cx="50" cy="66" rx="46" ry="21" fill="#a8825a"/><ellipse cx="50" cy="64" rx="42" ry="18" fill="#c9a578"/>';
const ART = {
  forge:
    '<rect x="27" y="36" width="46" height="28" fill="#a3a3a8"/><rect x="27" y="56" width="46" height="8" fill="#7d7d85"/><polygon points="22,38 50,14 78,38" fill="#b3452f"/><rect x="63" y="12" width="8" height="20" fill="#6e6e76"/><circle cx="68" cy="8" r="4" fill="#d9d9de" opacity=".8"/><circle cx="74" cy="3" r="3" fill="#d9d9de" opacity=".6"/><rect x="42" y="46" width="16" height="18" rx="2" fill="#ffb84d"/><rect x="45" y="53" width="10" height="4" fill="#5b3a20"/>',
  barracks:
    '<rect x="20" y="38" width="60" height="26" fill="#a6784a"/><polygon points="14,40 50,20 86,40" fill="#4f7f9a"/><rect x="49" y="4" width="2.4" height="18" fill="#5b4430"/><polygon points="51.4,4 66,8.5 51.4,13" fill="#c0392b"/><rect x="42" y="46" width="16" height="18" rx="8" fill="#4a3322"/><rect x="26" y="46" width="9" height="9" fill="#e8d9b8"/><rect x="65" y="46" width="9" height="9" fill="#e8d9b8"/>',
  workshop:
    '<rect x="24" y="40" width="52" height="24" fill="#e3cf9f"/><rect x="24" y="40" width="52" height="5" fill="#8a6648"/><polygon points="17,42 50,19 83,42" fill="#c9962f"/><circle cx="50" cy="53" r="7" fill="none" stroke="#6a6784" stroke-width="3" stroke-dasharray="3 2.2"/><circle cx="50" cy="53" r="2.5" fill="#6a6784"/><rect x="29" y="50" width="9" height="14" fill="#7a5a3a"/><rect x="63" y="52" width="8" height="8" fill="#8fb8d9"/>',
  chamber:
    '<rect x="30" y="42" width="40" height="22" fill="#cfc9e0"/><path d="M26 44a24 24 0 0 1 48 0z" fill="#5a4bb5"/><circle cx="50" cy="15" r="9" fill="#d6ccff" opacity=".35"/><circle cx="50" cy="15" r="5.5" fill="#d6ccff"/><rect x="45" y="50" width="10" height="14" rx="5" fill="#2a2146"/><rect x="34" y="48" width="6" height="8" fill="#9d90f0"/><rect x="60" y="48" width="6" height="8" fill="#9d90f0"/>',
  synth:
    '<rect x="30" y="56" width="40" height="8" rx="2" fill="#6f6c80"/><rect x="30" y="26" width="7" height="32" fill="#8d8aa3"/><rect x="63" y="26" width="7" height="32" fill="#8d8aa3"/><rect x="27" y="22" width="46" height="6" rx="2" fill="#5a4bb5"/><circle cx="50" cy="44" r="15" fill="none" stroke="#6fe0c8" stroke-width="1.5" stroke-dasharray="3 3"/><polygon points="50,31 59,44 50,57 41,44" fill="#4fc9b0"/><polygon points="50,35 55,44 50,53 45,44" fill="#d9fff6" opacity=".85"/>',
  farm: '<rect x="14" y="48" width="44" height="16" fill="#7a5a3a"/><path d="M16 51h40M16 56h40M16 61h40" stroke="#9cc65f" stroke-width="2.5"/><rect x="60" y="36" width="24" height="28" fill="#b3452f"/><polygon points="57,38 72,24 87,38" fill="#7a2f22"/><rect x="68" y="50" width="8" height="14" fill="#5b2a1f"/><path d="M68 50l8 14M76 50l-8 14" stroke="#e8d9b8" stroke-width="1.2"/>',
  garden:
    '<rect x="12" y="48" width="50" height="16" rx="2" fill="#7a5a3a"/><path d="M16 56h42" stroke="#5b4028" stroke-width="2"/><g fill="#5f9a4a"><circle cx="19" cy="49" r="5"/><circle cx="31" cy="47" r="6"/><circle cx="43" cy="49" r="5"/><circle cx="55" cy="47" r="6"/></g><g fill="#c79be0"><circle cx="30" cy="43" r="2"/><circle cx="34" cy="46" r="2"/><circle cx="54" cy="43" r="2"/><circle cx="58" cy="46" r="2"/></g><rect x="66" y="40" width="20" height="24" fill="#e3cf9f"/><polygon points="62,42 76,26 90,42" fill="#6f8f4a"/><rect x="72" y="50" width="8" height="14" fill="#4a3322"/>',
  quarry:
    '<polygon points="12,64 18,38 34,28 50,34 58,64" fill="#8d8a84"/><polygon points="18,38 34,28 50,34 40,42 26,46" fill="#b3b0a8"/><path d="M26 46l4 18M40 42l4 22" stroke="#6e6b66" stroke-width="2"/><circle cx="33" cy="54" r="2.6" fill="#c97f3d"/><circle cx="23" cy="56" r="2" fill="#c97f3d"/><circle cx="49" cy="52" r="2.2" fill="#c97f3d"/><rect x="64" y="52" width="22" height="9" rx="1" fill="#7a5a3a"/><circle cx="69" cy="63" r="3" fill="#3f3f46"/><circle cx="81" cy="63" r="3" fill="#3f3f46"/><path d="M66 52l5-6 5 3 5-5 4 8z" fill="#a3a3a8"/><path d="M62 24q12-9 24 0" fill="none" stroke="#55555c" stroke-width="3.5"/><path d="M74 20v26" stroke="#7a5a3a" stroke-width="3"/>',
  smithy:
    '<rect x="24" y="38" width="52" height="26" fill="#6e6e76"/><polygon points="20,40 50,22 80,40" fill="#3f3f46"/><rect x="30" y="46" width="14" height="12" rx="2" fill="#ff8a3d"/><rect x="33" y="49" width="8" height="6" fill="#ffd166"/><rect x="54" y="52" width="16" height="5" fill="#2e2e33"/><rect x="58" y="57" width="8" height="7" fill="#2e2e33"/><rect x="66" y="14" width="7" height="20" fill="#55555c"/><circle cx="70" cy="9" r="4" fill="#cfcfd6" opacity=".7"/>',
  apoth:
    '<rect x="32" y="30" width="36" height="34" fill="#cbb7e3"/><polygon points="28,32 50,10 72,32" fill="#4f7f5a"/><rect x="44" y="48" width="12" height="16" rx="6" fill="#4a3322"/><circle cx="40" cy="40" r="4" fill="#ffd98a"/><circle cx="60" cy="40" r="4" fill="#ffd98a"/><path d="M71 44h8v-6" stroke="#5b4430" stroke-width="1.5" fill="none"/><circle cx="79" cy="45" r="4.5" fill="#5fd17a"/><rect x="77.5" y="37" width="3" height="4" fill="#5fd17a"/>',
  tower:
    '<rect x="38" y="24" width="24" height="40" fill="#6d6a8f"/><rect x="38" y="56" width="24" height="8" fill="#55527a"/><polygon points="34,26 50,2 66,26" fill="#3d3a8a"/><circle cx="50" cy="8" r="3" fill="#bfe3ff"/><rect x="45" y="32" width="10" height="10" rx="5" fill="#9fd8ff"/><rect x="45" y="50" width="10" height="14" rx="5" fill="#2e2b45"/><circle cx="30" cy="20" r="1.6" fill="#e6d5ff"/><circle cx="72" cy="14" r="1.4" fill="#e6d5ff"/><circle cx="68" cy="34" r="1.2" fill="#bfe3ff"/>',
  watch:
    '<rect x="38" y="30" width="3" height="34" fill="#7a5a3a"/><rect x="59" y="30" width="3" height="34" fill="#7a5a3a"/><path d="M39 64L61 34M61 64L39 34" stroke="#8a6648" stroke-width="2"/><rect x="33" y="20" width="34" height="11" fill="#a6784a"/><polygon points="30,21 50,6 70,21" fill="#7a4b2c"/><rect x="45" y="22" width="10" height="6" fill="#2a2146"/>',
  guard:
    '<rect x="34" y="26" width="32" height="38" fill="#9a958a"/><rect x="31" y="20" width="38" height="8" fill="#8a857a"/><rect x="31" y="15" width="7" height="6" fill="#8a857a"/><rect x="46.5" y="15" width="7" height="6" fill="#8a857a"/><rect x="62" y="15" width="7" height="6" fill="#8a857a"/><rect x="44" y="48" width="12" height="16" rx="6" fill="#4a3322"/><path d="M44 32h12v7c0 4-6 7-6 7s-6-3-6-7z" fill="#4f7f9a"/><rect x="49.2" y="2" width="1.6" height="14" fill="#5b4430"/><polygon points="50.8,2 62,5.5 50.8,9" fill="#c0392b"/>',
  memorial:
    '<rect x="44" y="16" width="12" height="44" fill="#b8b3c7"/><polygon points="44,16 50,6 56,16" fill="#cfc9e0"/><rect x="36" y="58" width="28" height="6" fill="#8d8aa3"/><path d="M47 30h6M50 27v8" stroke="#6a6784" stroke-width="1.5"/><rect x="30" y="56" width="4" height="7" fill="#f3efff"/><circle cx="32" cy="54" r="1.8" fill="#ffd166"/><rect x="66" y="56" width="4" height="7" fill="#f3efff"/><circle cx="68" cy="54" r="1.8" fill="#ffd166"/>',
  portal:
    '<rect x="24" y="64" width="52" height="5" rx="2" fill="#6f6c80"/><ellipse cx="50" cy="40" rx="22" ry="28" fill="#2a2146" stroke="#8d8aa3" stroke-width="7"/><ellipse cx="50" cy="40" rx="15" ry="21" fill="#9d90f0" opacity=".85"/><ellipse cx="50" cy="40" rx="8" ry="13" fill="#e6e0ff" opacity=".7"/>',
};
const art = k =>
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
      (legendFree('emberlyn') ? ' ' + t('bld.chamber.legend') : ''),
    body,
    btn,
  };
}
export function panelHtml(side) {
  if (UI.msel === null) return '';
  const has = !!S.started,
    full = S.champs.length > 0, // any party can enter; PARTY_MAX is the most
    bn = (S.bench || []).length;
  let title = '',
    d = '',
    body = '',
    btn = '',
    after = '';
  if (UI.msel === 'chamber') {
    title = t('bld.chamber');
    ({ d, body, btn } = chamberParts());
    if (quarterOpen())
      body = `<button class="pb" data-act="openhm">${t('homes.button')}</button>` + body;
  } else if (UI.msel === 'weather') {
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
  } else if (typeof UI.msel === 'string' && UI.msel.startsWith('w:')) {
    const w = wanderPanel(UI.msel.slice(2));
    if (!w) return '';
    ({ t: title, d, body } = w);
  } else if (UI.msel === 'guard') {
    have(S.def);
    const D = S.def;
    title = t('bld.guard');
    d = t('bld.guard.about');
    body = `<p class="pn">${t('bld.guard.state', { n: D.guards.length, max: gSlots(), patrol: D.guards.filter(g => g.pat).length, wall: D.wall, cut: Math.round((1 - dmul()) * 100) })}</p>`;
    btn = `<button class="pb" data-act="opendef">${t('bld.guard.open')}</button><button class="pb" data-act="openjail">${jailTab()}</button><button class="pb" data-act="inside">${t('bld.enter')}</button>`;
  } else if (UI.msel === 'wild') {
    title = t('map.wild');
    d = t('guild.about');
    body = tripNow();
    btn = `<button class="pb" data-act="openwild">${t(body ? 'guild.open' : 'guild.plan')}</button>`;
  } else if (UI.msel === 'lodge') {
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
  } else if (UI.msel === 'synth') {
    title = t('bld.synth');
    d = t('bld.synth.about');
    body = `<p class="pn">${t('bld.synth.reserve', { n: bn })}</p>`;
    btn = `<button class="pb" data-act="opensy" ${!has || UI.busy ? 'disabled' : ''}>${t('bld.synth.open')}</button>`;
  } else if (UI.msel === 'portal') {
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
          ? t('portal.raid', { level: UI.sel, n: RAID.camps.length })
          : !seenL(UI.sel)
            ? t('portal.unknown', { level: UI.sel })
            : t('portal.level', {
                level: UI.sel,
                n: Math.round(L.count * RAID.share),
                foes: L.name.toLowerCase(),
              }) + (L.bn ? ' ' + t('portal.bottleneck') : '');
    d += short;
    if (full)
      body = `${seenL(UI.sel) ? matchupHtml(L.name) : ''}<div class="lvr"><button data-act="lvm" aria-label="${t('portal.prev')}">−</button><span>${t('portal.levelN', { level: UI.sel })}</span><button data-act="lvp" aria-label="${t('portal.next')}">+</button></div>`;
    // (What the page is for, choosing a level and going in, must be in sight on a phone: the
    // button comes right after the level, and the rest below it.)
    if (full)
      after = `<p class="pn">${(S.firstDone || []).includes(UI.sel) ? t('portal.claimed') : t('portal.reward', { relic: seenL(UI.sel) ? relicOf(UI.sel)[1] + ' ' + relicOf(UI.sel)[2] + ' ×' + relicAmt(UI.sel) : t('portal.unknownRelic') })}</p>${cap < S.unlocked && low ? `<p class="pn">${t('portal.cap', { level: cap, name: low.name, done: floorOf(low) ? t('portal.cleared', { level: floorOf(low) }) : t('portal.none') })}</p>` : ''}<p class="pn">${t('portal.growth')}</p><p class="pn">${t('portal.breaks', { left: `<b class="cdv">${left()}</b>` })}</p>`;
    // Someone out in the Mist cannot fight here too: say who, and where to change the party.
    const gone = S.champs.filter(c => isOut(c.name));
    if (gone.length)
      body = `<p class="pn">${t('trip.partyAway', { names: gone.map(c => c.name).join(', ') })}</p>${body}`;
    btn = `<button class="pb" data-act="enter" ${!full || UI.busy || gone.length ? 'disabled' : ''}>${t(UI.busy ? 'portal.busy' : UI.sel === RAID.level ? 'portal.liberate' : !seenL(UI.sel) ? 'portal.enterUnknown' : L.bn ? 'portal.breakthrough' : 'portal.enter')}</button>`;
    if (UI.sel === 1)
      after += `<div class="mistOffer"><b>${t('portal.mist')}</b>${tripNow() || `<p>${t('portal.mistPlan')}</p><button class="pb" data-act="openwild">${t('guild.plan')}</button>`}</div>`;
  } else {
    const p = S.plots[UI.msel];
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
    } else return '';
  }
  return `<div class="ip ${side}" role="region" aria-label="${t('panel.details')}"><button class="x" data-act="close" aria-label="${t('panel.close')}">✕</button><h3>${title}</h3><p class="pd">${d}</p>${body}${btn}${after}</div>`;
}
export function barHtml() {
  if (typeof UI.msel === 'number' && !S.plots[UI.msel])
    return `<div class="bb"><button class="bx" data-act="leave" aria-label="${t('bar.leave')}">✕</button><div class="bs">${Object.keys(
      BLD,
    )
      // Grouped by category, in BLD_CAT's order.
      .sort(
        (a, b) =>
          Object.keys(BLD_CAT).indexOf(BLD[a].cat) - Object.keys(BLD_CAT).indexOf(BLD[b].cat),
      )
      .map(
        k =>
          `<button class="bc ${UI.bk === k ? 'on' : ''} ${afford(bcost(k, 0)) && !bldLocked(k) ? '' : 'dim'}" data-bk="${k}" aria-label="${BLD[k].n}">${art(k)}<span>${BLD[k].n}</span></button>`,
      )
      .join('')}</div></div>`;
  return `<div class="bb slim"><button class="wx" data-sel="weather" aria-label="${t('wx.forecast')}">${wxNow().w.e} ${wxNow().w.n}</button>${S.started && S.clearedAt ? '⏳ ' + t('bar.break', { left: `<b class="cdv">${left()}</b>` }) : t('bar.tapPlot')}${S.started && freeChampions().length && !UI.busy && t3Want() ? `<button class="wx walk" data-act="walk">${t('bar.walk')}</button>` : ''}</div>`;
}
export const hudHtml = () =>
  `<div class="hud">${['wood', 'stone', 'crystals', 'food', 'herbs', 'ore', 'potion'].map(r => `<span class="hc" title="${RESN[r]}">${RESI[r]}<b>${Math.floor(r === 'potion' ? potionsAll() : stock(r))}</b></span>`).join('')}</div>`;
export function mapHtml() {
  // A place's panel opens on the side of the screen away from it.
  const spots = placeSpots(S.plots),
    sel = UI.msel,
    spot = sel !== null && sel !== undefined ? spots[sel] : null,
    walker = typeof sel === 'string' && sel.startsWith('w:') ? WALK[sel.slice(2)] : null,
    x = spot ? mapPct(spot.at[0], spot.at[1])[0] : walker ? walker.x : sel === 'weather' ? 0 : null;
  const side = x === null ? '' : x < 50 ? 'r' : 'l';
  const wq = wxNow(),
    ov = `<div class="wxo ${wq.phase}"></div><div class="wxp ${wq.k}"></div>`;
  have(S.def);
  const lodge = S.lodge,
    town = sbMapHtml(
      {
        wrecked: k => k === 'lodge' && !!lodge && lodge.hp <= 0,
        bar: k => {
          if (k === 'lodge') return lodge ? hpMini(lodge.hp, lodgeMax(lodge)) : '';
          const p = typeof k === 'number' ? S.plots[k] : null;
          return p ? hpMini(p.hp, maxHp(p)) : '';
        },
      },
      Math.min(3, S.def.guards.filter(g => g.pat).length),
      walkersHtml(),
    );
  return town + ov + hudHtml() + panelHtml(side) + barHtml();
}
// The trip under way, with the way to its page, or ''.
function tripNow() {
  const out = trip();
  if (!out) return '';
  const m = mistStatus(out);
  return `<p>${t('trip.day', { day: m.day, days: TRIP.days })} · ${t('trip.left', { left: m.left })}</p><button class="pb" data-act="trip">${t('trip.title')}</button>`;
}
// At the Explorers' Guild (js/guildview.js): the trip under way, or what to pack for the next one.
export function mistOffer() {
  const out = tripNow();
  const tower = S.watchtower
    ? `<p>${t('map.mist.towerOn')}</p>`
    : `<button class="pb" data-act="watchtower" ${UI.busy || !canBuildTower(S) ? 'disabled' : ''}>${t('map.mist.tower', { crystals: TOWER_COST.crystals, wood: TOWER_COST.wood })}</button><p>${t('map.mist.towerTip')}</p>`;
  const box = (/** @type {string} */ inside) =>
    `<div class="mistOffer"><b>${t('map.mist.title', { n: townMoney() })}</b>${inside}${tower}</div>`;
  if (out) return box(out);
  const plan = expeditionPlan(S.champs.length, packing);
  const load = previewLoad(S, plan);
  const burden = load.weight > load.capacity ? 'over' : load.heavy ? 'heavy' : 'light';
  const pct = Math.min(100, (100 * load.weight) / Math.max(1, load.capacity));
  const pick = (key, label, active) =>
    `<button type="button" data-act="pack-${key}" aria-pressed="${active}">${label}</button>`;
  const frost = plan.region === 'frost';
  // The dungeon does not wait for them. (A trip takes less than its 7 days of the town's time, as
  // the party's own runs faster asleep: how much less nobody knows yet, so this says "may".)
  const breakFirst = LIMIT - (worldNow() - S.clearedAt) < TRIP.days * DAY;
  // The first meal they would miss, and whether they last until they are pulled home.
  const hungry = 24 * (TRIP.days - plan.fed) - TRIP.mealAt,
    lasts = Math.ceil(100 / TRIP.hunger),
    low =
      plan.fed < TRIP.days
        ? `<p class="tired">${t(hungry < lasts ? 'map.mist.foodThin' : 'map.mist.foodLow', { day: plan.fed + 1, hours: lasts })}</p>`
        : '';
  return box(`<div class="mistChoices">
        <p><b>${t('far.label')}</b> · ${t('far.tip')}</p>${farHtml(plan.far)}
        <p>${t('map.mist.rules', { days: TRIP.days, hours: TRIP.days, rest: TRIP.rest })}</p>
        ${breakFirst ? `<p class="tired">${t('map.mist.break', { left: `<b class="cdv">${left()}</b>` })}</p>` : ''}
        <div class="fedRow"><button type="button" data-act="pack-fed-" aria-label="${t('map.mist.less')}" ${plan.fed <= 1 ? 'disabled' : ''}>−</button><b>${t('map.mist.fed')} · ${plan.fed}</b><button type="button" data-act="pack-fed+" aria-label="${t('map.mist.more')}" ${plan.fed >= TRIP.days ? 'disabled' : ''}>+</button></div>
        <p>${t('map.mist.food', { n: plan.food, have: Math.floor(S.res.food) })}</p>${low}
        <div><span>${t('map.mist.kits')}</span>${[0, 1, 2, 3].map(i => pick('kits' + i, i, plan.kits === i)).join('')}</div>
        <div>${pick('light', (plan.lantern ? '✓ ' : '') + t('map.mist.lantern', { cost: COST.lantern }), plan.lantern)}</div>
        <p>${t('map.mist.night')}</p>
        <label class="packFrame"><input type="checkbox" data-act="pack-frame" ${packing.frame ? 'checked' : ''}><span>${t('packtown.frame')}</span></label>
        <p>${t('map.mist.wood', { n: plan.timber, have: Math.floor(S.res.wood) })}</p>
        <div><span>${t('map.mist.jobs')}</span>${pick('woods', t('map.mist.woods'), !frost)}${pick('frost', t('map.mist.frost'), frost)}</div>
        <p>${t(frost ? 'map.mist.frostTip' : 'map.mist.woodsTip')}</p>
        ${contractChoices()}
        <section class="packForecast ${burden}" aria-live="polite">
          <strong>${t('packtown.load', { weight: load.weight, capacity: load.capacity })}</strong>
          <div aria-hidden="true"><i style="width:${pct}%"></i></div>
          <small>${t('packtown.burden.' + burden)}</small>
        </section>
        <details class="packTips"><summary>${t('packtown.tips')}</summary>
          <p>${t('packtown.weight')}</p><p>${t('packtown.craft')}</p>
          <ul>${['kit', 'lantern', 'repair'].map(k => `<li>${t('packtown.tip.' + k, { n: COST.torch })}</li>`).join('')}</ul>
        </details></div>`);
}
/** The way out, always in sight at the foot of the guild's page: how dangerous it looks for these
 * champions this far out, and the button (or what is missing). '' while a party is out. */
export function mistGo() {
  if (trip()) return '';
  const plan = expeditionPlan(S.champs.length, packing),
    full = S.champs.length > 0,
    missing = tripWhy() || shortage(S, plan),
    odds = full ? tripOdds(S.champs, plan.far) : null;
  return `<div class="guildgo">${odds ? `<p class="odds ${odds.k}"><b>${t('odds.' + odds.k)}</b> ${t('odds.' + odds.k + '.why', { far: t('far.' + plan.far).toLowerCase() })}</p>` : ''}<button class="pb" data-act="mist" ${!full || UI.busy || missing ? 'disabled' : ''}>${missing || t('map.mist.enter', { n: TRIP.days })}</button></div>`;
}
const packing = {
  region: 'woods',
  far: 'far',
  fed: TRIP.days,
  kits: 0,
  lantern: false,
  frame: false,
  contract: '',
};
let postingOpen = false;
function contractChoices() {
  const offers = board(S, packing.region);
  const chosen = offers.find(o => o.kind === packing.contract);
  if (!chosen) packing.contract = '';
  return `<section class="mistBoard">
    <button type="button" data-act="pack-postings" aria-expanded="${postingOpen}">${postingOpen ? '▾' : '▸'} ${t('board.label')} · ${chosen ? chosen.title : t('board.optional')}</button>
    ${
      postingOpen
        ? `<p>${t('board.hint')}</p>
       ${offers
         .map(
           o => `<button type="button" class="mistPosting" data-act="pack-contract-${o.kind}" aria-pressed="${packing.contract === o.kind}">
          <strong>${packing.contract === o.kind ? '✓ ' : ''}${o.title}</strong><em>+${o.reward} ◆</em>
          <small>${o.brief}</small></button>`,
         )
         .join('')}
       <p>${t('board.progress', { jobs: S.contractsDone || 0, scouts: S.scoutsSaved || 0, relics: S.mistRelics || 0 })}</p>`
        : ''
    }
    </section>`;
}

export function act(a) {
  if (typeof a === 'string' && a.startsWith('pack-')) {
    const key = a.slice(5);
    if (key === 'frame') packing.frame = !packing.frame;
    if (key.startsWith('far-')) packing.far = key.slice(4);
    if (key === 'light') packing.lantern = !packing.lantern;
    if (key === 'postings') postingOpen = !postingOpen;
    if (key.startsWith('contract-')) {
      const kind = key.slice('contract-'.length);
      if (board(S, packing.region).some(o => o.kind === kind))
        packing.contract = packing.contract === kind ? '' : kind;
    }
    if (key === 'woods' || key === 'frost') {
      if (packing.region !== key) packing.contract = '';
      packing.region = key;
    }
    if (key === 'fed-') packing.fed = Math.max(1, packing.fed - 1);
    if (key === 'fed+') packing.fed = Math.min(TRIP.days, packing.fed + 1);
    if (/^kits[0-3]$/.test(key)) packing.kits = Number(key.slice(-1));
    return draw();
  }
  if (a === 'trip') return openTrip();
  if (a === 'close') {
    UI.msel = null;
    UI.bk = null;
  } else if (a === 'found') {
    // (A battle may begin while the question is open: a town in a fight is not left.)
    askFound(() => {
      if (!UI.busy) newTown();
    });
    return;
  } else if (a === 'summon5') {
    openingCheck();
    return;
  } else if (a === 'leave') {
    // Nothing is built here after all.
    UI.msel = null;
    UI.bk = null;
  } else if (a === 'lvm') UI.sel = Math.max(1, UI.sel - 1);
  else if (a === 'lvp') UI.sel = Math.min(partyCap(), UI.sel + 1);
  else if (a === 'watchtower') {
    if (UI.busy || !canBuildTower(S)) return;
    S.res.wood -= TOWER_COST.wood;
    townPay(TOWER_COST.crystals);
    S.watchtower = true;
    save();
  } else if (a === 'mist') {
    fight(1, { ...packing });
    if (UI.busy) {
      packing.contract = '';
      postingOpen = false;
      UI.tab = 'town'; // (where the player comes back to)
    }
    return;
  } else if (a === 'enter') {
    fight(UI.sel);
    return;
  } else if (a === 'repair') {
    if (UI.busy) return;
    if (UI.msel === 'lodge') {
      have(S.lodge);
      const L = S.lodge,
        m = lodgeMax(L),
        rc = repCost(lodgeBase(L), L.hp, m);
      if (!spend(rc)) return;
      L.hp = m;
    } else {
      const p = S.plots[/** @type {number} */ (UI.msel)];
      if (!p) return;
      const m = maxHp(p),
        rc = repCost(bcost(p.k, p.l - 1), p.hp, m);
      if (!spend(rc)) return;
      p.hp = m;
    }
    save();
  } else if (a === 'openwk') {
    UI.tab = 'work';
    UI.wk = UI.msel;
    UI.msel = null;
    UI.wsel = null;
    UI.esel = UI.erune = null;
    UI.emsg = '';
    UI.wmsg = '';
  } else if (a === 'walk') {
    UI.msel = null;
    UI.bk = null;
    UI.twBack = false;
    SET.town = 'walk';
    saveSet();
  } else if (a === 'inside') {
    const k = UI.msel;
    UI.msel = null;
    UI.bk = null;
    draw();
    enterRoom(k);
    return;
  } else if (a === 'opendef' || a === 'openjail') {
    UI.tab = 'def';
    UI.jail = a === 'openjail';
    UI.msel = null;
    UI.dsel = null;
    UI.dmsg = '';
  } else if (a === 'openwild' || a === 'contracts') {
    if (a === 'contracts') postingOpen = true;
    UI.tab = 'wild';
    UI.msel = null;
  } else if (a === 'openlg') {
    UI.tab = 'lodge';
    UI.msel = null;
    UI.lsel = null;
    UI.lmsg = '';
  } else if (a === 'openhm') {
    openHomes();
  } else if (a === 'opensy') {
    UI.tab = 'synth';
    UI.msel = null;
    UI.sym = '';
  } else if (a === 'build' || a === 'up') {
    const p = S.plots[/** @type {number} */ (UI.msel)],
      k = a === 'up' ? p && p.k : UI.bk;
    // (a building has a top level, as the plot screen says; the save check allows 10 at most)
    if (!k || UI.busy || (p && (p.hp < maxHp(p) || p.l >= topLevel(k))) || (!p && bldLocked(k)))
      return;
    const c = bcost(k, p ? p.l : 0);
    if (!spend(c)) return;
    if (p) {
      p.l++;
      p.hp = (p.hp ?? 0) + 40;
    } else {
      S.plots[/** @type {number} */ (UI.msel)] = { k, l: 1, hp: 100 };
      UI.bk = null;
    }
    save();
  }
  draw();
}
// A tap this soon (ms) after paying for the same building was the second of a double tap: under it
// is by then a new button, with the next level and its price.
const SOON = 500;
let paid = -SOON,
  paidFor = /** @type {number | string | null} */ (null);
function tap(/** @type {string | undefined} */ a) {
  if (a === 'build' || a === 'up' || a === 'repair') {
    // (By the tap's own time too: a slow phone may still be busy with the first when it hears of the next.)
    if (paidFor === UI.msel && (performance.now() - paid < SOON || tapRepeats())) return;
    paid = performance.now();
    paidFor = UI.msel;
  }
  act(a);
}
export function bindMap(el) {
  sbMapBind(el);
  el.querySelectorAll('[data-sel]').forEach(
    b =>
      (b.onclick = () => {
        const v = b.dataset.sel,
          n = isNaN(+v) ? v : +v;
        UI.msel = UI.msel === n ? null : n;
        UI.bk = null;
        draw();
      }),
  );
  el.querySelectorAll('[data-bk]').forEach(
    b =>
      (b.onclick = () => {
        UI.bk = UI.bk === b.dataset.bk ? null : b.dataset.bk;
        draw();
      }),
  );
  el.querySelectorAll('[data-act]').forEach(b => (b.onclick = () => tap(b.dataset.act)));
  // Talking to a champion strolling on the map (js/wanderview.js).
  el.querySelectorAll('[data-mt]').forEach(
    b =>
      (b.onclick = () => {
        wanderTalk(b.dataset.mt);
        draw();
      }),
  );
}

export function matchupHtml(mn) {
  const F = famOf(mn),
    w = F.weak,
    r = F.resist,
    mg = S.champs.filter(c => c.el);
  return `<p class="pn">${t('portal.matchup', { fam: F.n, weak: ELS[w].e + ' ' + ELS[w].n, resist: ELS[r].e + ' ' + ELS[r].n })}${mg.length ? ' ' + t('portal.mages', { list: mg.map(c => ELS[c.el].e + (elMul(c.el, mn) > 1 ? '✓' : elMul(c.el, mn) < 1 ? '✗' : '')).join(' ') }) : ''}</p><p class="pn">${t('portal.meet', { list: F.roster.map(([k]) => MONSTER[k].e + ' ' + MONSTER[k].n.toLowerCase()).join(', ') })}</p>`;
}
