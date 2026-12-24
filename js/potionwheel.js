// The potion button beside the skills in a fight: it shows the one potion it drinks (its picture,
// its size in words, how many are left). With more than one kind in the bag, the button beside it
// opens them all; a tap there chooses, it never drinks. The rules are in js/potions.js.
import { POTION } from './gear.js';
import { bagCount } from './inventory.js';
import { itemPic } from './itemart.js';
import { POTIONS, potionReady } from './potions.js';
import { t } from './text.js';

/** @type {any} whose potions are laid out to choose from */
let openFor = null;
const sizeName = (/** @type {string} */ k) => t('potion.' + POTION[k].size),
  tone = (/** @type {string} */ k) => (POTION[k].heal ? 'heals' : 'manas');
/** What the wheel's potion part shows now, to know when to draw it again. @param {any} u */
export const potionSig = u => [potionReady(u.c, u.pot), openFor === u].join();
/** The button, the one to choose with, and what there is to choose from. @param {any} u */
export function potionHtml(u) {
  const k = potionReady(u.c, u.pot);
  if (!k) return '';
  const kinds = POTIONS.filter(x => bagCount(u.c, x)),
    slot = u.c.inv.findIndex((/** @type {any} */ it) => it?.k === k),
    P = POTION[k],
    open = openFor === u && kinds.length > 1,
    says = (/** @type {string} */ x) =>
      `${POTION[x].n}, ${t('potion.left', { n: bagCount(u.c, x) })}`;
  return `<button class="rwb pot ${tone(k)}" data-rb="${slot}" aria-label="${says(k)}" title="${P.n}: ${P.d}"><span>${itemPic({ k })}</span><em>${bagCount(u.c, k)}</em></button><span class="rpotn" aria-hidden="true">${sizeName(k)}</span>${
    kinds.length > 1
      ? `<button class="rwb potx" data-pots="1" aria-expanded="${open}" aria-label="${t('potion.choose')}" title="${t('potion.choose')}"><span>${open ? '✕' : '⇄'}</span></button>`
      : ''
  }${
    open
      ? `<div class="rpots" role="group" aria-label="${t('potion.choose')}">${kinds
          .map(
            x =>
              `<button class="rpk ${tone(x)} ${x === k ? 'on' : ''}" data-pot="${x}" aria-label="${says(x)}" aria-pressed="${x === k}">${itemPic({ k: x })}<b>${sizeName(x)}</b><em>×${bagCount(u.c, x)}</em></button>`,
          )
          .join('')}</div>`
      : ''
  }`;
}
/**
 * What to say once champion u has drunk a potion of kind k: '' while more of them are left, else
 * what the button drinks now, as it has changed under the player's thumb.
 * @param {any} u @param {string} k
 */
export function potionGone(u, k) {
  if (bagCount(u.c, k)) return '';
  const next = potionReady(u.c, u.pot);
  return next
    ? t('potion.lastNext', { what: POTION[next].n })
    : t('potion.last', { name: u.c.name });
}
/** A tap on the wheel: true if it was about choosing a potion. @param {any} u @param {DOMStringMap} d */
export function potionTap(u, d) {
  if (d.pots) openFor = openFor === u ? null : u;
  else {
    openFor = null;
    if (!d.pot) return false;
    u.pot = d.pot;
  }
  return true;
}
