// The lobby's menu bar along the bottom: Champions (the champions screen), Party, Inventory
// (invview.js) and Recruit. This file draws the Party and Recruit screens.
import { t } from './text.js';
import { PARTY_MAX } from './champions.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { allUnits } from './units.js';
import { champCard } from './unitsview.js';
import { act, chamberParts } from './map.js';
import { draw } from './ui.js';

// Party: the five who go into battle, as tall cards (three above, two below), each with ⓘ (their
// page) and ⇄ (swap them for someone in reserve); the reserve below. Tap a card for their page.
export function partyHtml() {
  const u = allUnits();
  if (!u.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  const slot = (/** @type {{ c: Champion, loc: string }} */ y, /** @type {number} */ j) =>
    `<div class="pslot">${champCard(y, `class="ccard" data-pu="${j}"`)}<div class="pbar"><button data-pu="${j}" aria-label="${t('lobby.info', { name: y.c.name })}">ⓘ</button><button data-psw="${j}" aria-label="${t('lobby.swap', { name: y.c.name })}" ${UI.busy || !(S.bench || []).length ? 'disabled' : ''}>⇄</button></div></div>`;
  const party = u.map((y, j) => (y.loc === 'Party' ? slot(y, j) : '')).join(''),
    empty =
      `<div class="pslot"><button class="ccard pempty" data-padd="1" aria-label="${t('units.empty')}">＋</button></div>`.repeat(
        Math.max(0, PARTY_MAX - S.champs.length),
      ),
    bench = u
      .map((y, j) => (y.loc === 'Reserve' ? champCard(y, `class="ccard" data-pu="${j}"`) : ''))
      .join('');
  return `<div class="pwall"><div class="ghead"><h2>${t('units.party')}</h2><span>${t('lobby.partyCount', { n: S.champs.length, max: PARTY_MAX })}</span></div><div class="pform">${party}${empty}</div><div class="ghead"><h2>${t('units.reserve')}</h2></div>${bench ? `<div class="cgrid">${bench}</div>` : `<p class="mnote">${t('units.noReserve')}</p>`}<p class="mnote">${t('lobby.partyHow')}</p></div>`;
}
/** @param {HTMLElement} el */
export function bindParty(el) {
  const go = (/** @type {number} */ j, /** @type {boolean} */ swap) => {
    UI.usel = j;
    UI.tab = 'units';
    UI.ugrid = swap;
    UI.usw = swap;
    UI.imsg = '';
    draw();
  };
  el.querySelectorAll('[data-pu]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => go(Number(e.dataset.pu), false);
  });
  el.querySelectorAll('[data-psw]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => go(Number(e.dataset.psw), true);
  });
  el.querySelectorAll('[data-padd]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => {
      UI.tab = 'units';
      UI.ugrid = true;
      UI.usw = false;
      draw();
    };
  });
}
// Recruit: the summoning chamber, as in town.
export function recruitHtml() {
  const { d, body, btn } = chamberParts();
  return `<div class="mpanel"><h2 style="margin:0 0 6px">✨ ${t('bld.chamber')}</h2><p class="pn">${d}</p>${body}<div class="crow">${btn}</div></div>`;
}
/** @param {HTMLElement} el */
export function bindRecruit(el) {
  el.querySelectorAll('[data-act]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => act(e.dataset.act || '');
  });
}
