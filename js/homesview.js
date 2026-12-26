// The homes in the Inn Quarter: its six houses and who lives in each. The player chooses a house,
// then who moves in, and answers a clear question before the town pays. Rules live in homes.js.
import { t } from './text.js';
import { ask } from './ask.js';
import { S, save } from './core.js';
import { UI } from './dom.js';
import { townMoney } from './money.js';
import { ico } from './unitsview.js';
import { mood } from './lodge.js';
import { HOMES, giveHome, homeCost, homeNames, homeSeekers } from './homes.js';
import { draw } from './ui.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';

const names = (/** @type {Champion[]} */ who) => homeNames(who.map(c => c.name));

// ---------- the page ----------
// One house: a button while the town can give it to someone, else who lives there.
function houseHtml(/** @type {number} */ i) {
  const who = S.quarter?.homes[i]?.who || [],
    cost = homeCost(i),
    b = `<span aria-hidden="true">${who.length ? '🏡' : '🏠'}</span><b>${t('homes.house', { i: i + 1 })}</b>`;
  return cost === null
    ? `<div class="hm">${b}<small>${homeNames(who)}</small></div>`
    : `<button class="hm ${UI.hsel === i ? 'on' : ''}" data-hm="${i}" aria-pressed="${UI.hsel === i}">${b}<small>${cost ? t('homes.sale', { n: cost }) : t('homes.free')}</small></button>`;
}
// What stands beside the houses: what to do next, or who can move into the one chosen.
function sideHtml() {
  const i = UI.hsel,
    cost = i === null ? null : homeCost(i),
    seek = homeSeekers();
  if (!seek.length) return `<p>${t('homes.allHoused')}</p>`;
  if (i === null || cost === null)
    return `<p>${t(S.quarter?.homes.some((_, k) => homeCost(k) !== null) ? 'homes.about' : 'homes.full', { n: HOMES.price })}</p>`;
  if (townMoney() < cost)
    return `<b>${t('homes.house', { i: i + 1 })}</b><p>${t('homes.poor', { have: townMoney(), n: cost })}</p>`;
  return `<b>${t('homes.who', { i: i + 1 })}</b><div class="hwho">${seek
    .map(
      (who, k) =>
        `<button class="ch" data-hw="${k}"><div class="ic">${who.map(ico).join('')}</div><b>${names(who)}</b><small>${who.map(c => mood(c).e + ' ' + mood(c).n).join(' · ')}</small></button>`,
    )
    .join('')}</div>`;
}
export const homesHtml = () =>
  `<div class="sth"><h2>${t('homes.title')}</h2><span>${t('homes.town', { n: townMoney() })}</span><button class="chip" id="hmb">${t('wild.backToTown')}</button></div>${UI.hmsg ? `<div class="dt" role="status">${UI.hmsg}</div>` : ''}<div class="hmain"><div class="hms">${(
    S.quarter?.homes || []
  )
    .map((_, i) => houseHtml(i))
    .join('')}</div><div class="dt">${sideHtml()}</div></div>`;

/** @param {HTMLElement} el */
export function bindHomes(el) {
  const back = /** @type {HTMLElement} */ (el.querySelector('#hmb'));
  back.onclick = () => {
    UI.tab = 'town';
    draw();
  };
  el.onclick = e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('[data-hm], [data-hw]');
    if (!(b instanceof HTMLElement)) return;
    if (b.dataset.hw) return askHome(homeSeekers()[+b.dataset.hw]);
    const i = Number(b.dataset.hm);
    UI.hsel = UI.hsel === i ? null : i;
    UI.hmsg = '';
    draw();
  };
}
/** The page, from the town. */
export function openHomes() {
  UI.tab = 'homes';
  UI.msel = UI.hsel = null;
  UI.hmsg = '';
}

// ---------- the question before it is done ----------
function askHome(/** @type {Champion[] | undefined} */ who) {
  const i = UI.hsel,
    cost = i === null ? null : homeCost(i);
  if (!who || i === null || cost === null) return;
  const parts = { i: i + 1, who: names(who), n: cost, left: townMoney() - cost };
  ask(
    {
      q: t(cost ? 'homes.askBuy' : 'homes.askGive', parts),
      d: t(cost ? 'homes.askBuyWhy' : 'homes.askGiveWhy', parts) + ' ' + t('homes.forLife'),
      yes: t(cost ? 'homes.yesBuy' : 'homes.yesGive', parts),
      no: t('homes.no'),
    },
    () => {
      if (!giveHome(i, who[0])) return;
      UI.hmsg = t('homes.done', parts);
      UI.hsel = null;
      save();
      draw();
    },
  );
}

// The way to this page from the Map (js/buttons.js).
MAP_BUTTONS.on('openhm', openHomes);

// The homes' page (js/pages.js).
page('homes', 'homes', 'tt', el => {
  el.innerHTML = homesHtml();
  bindHomes(el);
});
