// The open market: the town sells what it likes, as much as it likes, and buys what it can pay
// for. The numbers, and what they mean, are MARKET in js/economy.js.
import { S } from './core.js';
import { worldNow } from './clock.js';
import { MARKET } from './economy.js';
import { dayId, visitor } from './hold.js';
import { townGain, townPay } from './money.js';

const DAY = 24 * 36e5;
/** What can be traded. */
export const goods = Object.keys(MARKET.goods);
/** How much of its full price a good brings now, from 0 to 1: sales lower it, days bring it back. */
export function priceLevel(/** @type {string} */ key) {
  const m = S.market?.[key];
  if (!m) return 1;
  const days = Math.max(0, worldNow() - m.at) / DAY;
  return 1 - (1 - m.level) * (1 - MARKET.back) ** days;
}
// Today's full price of one.
const full = (/** @type {string} */ key) =>
  MARKET.goods[key].price * MARKET.days[(dayId() + goods.indexOf(key)) % MARKET.days.length];
/**
 * What selling n of a good brings now, in whole crystals. The price falls with every single one,
 * so selling all at once brings the same as selling them one by one.
 * @param {string} key @param {number} n
 */
export function sellPays(key, n) {
  const slow = MARKET.goods[key].slow;
  return Math.floor(full(key) * priceLevel(key) * slow * (1 - Math.exp(-n / slow)));
}
/** What buying n of a good costs now. @param {string} key @param {number} n */
export const buyCosts = (key, n) =>
  Math.ceil(n * full(key) * MARKET.markup * (visitor()[2] === key ? MARKET.guest : 1));
/** Sells n of a good: gives what it brought, or 0 (and nothing changes) when the town has not so
 * many or they are worth nothing today. @param {string} key @param {number} n */
export function sell(key, n) {
  const pay = n > 0 && (S.res[key] || 0) >= n ? sellPays(key, n) : 0;
  if (!(pay > 0)) return 0;
  (S.market ||= {})[key] = {
    level: priceLevel(key) * Math.exp(-n / MARKET.goods[key].slow),
    at: worldNow(),
  };
  S.res[key] -= n;
  townGain(pay);
  return pay;
}
/** Buys n of a good, or cannot (false). @param {string} key @param {number} n */
export function buy(key, n) {
  if (!(n > 0) || !townPay(buyCosts(key, n))) return false;
  S.res[key] = (S.res[key] || 0) + n;
  return true;
}
