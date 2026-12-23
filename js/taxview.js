// The tax and the jail on screen (their rules are js/tax.js and js/jail.js; the page of the jail is
// js/jailview.js): the mark on a champion who will not make it, and the two questions that stop the
// world until they are answered: a day before the bill, and a day before the end of a month in
// jail. Everyone it is about on one day is in the same question.
import { t } from './text.js';
import { on } from './hooks.js';
import { JOB } from './buildings.js';
import { S, allC, save } from './core.js';
import { clockHeld, worldNow } from './clock.js';
import { UI } from './dom.js';
import { purse, townMoney } from './money.js';
import { TAX, canHelp, taxAsk, taxHelp, taxMark, taxNeed, taxTold } from './tax.js';
import { jailAsk, jailLeft, jailPay, jailTold, jailed } from './jail.js';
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
        left: days(Math.max(0, c.tax.at - worldNow())),
      })
    : `◆ ${purse(c)}`;
/** On their card: in jail, or what is missing and how long they have. @param {Champion} c */
export function taxTag(c) {
  if (jailed(c)) return `<span class="ctax">${t('lodge.at.jail')}<br>${days(jailLeft(c))}</span>`;
  const m = taxMark(c);
  return m ? `<span class="ctax">${t('tax.card', { n: m.need })}<br>${days(m.left)}</span>` : '';
}
/** On their page, where the town can also pay from the day before. @param {Champion} c */
export function taxLine(c) {
  const m = taxMark(c);
  if (!m && !jailed(c)) return '';
  return `<div class="ctaxl">${taxTxt(c)}${jailed(c) || canHelp(c) ? payButton(c, UI.busy) : ''}</div>`;
}
/** The town pays what c lacks, for the bill or to leave jail. @param {Champion} c */
export const payButton = (c, off = false) => {
  const n = c.jail ? c.jail.debt : taxNeed(c);
  return `<button type="button" data-taxpay="${esc(c.name)}" aria-label="${t('tax.helpFor', { n, name: esc(c.name) })}" ${off || townMoney() < n ? 'disabled' : ''}>${t('tax.help', { n })}</button>`;
};
/** Pays it. @param {Champion} c */
const pay = c => (jailed(c) ? jailPay(c) : taxHelp(c));

// ---------- the questions, and the news ----------
const dlg = /** @type {HTMLDialogElement} */ (document.createElement('dialog'));
dlg.id = 'taxdlg';
document.body.appendChild(dlg);
// The world waits for the answer.
clockHeld(() => dlg.open);
let since = -STILL, // when what is on screen last changed
  closed = -STILL;
/** The two questions: whom each is about, what it says, and what leaving them to it does. */
const ASK = {
  tax: { list: taxAsk, told: taxTold, title: 'tax.title', about: 'tax.about', leave: 'tax.leave' },
  jail: {
    list: jailAsk,
    told: jailTold,
    title: 'jail.title',
    about: 'jail.about',
    leave: 'jail.leave',
  },
};
const asking = () => ASK[/** @type {'tax' | 'jail'} */ (dlg.dataset.kind)];

