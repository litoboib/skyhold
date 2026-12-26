// The Map screen: the town from above with its stores and build bar, and what a tap on any of its
// buttons does. A place's panel is js/mappanel.js, the Guild's trip offer js/mapmist.js, the
// buildings' pictures js/mapart.js, building and mending js/mapbuild.js.
import { t } from './text.js';
import { BLD, BLD_CAT } from './buildings.js';
import { RESI, RESN } from './life.js';
import { S, afford, have } from './core.js';
import { UI, tapRepeats, tapTime } from './dom.js';
import { wxNow } from './weather.js';
import { freeChampions } from './units.js';
import { bcost, bldLocked, lodgeMax, maxHp } from './town.js';
import { hpMini } from './townview.js';
import { stock } from './money.js';
import { left } from './defenses.js';
import { WALK, walkersHtml, wanderTalk } from './wanderview.js';
import { potionsAll } from './potions.js';
import { draw } from './ui.js';
import { placeSpots } from './stonebridgespots.js';
import { sqLandmark } from './square3d.js';
import { mapPct, sbMapBind, sbMapHtml, landmarkGuide } from './sbmap.js';
import { t3Want } from './town3d.js';
import { art, panelHtml } from './mappanel.js';
import { MAP_BUTTONS } from './buttons.js';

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
/**
 * What a tap on one of the Map's buttons (data-act) does. Each button is answered by its own
 * system's file, which put its name in MAP_BUTTONS (js/buttons.js); the Map is then drawn again,
 * unless the answer was false.
 * @param {string} [a]
 */
export function act(a) {
  if (MAP_BUTTONS.of(a)?.go() === false) return;
  draw();
}
// The Map's own: a place's panel is closed, or nothing is built here after all.
MAP_BUTTONS.on('close leave', () => {
  UI.msel = null;
  UI.bk = null;
});
// A tap this soon (ms) after paying for the same building was the second of a double tap: under it
// is by then a new button, with the next level and its price.
const SOON = 500;
let paid = -SOON,
  paidFor = /** @type {number | string | null} */ (null);
function tap(/** @type {string | undefined} */ a, /** @type {Event} */ e) {
  const pays = a === 'build' || a === 'up' || a === 'repair';
  // (By the tap's own time too: a slow phone may still be busy with the first when it hears of the
  // next. The way in may be what is new there, beside the next level.)
  if (pays || a === 'inside')
    if (paidFor === UI.msel && (tapTime(e) - paid < SOON || tapRepeats())) return;
  if (pays) {
    paid = tapTime(e);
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
  el.querySelectorAll('[data-act]').forEach(b => (b.onclick = e => tap(b.dataset.act, e)));
  // Talking to a champion strolling on the map (js/wanderview.js).
  el.querySelectorAll('[data-mt]').forEach(
    b =>
      (b.onclick = () => {
        wanderTalk(b.dataset.mt);
        draw();
      }),
  );
}
