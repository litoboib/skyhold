// Potions, the party's costly second lifeline: healing and mana, each in three sizes (every amount
// is in POTION, js/gear.js). The Apothecary brews what the player orders there: an order is paid
// whole when it is made and never renews itself, so a town cannot find its crystals gone into
// potions nobody asked for. They wait in the town's store (S.res, by kind) until packed.
import { BAG, BREW, POTION } from './gear.js';
import { S, have } from './core.js';
import { bagAdd, bagCount, ensureInv } from './inventory.js';
import { payBack, spend } from './money.js';
import { reportTown } from './hold.js';
import { t } from './text.js';

export const POTIONS = Object.keys(POTION);
export const isPotion = (/** @type {Item | null | undefined} */ it) => !!it && !!POTION[it.k];
/** The potions of kind k in the town's store. */
export const potionStock = (/** @type {string} */ k) => Math.floor(S.res[k] || 0);
/** All of them, whatever the kind. */
export const potionsAll = () => POTIONS.reduce((a, k) => a + potionStock(k), 0);
/** All those champion c carries. @param {Champion} c */
export const potionsHeld = c => POTIONS.reduce((a, k) => a + bagCount(c, k), 0);

// ---------- brewing ----------
/** What n potions of kind k cost. @param {string} k @returns {Record<string, number>} */
export const brewCost = (k, n = 1) =>
  Object.fromEntries(Object.entries(POTION[k].cost).map(([r, v]) => [r, v * n]));
/**
 * Orders n potions of kind k at Apothecary p, and pays for them all. False, and nothing changes,
 * if it cannot be done. @param {Plot} p @param {string} k @param {number} n
 */
export function brewStart(p, k, n) {
  const P = POTION[k];
  if (!P || p.k !== 'apoth' || p.brew || p.hp <= 0 || p.l < P.lv) return false;
  if (!(Number.isInteger(n) && n >= 1 && n <= BREW.most) || !spend(brewCost(k, n))) return false;
  p.brew = { k, n, h: 0, paid: brewCost(k) };
  return true;
}
/** The order is given up: what was paid for each potion not yet finished comes back. */
export function brewStop(/** @type {Plot} */ p) {
  const b = p.brew;
  if (!b) return;
  delete p.brew;
  payBack(Object.fromEntries(Object.entries(b.paid).map(([r, v]) => [r, v * b.n])));
}
/**
 * An hour goes by at Apothecary p, with r hours of work done in it; time: when, for the Gazette.
 * @param {Plot} p @param {number} r @param {number} [time]
 */
export function brewHour(p, r, time) {
  const b = p.brew;
  if (!b || !(r > 0)) return;
  const { hours } = POTION[b.k];
  for (b.h += r; b.n > 0 && b.h >= hours; b.n--) {
    b.h -= hours;
    S.res[b.k] = (S.res[b.k] || 0) + 1;
    p.made = (p.made || 0) + 1;
  }
  if (b.n) return;
  delete p.brew;
  reportTown(t('brew.done', { what: POTION[b.k].n }), time);
}

// ---------- between the town's store and a bag ----------
/** The most of the town's potions of kind k that c's bag has room for. @param {Champion} c */
export function potionsMost(c, k = 'potion') {
  ensureInv(c);
  const room = c.inv.reduce(
    (a, it) => a + (!it ? BAG.stack : it.k === k ? Math.max(0, BAG.stack - (it.q ?? 0)) : 0),
    0,
  );
  return Math.min(potionStock(k), room);
}
/**
 * Packs n of the town's potions of kind k into c's bag: all of them, or none.
 * Returns what to tell the player, or ''. @param {Champion} c
 */
export function packPotion(c, n = 1, k = 'potion') {
  if (!(n >= 1 && potionStock(k) >= n)) return t('inv.noPotion');
  if (potionsMost(c, k) < n) return t('inv.full');
  S.res[k] -= bagAdd(c, k, n);
  return '';
}
/** One potion from bag slot i goes back to the town; true while some are left in that slot. */
export function returnPotion(/** @type {Champion} */ c, /** @type {number} */ i) {
  have(c.inv);
  const it = c.inv[i];
  have(it);
  it.q = (it.q ?? 0) - 1;
  S.res[it.k] = (S.res[it.k] || 0) + 1;
  if (it.q > 0) return true;
  c.inv[i] = null;
  return false;
}

// ---------- in a fight ----------
const carries = (/** @type {Champion} */ c, /** @type {string} */ k) => bagCount(c, k) > 0;
/**
 * The bag slot of the healing potion that champion c, down to `share` of their health, drinks by
 * themselves, or -1. The larger ones are kept for when it is that bad (POTION.below), unless
 * there is nothing smaller.
 * @param {Champion} c @param {number} share
 */
export function sipAlone(c, share) {
  const heals = POTIONS.filter(k => POTION[k].heal && carries(c, k)),
    k = heals.filter(k => (POTION[k].below || 0) > share).pop() || heals[0];
  return k && c.inv ? c.inv.findIndex(it => it?.k === k) : -1;
}
/**
 * The kind of potion the player's button drinks: the one they chose (`want`) while any is left;
 * then the smallest that does the same; then the smallest of the others. '' without any.
 * @param {Champion} c @param {string} [want]
 */
export function potionReady(c, want) {
  const has = POTIONS.filter(k => carries(c, k));
  if (want && has.includes(want)) return want;
  const same = has.find(k => want && !POTION[k].heal === !POTION[want]?.heal);
  return same || has[0] || '';
}
