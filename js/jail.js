// The jail and the debt after it (docs/proposals/ECONOMY.md, "The jail, step by step"): where whoever
// cannot pay the tax (js/tax.js) goes. What they had saved has gone towards it.
//
// In jail a champion does nothing and costs nothing: isOut (js/wildgate.js) counts them among
// those nobody can call on, and lodgeFix gives their bed away. After JAIL.days they are released and
// work off what they still owe (c.owes): that share of each wage goes to the town, and no new tax
// falls due (they have no c.tax) until it is paid. Without work the debt waits: it never grows, and
// nobody goes back to jail for it. The town can pay it at any time, in jail or after. Nobody is ever
// lost over the tax.
import { t } from './text.js';
import { S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { reportTown } from './hold.js';
import { earn, purse, pays, townGain, townPay } from './money.js';
import { lodgeFix } from './lodge.js';
import { defFix } from './defenses.js';
import { dropPost, takeOff } from './posts.js';
import { jobFix } from './town.js';
import { TAX, firstBill } from './tax.js';

const DAY = 864e5;
export const JAIL = {
  days: 30, // the longest anyone stays
  share: 0.5, // of each wage, once they are out, until the debt is paid
};
/** Whether champion c is in jail. @param {Champion} c */
export const jailed = c => !!c.jail;
/** The same, by name. @param {string} name */
export const inJail = name => allC().some(c => c.name === name && jailed(c));
/** Everyone in jail, who has the least time first. */
export const prisoners = () =>
  allC()
    .filter(jailed)
    .sort((a, b) => (a.jail?.at || 0) - (b.jail?.at || 0));
/** World time (ms) champion c still has in jail. @param {Champion} c */
export const jailLeft = (c, now = worldNow()) => (c.jail ? Math.max(0, c.jail.at - now) : 0);
/** The crystals champion c owes for a tax they could not pay: in jail, or working it off. */
export const debt = (/** @type {Champion} */ c) => c.jail?.debt ?? c.owes ?? 0;
/** Everyone out of jail who is working off a debt, who owes the least first. */
export const debtors = () =>
  allC()
    .filter(c => c.owes)
    .sort((a, b) => debt(a) - debt(b));

/** They leave the party, their work and their bed. The caller has counted their time (js/tax.js). */
export function sendToJail(/** @type {Champion[]} */ list, /** @type {number} */ time) {
  takeOff(list.map(c => c.name));
  for (const c of list) {
    dropPost(c.name); // (no work waits for them: js/posts.js)
    const saved = Math.min(TAX.due, purse(c));
    pays(c, saved);
    townGain(saved);
    c.jail = { at: time + JAIL.days * DAY, debt: TAX.due - saved };
    delete c.tax;
    reportTown(t('jail.news.in', { name: c.name, n: c.jail.debt, days: JAIL.days }), time);
  }
  S.champs = S.champs.filter(c => !list.includes(c));
  S.bench = (S.bench || []).filter(c => !list.includes(c)).concat(list);
  if (S.lodge) S.lodge.rooms = S.lodge.rooms.map(n => (list.some(c => c.name === n) ? null : n));
  tidy();
}
function tidy() {
  lodgeFix();
  defFix();
  jobFix();
  save();
}
/**
 * The town pays what champion c still owes, in jail (they walk free at once) or after; their next
 * bill comes in a month. False when the town cannot, or they owe nothing. @param {Champion} c
 */
export function debtPay(c) {
  const n = debt(c);
  if (!n || !townPay(n)) return false;
  reportTown(t(c.jail ? 'jail.news.free' : 'debt.news.helped', { name: c.name, n }));
  settled(c);
  save();
  return true;
}
/** Nothing is owed any more: a new month begins. @param {Champion} c @param {number} [time] */
function settled(c, time) {
  delete c.jail;
  delete c.owes;
  firstBill(c, time);
}
/**
 * Champion c is paid n crystals for their work. A share of it goes to what they owe, never more than
 * that, and reaches the town as the tax does. @param {Champion} c @param {number} n
 * @param {number} time the hour, on the world clock
 */
export function wage(c, n, time) {
  earn(c, n);
  const part = Math.min(c.owes || 0, Math.floor(n * JAIL.share));
  if (!c.owes || !part || !pays(c, part)) return;
  townGain(part);
  c.owes -= part;
  if (c.owes) return;
  settled(c, time);
  reportTown(t('debt.news.paid', { name: c.name, days: TAX.every }), time);
}
/** One hour of the town (taxHour in js/tax.js): whose month is over is out. @param {number} time */
export function jailHour(time) {
  const out = allC().filter(c => c.jail && time >= c.jail.at);
  if (!out.length) return;
  for (const c of out) {
    c.owes = debt(c);
    delete c.jail;
    reportTown(t('jail.news.out', { name: c.name, days: JAIL.days, n: c.owes }), time);
  }
  tidy();
}
