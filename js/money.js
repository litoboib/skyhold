// Mana crystals, the only money (docs/proposals/NEXT_DECISIONS.md): the town's own, what the
// portal has gathered, and what each champion keeps in their purse. Everything that is paid or
// earned goes through here, so there is one place where money can appear or go. Nobody's money
// ever falls below 0.
import { S, afford } from './core.js';
import { resident } from './hold.js';

/** The crystals the town may spend. */
export const townMoney = () => S.manaCrystals || 0;
/** What the portal has gathered towards the next champion (js/portal.js). */
export const portal = () => (S.portal ||= { held: 0 });
/**
 * The town receives crystals, from anywhere: half fills the portal by itself, the other half is
 * the town's to spend. An odd crystal goes to the town, the next odd one to the portal.
 * @param {number} n
 */
export function townGain(n) {
  n = Math.floor(n);
  if (!(n > 0 && n < Infinity)) return;
  const p = portal(),
    odd = n % 2 === 1,
    town = Math.floor(n / 2) + (odd && !p.odd ? 1 : 0);
  if (odd) p.odd = !p.odd;
  S.manaCrystals = townMoney() + town;
  p.held += n - town;
}
/** The town pays, or cannot (false, and nothing changes). @param {number} n */
export function townPay(n) {
  if (!(n >= 0) || townMoney() < n) return false;
  S.manaCrystals = townMoney() - n;
  return true;
}
/** The town takes back a price it had paid, whole: none of it is new, so none goes to the portal. */
export function payBack(/** @type {Record<string, number>} */ cost) {
  for (const r in cost)
    if (r === 'crystals') S.manaCrystals = townMoney() + cost[r];
    else S.res[r] = (S.res[r] || 0) + cost[r];
}
/** What the town has of something a price can ask for: crystals, or a kind of goods. */
export const stock = (/** @type {string} */ r) => (r === 'crystals' ? townMoney() : S.res[r] || 0);
/**
 * The town pays a whole price ({ wood: 20, crystals: 3 }), or cannot (false, and nothing changes).
 * @param {Record<string, number>} cost
 */
export function spend(cost) {
  if (!afford(cost)) return false;
  for (const r in cost)
    if (r === 'crystals') townPay(cost[r]);
    else S.res[r] -= cost[r];
  return true;
}
/** A price in whole crystals, rounded up. @param {number} n */
export const price = n => Math.ceil(Math.round(n * 1000) / 1000);
/** What a champion has in their purse. @param {Champion} c */
export const purse = c => resident(c).coin || 0;
/** A champion earns crystals. @param {Champion} c @param {number} n */
export function earn(c, n) {
  if (n > 0) resident(c).coin = purse(c) + n;
}
/** A champion pays from their purse, or cannot (false). @param {Champion} c @param {number} n */
export function pays(c, n) {
  if (!(n >= 0) || purse(c) < n) return false;
  resident(c).coin = purse(c) - n;
  return true;
}
/**
 * What a trip brought home: a third goes to the purses of those who came back, the same for each;
 * the rest, with whatever does not divide evenly, is the town's. Gives back what each of them got.
 * @param {number} n @param {Champion[]} home
 */
export function tripPay(n, home) {
  const each = home.length ? Math.floor(n / 3 / home.length) : 0;
  for (const c of home) earn(c, each);
  townGain(n - each * home.length);
  return each;
}
