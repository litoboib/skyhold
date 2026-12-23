// Mana crystals, the only money (docs/proposals/NEXT_DECISIONS.md): the town's own, and what each
// champion keeps in their purse. Everything that is paid or earned goes through here, so there is
// one place where money can appear or go. Nobody's money ever falls below 0.
import { S } from './core.js';
import { resident } from './hold.js';

/** The crystals the town may spend. */
export const townMoney = () => S.manaCrystals || 0;
/** The town receives crystals. @param {number} n */
export function townGain(n) {
  if (n > 0) S.manaCrystals = townMoney() + n;
}
/** The town pays, or cannot (false, and nothing changes). @param {number} n */
export function townPay(n) {
  if (!(n >= 0) || townMoney() < n) return false;
  S.manaCrystals = townMoney() - n;
  return true;
}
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
