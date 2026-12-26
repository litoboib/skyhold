// The tax and the jail on screen (their rules are js/tax.js and js/jail.js; the page of the jail is
// js/jailview.js): the mark on a champion who will not make it or has a debt, and the question that
// stops the world a day before the bill until it is answered. Everyone it is about on one day is in
// the same question.
import { t } from './text.js';
import { on } from './hooks.js';
import { JOB } from './jobtables.js';
import { RUN, S, allC } from './core.js';
import { clockHeld, worldNow } from './clock.js';
import { UI, showDlg, tapTime, turnShown } from './dom.js';
import { purse, townMoney } from './money.js';
import { TAX, canHelp, taxAsk, taxHelp, taxMark, taxNeed, taxTold } from './tax.js';
import { debt, debtPay, jailLeft, jailed } from './jail.js';
import { jobTxt, slots } from './town.js';
import { gSlots } from './defenses.js';
import { hasJob, jobEligible } from './wildgate.js';
import { heroTag, portrait } from './hero.js';
import { IN, inClose } from './interior.js';
import { R } from './raid.js';
import { draw } from './ui.js';

const HOUR = 36e5,
  STILL = 700; // ms after something new shows in which a tap was meant for what was there before
export const esc = (/** @type {any} */ x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// ---------- a champion's tax, on other screens ----------
/** World time in words, short enough for a card: whole days, and hours below two. */
export const days = (/** @type {number} */ ms) => {
  const h = Math.ceil(ms / HOUR);
  return h >= 48 ? t('tax.days', { n: Math.floor(h / 24) }) : t('tax.hours', { n: h });
};
/** What they have saved and when it is due, for any page that shows their money. */
export function taxTxt(/** @type {Champion} */ c) {
  if (c.jail) return t('jail.owes', { n: c.jail.debt, left: days(jailLeft(c)) });
  if (c.owes) return t('debt.owes', { n: c.owes });
  if (!c.tax) return '';
  const left = Math.max(0, c.tax.at - worldNow());
  return t('tax.saved', { n: Math.min(TAX.due, purse(c)), due: TAX.due, left: days(left) });
}
/** What is in their purse, of what the tax will ask and when: on a small card. */
export const purseTxt = (/** @type {Champion} */ c) =>
  c.tax
    ? t('tax.purse', {
        n: purse(c),
        due: TAX.due,
        // (Never "24" at the end of one line and "days" on the next.)
        left: days(Math.max(0, c.tax.at - worldNow())).replace(' ', '\u00a0'),
      })
    : `◆ ${purse(c)}`;
/** On their card: in jail, in debt, or what is missing and how long they have. @param {Champion} c */
export function taxTag(c) {
  if (jailed(c)) return `<span class="ctax">${t('lodge.at.jail')}<br>${days(jailLeft(c))}</span>`;
  if (c.owes) return `<span class="ctax">${t('debt.card', { n: c.owes })}</span>`;
  const m = taxMark(c);
  return m ? `<span class="ctax">${t('tax.card', { n: m.need })}<br>${days(m.left)}</span>` : '';
}
/** On their page, where the town can also pay: a debt always, the tax from the day before.
 * @param {Champion} c */
export function taxLine(c) {
  const m = taxMark(c);
  if (!m && !debt(c)) return '';
  return `<div class="ctaxl">${taxTxt(c)}${debt(c) || canHelp(c) ? payButton(c, UI.busy) : ''}</div>`;
}
/** The town pays what c lacks for the bill, or owes. @param {Champion} c */
export const payButton = (c, off = false) => {
  const n = debt(c) || taxNeed(c);
  return `<button type="button" data-taxpay="${esc(c.name)}" aria-label="${t('tax.helpFor', { n, name: esc(c.name) })}" ${off || townMoney() < n ? 'disabled' : ''}>${t('tax.help', { n })}</button>`;
};
/** Pays it. @param {Champion} c */
const pay = c => (debt(c) ? debtPay(c) : taxHelp(c));

// ---------- the question ----------
const dlg = /** @type {HTMLDialogElement} */ (document.createElement('dialog'));
dlg.id = 'taxdlg';
document.body.appendChild(dlg);
// The world waits for the answer.
clockHeld(() => dlg.open);
let since = -STILL, // when what is on screen last changed
  closed = -STILL;
/** @param {Champion} c */
function whoHtml(c) {
  const n = taxNeed(c),
    left = days(taxMark(c)?.left ?? 0),
    // Whether they have work, and whether a day of it can still be enough.
    hint = `${hasJob(c.name) ? jobTxt(c) : t('tax.noWork')}${n > TAX.wage ? ' · ' + t('tax.tooMuch') : ''}`;
  return `<li>${portrait(c)}<div><b>${heroTag(c)}${esc(c.name)}</b><span>${t('tax.short', { n, left })}</span><small>${hint}</small></div>${payButton(c)}</li>`;
}
/** Work is only the answer while a day of it can still be enough for someone. @param {Champion[]} list */
const canEarn = list => list.some(c => taxNeed(c) <= TAX.wage);
/** @param {Champion[]} list */
function show(list) {
  const all = list.reduce((n, c) => n + taxNeed(c), 0);
  const work = canEarn(list);
  dlg.setAttribute('aria-label', t('tax.title'));
  dlg.innerHTML = `<header><h2 tabindex="-1" autofocus>${t('tax.title')}</h2><span>${t('tax.town', { n: townMoney() })}</span></header>
  <main><p>${t('tax.about', { n: TAX.due, wage: TAX.wage })}</p><ul>${list.map(whoHtml).join('')}</ul></main>
  <footer>${list.length > 1 ? `<button type="button" data-tax="all" ${townMoney() < all ? 'disabled' : ''}>${t('tax.helpAll', { n: all })}</button>` : ''}<button type="button" ${work ? 'class="go" ' : ''}data-tax="leave">${t(work ? 'tax.leave' : 'tax.unpaid')}</button></footer>`;
  since = performance.now();
  showDlg(dlg);
}
// Asks as soon as the player is free: not over a battle, nor before they have read what
// a trip brought home.
function refresh() {
  // (Out of sight nothing may read the world clock: that would set it going again.)
  // (Nor over the page asking to turn the phone, or once another window has the town.)
  if (document.hidden || RUN.closed || turnShown()) return;
  // (Nor over the start screen: it waits until the player is in the game.)
  if (dlg.open || UI.busy || R || S.tripReport || UI.view === 'lobby') return;
  // Nobody goes on standing in a room they are gone from.
  if (IN?.men.some((/** @type {any} */ m) => m.c && (!allC().includes(m.c) || jailed(m.c))))
    inClose();
  const list = taxAsk();
  if (list.length) show(list);
}
// To a place with work to give, when someone has none.
/** @param {Champion[]} list */
function toWork(list) {
  if (!list.some(c => jobEligible().includes(c))) return;
  if (IN) inClose();
  const i = S.plots.findIndex(
    p => p && JOB[p.k] && p.k !== 'tower' && p.hp > 0 && (p.w || []).length < slots(p),
  );
  UI.view = 'game';
  UI.wk = i;
  UI.wsel = UI.dsel = UI.lsel = null;
  UI.wmsg = UI.dmsg = UI.lmsg = '';
  UI.jail = false;
  UI.tab =
    i >= 0
      ? 'work'
      : (S.def?.guards.length ?? 0) < gSlots()
        ? 'def'
        : S.lodge?.chefs.includes(null)
          ? 'lodge'
          : 'town';
}
/** @param {string | undefined} act */
function answer(act) {
  const list = taxAsk();
  if (act === 'all') {
    list.forEach(pay);
    goOn();
  } else {
    const work = canEarn(list);
    taxTold(list);
    shut();
    if (work) toWork(list);
  }
  draw();
}
// (Noted here: the browser tells of the closing a moment later, and a tap can come in between.)
function shut() {
  closed = performance.now();
  dlg.close();
}
// The question stays until everyone in it is paid for, or left to it.
function goOn() {
  const list = taxAsk();
  if (list.length) show(list);
  else shut();
}
document.addEventListener('click', e => {
  const b = /** @type {Element} */ (e.target).closest?.('[data-tax], [data-taxpay]');
  // Each tap answers one thing: the second of a double tap finds new words under it, and waits.
  // (By the tap's own time: a slow phone may hear of it long after the words changed.)
  if (!(b instanceof HTMLElement) || tapTime(e) - since < STILL) return;
  if (b.dataset.tax) return answer(b.dataset.tax);
  const c = allC().find(x => x.name === b.dataset.taxpay);
  if (c) pay(c);
  since = performance.now();
  if (dlg.contains(b)) goOn();
  draw();
});
// Nor does that second tap go through to the screen behind a question that has just closed.
document.addEventListener(
  'click',
  e => {
    if (dlg.open || tapTime(e) - closed > STILL / 2) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
// Only an answer closes a question. (Some browsers let a second Escape through: it is asked again.)
dlg.addEventListener('cancel', e => e.preventDefault());
// A battle comes first: the question is asked again after it.
on('raid:open', () => dlg.open && shut());
setInterval(refresh, 1000);
