// The jail (docs/proposals/ECONOMY.md, "The jail, step by step"): where whoever cannot pay the tax
// (js/tax.js) waits for the town to pay what is missing. What they had saved has gone towards it.
//
// In jail a champion does nothing and costs nothing: isOut (js/wildgate.js) counts them among
// those nobody can call on, and lodgeFix gives their bed away. The town can pay at any time and
// they walk free. After JAIL.days they are synthesized, gone for good, as if the player had
// dissolved them: never before the player has been asked a last time, and a day has passed.
import { t } from './text.js';
import { S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { reportTown } from './hold.js';
import { purse, pays, townGain, townPay } from './money.js';
import { lodgeFix } from './lodge.js';
import { defFix } from './defenses.js';
import { dropPost, takeOff } from './posts.js';
import { jobFix } from './town.js';
import { noteDeath } from './deathnote.js';
import { dissolve } from './units.js';
import { TAX, answered, askNow, firstBill, lastCall, runsOut } from './tax.js';

const DAY = 864e5;
export const JAIL = {
  days: 30, // the longest anyone stays
  warn: 7, // days before the end that the town news tells of it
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
export const jailLeft = (c, now = worldNow()) =>
  c.jail ? Math.max(0, lastCall(c.jail, now) - now) : 0;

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
 * The town pays what champion c still owes, and they walk free at once; their next bill comes in a
 * month. False when the town cannot, or they are not in jail. @param {Champion} c
 */
export function jailPay(c) {
  const b = c.jail;
  if (!b || !townPay(b.debt)) return false;
  delete c.jail;
  firstBill(c);
  reportTown(t('jail.news.free', { name: c.name, n: b.debt }));
  save();
  return true;
}
/** Who the game must stop and ask about a last time. */
export const jailAsk = (now = worldNow()) =>
  askNow(
    prisoners().map(c => ({ c, b: c.jail })),
    now,
  );
/** The player has seen that question, and lets them go. @param {Champion[]} list */
export function jailTold(list) {
  const now = worldNow(),
    asked = jailAsk(now);
  for (const c of list) if (c.jail && asked.includes(c)) answered(c.jail, now);
  save();
}
/** One hour of the town (taxHour in js/tax.js). @param {number} time */
export function jailHour(time) {
  /** @type {Champion[]} */
  const over = [];
  for (const c of prisoners()) {
    const b = /** @type {JailTerm} */ (c.jail);
    if (!b.warned && time >= b.at - JAIL.warn * DAY) {
      b.warned = true;
      reportTown(t('jail.news.week', { name: c.name, n: b.debt, days: JAIL.warn }), time);
    }
    if (runsOut(b, time)) over.push(c);
  }
  if (!over.length) return;
  for (const c of over) synthesized(c, time);
  tidy();
}
/**
 * The month in jail is over for champion c: they are synthesized, gone for good. It is written down
 * at once like a death (js/deathnote.js), so a save that was refused or is out of date does not
 * bring them back: as the game opens again, buryNow (js/burial.js) sends them here. The caller saves.
 * @param {Champion} c @param {number} [time]
 */
export function synthesized(c, time = worldNow()) {
  noteDeath(c, { L: 0, by: 'jail' });
  const { gain } = dissolve(c);
  // (In an older copy of the town they may be anywhere, a trip included.)
  if (S.trip) S.trip.team = S.trip.team.filter(n => n !== c.name);
  reportTown(t('jail.news.gone', { name: c.name, gain }), time);
  // Until the player has read it (js/taxview.js).
  S.jailGone = (S.jailGone || []).filter(n => n !== c.name).concat(c.name);
}
