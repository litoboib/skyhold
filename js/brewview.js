// The Apothecary's order (part of the work panel, js/townview.js): which potion its brewers make
// and how many, or how far they are. The rules are in js/potions.js.
import { BLD } from './buildings.js';
import { afford } from './core.js';
import { UI, tapRepeats } from './dom.js';
import { CLOCK } from './clock.js';
import { BREW, POTION } from './gear.js';
import { manyHtml, manyOf } from './invview.js';
import { itemPic } from './itemart.js';
import { RESI } from './life.js';
import { stock } from './money.js';
import { POTIONS, brewCost, brewStart, brewStop, potionStock, potionsAll } from './potions.js';
import { t } from './text.js';

const costTxt = (/** @type {Record<string, number>} */ cost, short = false) =>
  ['crystals', 'herbs', 'food']
    .filter(r => cost[r])
    .map(r => {
      const words = `${RESI[r]} ${cost[r]}`;
      return short && stock(r) < cost[r] ? `<span class="lack">${words}</span>` : words;
    })
    .join(' · ');
/** How long h hours on the town's clock take with the game open: that is what the player waits. */
export function playTxt(/** @type {number} */ h) {
  const min = Math.max(1, Math.ceil((h * 60) / CLOCK.speed));
  return min < 60
    ? t('brew.playMin', { m: min })
    : t('brew.play', { h: Math.floor(min / 60), m: min % 60 });
}
// To the Inventory, once there is anything to pack.
const toPack = () =>
  potionsAll()
    ? `<button class="cta" id="brewPack">${t('brew.pack', { n: potionsAll() })}</button>`
    : '';
/** What is brewing, or what could be. speed: the hours of work done in an hour. */
export function brewHtml(/** @type {Plot} */ p, /** @type {number} */ speed) {
  const title = `<h2>${t('brew.title')}</h2>`,
    b = p.brew;
  if (b) {
    const P = POTION[b.k],
      left = playTxt((P.hours * b.n - b.h) / (speed || 1));
    return `${title}<div class="brewing"><span class="bpic">${itemPic({ k: b.k })}</span><div><b>${P.n} ×${b.n}</b><div class="bbar"><i style="width:${Math.min(100, (100 * b.h) / P.hours)}%"></i></div><small>${speed ? t('brew.left', { play: left }) : t('brew.noBrewer')}</small></div><button class="cta" id="brewStop">${t('brew.stop')}</button></div><p class="syp">${t('brew.stopNote')}</p>${toPack()}`;
  }
  const k = POTION[UI.brew] ? UI.brew : '',
    cards = POTIONS.map(id => {
      const P = POTION[id],
        shut = p.l < P.lv;
      return `<button class="bpot ${k === id ? 'on' : ''}" data-brew="${id}" aria-pressed="${k === id}" ${shut ? 'disabled' : ''}><span class="bpic">${itemPic({ k: id })}</span><b>${P.n}</b><small>${P.d}</small><small class="bcost">${shut ? t('brew.needs', { place: BLD.apoth.n, lv: P.lv }) : costTxt(P.cost)}</small><small>${t('brew.have', { n: potionStock(id) })}</small></button>`;
    }).join('');
  let order = `<p class="syp">${t('brew.none')}</p>`;
  if (k && p.l >= POTION[k].lv) {
    let most = 1;
    while (most < BREW.most && afford(brewCost(k, most + 1))) most++;
    const n = manyOf(UI.brewN, most),
      cost = brewCost(k, n);
    order = `<p class="syp" id="brewSum">${t('brew.sum', { n, what: POTION[k].n, cost: costTxt(cost, true) })} ${speed ? t('brew.time', { play: playTxt((POTION[k].hours * n) / speed) }) : t('brew.noBrewer')}</p><div class="manyRow">${manyHtml(n, most)}<button class="cta" id="brewGo" data-n="${n}" ${afford(cost) && p.hp > 0 ? '' : 'disabled'}>${t(afford(cost) ? 'brew.go' : 'brew.poor')}</button></div>`;
  }
  return `${title}<div class="bpots">${cards}</div>${order}${toPack()}`;
}
/** go: saves and draws again. */
export function brewBind(
  /** @type {HTMLElement} */ el,
  /** @type {Plot} */ p,
  /** @type {() => void} */ go,
) {
  const on = (/** @type {string} */ sel, /** @type {(b: HTMLElement) => void} */ f) =>
    el.querySelectorAll(sel).forEach(b => {
      const e = /** @type {HTMLElement} */ (b);
      e.onclick = () => {
        f(e);
        go();
      };
    });
  on('[data-brew]', b => {
    const id = b.dataset.brew || '';
    UI.brew = UI.brew === id ? '' : id;
    UI.brewN = 1;
  });
  on('[data-many]', b => (UI.brewN = Number(b.dataset.many)));
  on('#brewGo', b => {
    if (tapRepeats()) return;
    if (brewStart(p, UI.brew, Number(b.dataset.n))) UI.brew = '';
    UI.brewN = 1;
  });
  on('#brewPack', () => {
    Object.assign(UI, { tab: 'inv', dbag: 'bag', isel: null, imsg: '' });
  });
  on('#brewStop', () => {
    // (The order's own button was just under the same finger.)
    if (!tapRepeats()) brewStop(p);
  });
}
