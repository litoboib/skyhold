// The Map screen: the town from above with its stores and build bar, and what a tap on any of its
// buttons does. A place's panel is js/mappanel.js, the Guild's trip offer js/mapmist.js, the
// buildings' pictures js/mapart.js.
import { t } from './text.js';
import { board } from './contracts.js';
import { BLD, BLD_CAT } from './buildings.js';
import { TOWER_COST, canBuildTower } from './mist.js';
import { TRIP } from './dungeons.js';
import { RESI, RESN } from './life.js';
import { S, afford, have, save } from './core.js';
import { UI, tapRepeats } from './dom.js';
import { wxNow } from './weather.js';
import { freeChampions } from './units.js';
import { newTown } from './unitsview.js';
import { openHomes } from './homesview.js';
import { bcost, bldLocked, lodgeBase, lodgeMax, maxHp, repCost, topLevel } from './town.js';
import { hpMini } from './townview.js';
import { spend, stock, townPay } from './money.js';
import { openTrip } from './tripview.js';
import { left } from './defenses.js';
import { fight, partyCap } from './combat.js';
import { WALK, walkersHtml, wanderTalk } from './wanderview.js';
import { askFound } from './ask.js';
import { enterRoom } from './interior.js';
import { openingCheck } from './openingview.js';
import { potionsAll } from './potions.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { placeSpots } from './stonebridgespots.js';
import { sqLandmark } from './square3d.js';
import { mapPct, sbMapBind, sbMapHtml, landmarkGuide } from './sbmap.js';
import { t3Want } from './town3d.js';
import { art, panelHtml } from './mappanel.js';
import { posting } from './mapmist.js';
import { packing } from './guildgo.js';

// (As before the panel and the Guild's offer had files of their own.)
export { chamberParts, matchupHtml, matsHtml, panelHtml } from './mappanel.js';
export { mistOffer } from './mapmist.js';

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
export function act(a) {
  if (typeof a === 'string' && a.startsWith('pack-')) {
    const key = a.slice(5);
    if (key === 'frame') packing.frame = !packing.frame;
    if (key.startsWith('far-')) packing.far = key.slice(4);
    if (key === 'light') packing.lantern = !packing.lantern;
    if (key === 'postings') posting.open = !posting.open;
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
      posting.open = false;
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
    if (a === 'contracts') posting.open = true;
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
  const pays = a === 'build' || a === 'up' || a === 'repair';
  // (By the tap's own time too: a slow phone may still be busy with the first when it hears of the
  // next. The way in may be what is new there, beside the next level.)
  if (pays || a === 'inside')
    if (paidFor === UI.msel && (performance.now() - paid < SOON || tapRepeats())) return;
  if (pays) {
    paid = performance.now();
    paidFor = UI.msel;
  }
  act(a);
}
export function bindMap(el) {
  sbMapBind(el);
  landmarkGuide(el, point => {
    if (UI.busy || !S.started || !freeChampions().length || !t3Want()) return;
    act('walk');
    sqLandmark(point);
  });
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