/** @param {Champion} c */
function whoHtml(c) {
  const m = taxMark(c),
    n = c.jail ? c.jail.debt : taxNeed(c),
    left = days(c.jail ? jailLeft(c) : (m?.left ?? 0)),
    // For the tax: whether they have work, and whether a day of it can still be enough.
    hint = c.jail
      ? ''
      : `<small>${hasJob(c.name) ? jobTxt(c) : t('tax.noWork')}${n > TAX.wage ? ' · ' + t('tax.tooMuch') : ''}</small>`;
  return `<li>${portrait(c)}<div><b>${heroTag(c)}${esc(c.name)}</b><span>${t('tax.short', { n, left })}</span>${hint}</div>${payButton(c)}</li>`;
}
/** @param {'tax' | 'jail'} kind @param {Champion[]} list */
function askHtml(kind, list) {
  const all = list.reduce((n, c) => n + (c.jail ? c.jail.debt : taxNeed(c)), 0);
  return `<header><h2 tabindex="-1" autofocus>${t(ASK[kind].title)}</h2><span>${t('tax.town', { n: townMoney() })}</span></header>
  <main><p>${t(ASK[kind].about, { n: TAX.due, wage: TAX.wage })}</p><ul>${list.map(whoHtml).join('')}</ul></main>
  <footer>${list.length > 1 ? `<button type="button" data-tax="all" ${townMoney() < all ? 'disabled' : ''}>${t('tax.helpAll', { n: all })}</button>` : ''}<button type="button" class="${kind === 'tax' ? 'go' : 'no'}" data-tax="leave">${t(ASK[kind].leave)}</button></footer>`;
}
/** @param {string[]} names */
const goneHtml = names =>
  `<header><h2>${t('jail.gone')}</h2></header><main><p>${t('jail.goneNames', { names: names.map(esc).join(', ') })}</p></main><footer><button type="button" class="go" data-tax="read">${t('tax.read')}</button></footer>`;

/** @param {'tax' | 'jail' | 'gone'} kind @param {string} html */
function show(kind, html) {
  dlg.dataset.kind = kind;
  dlg.setAttribute('aria-label', t(kind === 'gone' ? 'jail.gone' : ASK[kind].title));
  dlg.innerHTML = html;
  since = performance.now();
  if (!dlg.open) dlg.showModal();
}
// Asks, or tells, as soon as the player is free: not over a battle, nor before they have read what
// a trip brought home.
function refresh() {
  // (Out of sight nothing may read the world clock: that would set it going again.)
  if (document.hidden || dlg.open || UI.busy || R || S.tripReport) return;
  // Nobody goes on standing in a room they are gone from.
  if (IN?.men.some((/** @type {any} */ m) => m.c && (!allC().includes(m.c) || jailed(m.c))))
    inClose();
  if (S.jailGone?.length) return show('gone', goneHtml(S.jailGone));
  for (const kind of /** @type {('tax' | 'jail')[]} */ (['jail', 'tax'])) {
    const list = ASK[kind].list();
    if (list.length) return show(kind, askHtml(kind, list));
  }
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
  if (act === 'read') read();
  else if (act === 'all') {
    asking().list().forEach(pay);
    goOn();
  } else {
    const list = asking().list();
    asking().told(list);
    dlg.close();
    if (dlg.dataset.kind === 'tax') toWork(list);
  }
  draw();
}
// The question stays until everyone in it is paid for, or left to it.
function goOn() {
  const kind = /** @type {'tax' | 'jail'} */ (dlg.dataset.kind),
    list = ASK[kind].list();
  if (list.length) show(kind, askHtml(kind, list));
  else dlg.close();
}
document.addEventListener('click', e => {
  const b = /** @type {Element} */ (e.target).closest?.('[data-tax], [data-taxpay]');
  // Each tap answers one thing: the second of a double tap finds new words under it, and waits.
  if (!(b instanceof HTMLElement) || performance.now() - since < STILL) return;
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
    if (dlg.open || performance.now() - closed > STILL / 2) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
// The news has been read, however it was closed.
function read() {
  if (dlg.dataset.kind !== 'gone') return;
  dlg.dataset.kind = '';
  dlg.close();
  delete S.jailGone;
  save();
}
dlg.addEventListener('close', () => {
  closed = performance.now();
  read();
});
// Only an answer closes a question. (Some browsers let a second Escape through: it is asked again.)
dlg.addEventListener('cancel', e => dlg.dataset.kind !== 'gone' && e.preventDefault());
// A battle comes first: what was on the screen then is asked, or told, again after it.
on('raid:open', () => {
  if (!dlg.open) return;
  dlg.dataset.kind = '';
  dlg.close();
});
setInterval(refresh, 1000);
