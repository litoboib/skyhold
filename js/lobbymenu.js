// The lobby's menu bar along the bottom: Champions (the champions screen), Party, Inventory
// (inventory.js stashHtml) and Recruit. This file draws the Party and Recruit screens.
import { t } from './text.js';
import { ROLE, PARTY_MAX } from './champions.js';
import { S, UI } from './core.js';
import { allUnits } from './units.js';
import { portrait, heroTag } from './hero.js';
import { act, chamberParts } from './map.js';
import { draw } from './ui.js';

// Party: the champions who go into battle, then the reserve; tap one to open their details.
export function partyHtml() {
  const u = allUnits();
  if (!u.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  const card = (/** @type {{ c: Champion }} */ y, /** @type {number} */ j) =>
    `<button class="pcard" data-pu="${j}">${portrait(y.c)}<b>${heroTag(y.c)}${y.c.name}</b><small>${t('lobby.lvRole', { lv: y.c.lv || 1, role: y.c.cls || y.c.skill || ROLE[y.c.role] })}</small></button>`;
  const party = u.map((y, j) => (y.loc === 'Party' ? card(y, j) : '')).join(''),
    empty = `<div class="pcard empty">${t('units.empty')}</div>`.repeat(
      Math.max(0, PARTY_MAX - S.champs.length),
    ),
    bench = u.map((y, j) => (y.loc === 'Reserve' ? card(y, j) : '')).join('');
  return `<h2 style="margin:0 0 6px">${t('units.party')}</h2><div class="pgrid">${party}${empty}</div><h2 style="margin:12px 0 6px">${t('units.reserve')}</h2>${bench ? `<div class="pgrid">${bench}</div>` : `<p class="mnote">${t('units.noReserve')}</p>`}<p class="mnote">${t('lobby.partyHow')}</p>`;
}
/** @param {HTMLElement} el */
export function bindParty(el) {
  el.querySelectorAll('[data-pu]').forEach(
    b =>
      (b.onclick = () => {
        UI.usel = Number(/** @type {HTMLElement} */ (b).dataset.pu);
        UI.tab = 'units';
        draw();
      }),
  );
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
