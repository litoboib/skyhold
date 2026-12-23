// The tax on screen (its rules are js/tax.js): the mark on a champion who is short, the question a
// day before the bill, which stops the world until it is answered, and word of whoever could not
// pay. Everyone short on one day is in the same question.
import { t } from './text.js';
import { on } from './hooks.js';
import { JOB } from './buildings.js';
import { S, allC, save } from './core.js';
import { clockHeld } from './clock.js';
import { UI } from './dom.js';
import { townMoney } from './money.js';
import { TAX, taxAsk, taxHelp, taxMark, taxNeed, taxTold } from './tax.js';
import { span } from './mist.js';
import { jobTxt, slots } from './town.js';
import { gSlots, isGuard } from './defenses.js';
import { expEligible, isWorker } from './wildgate.js';
import { heroTag, portrait } from './hero.js';
import { IN, inClose } from './interior.js';
import { R } from './raid.js';
import { draw } from './ui.js';

const HOUR = 36e5,
  STILL = 700; // ms the question ignores taps for: one meant for the screen under it must not answer
const esc = x =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// ---------- the mark on a champion ----------
/** On their card: what is missing, and how long they have. @param {Champion} c */
export function taxTag(c) {
  const m = taxMark(c);
  return m
    ? `<span class="ctax" title="${t('tax.title')}">${t('tax.card', { n: m.need, left: span(m.left / HOUR) })}</span>`
    : '';
}
/** On their page; once the question was asked, the town can still pay here. @param {Champion} c */
export function taxLine(c) {
  const m = taxMark(c);
  if (!m) return '';
  return `<div class="ctaxl">${t('tax.page', { n: m.need, left: span(m.left / HOUR) })}${m.told ? helpButton(c, UI.busy) : ''}</div>`;
}
/** @param {Champion} c */
const helpButton = (c, off = false) => {
  const n = taxNeed(c);
  return `<button type="button" data-taxpay="${esc(c.name)}" aria-label="${t('tax.helpFor', { n, name: esc(c.name) })}" ${off || townMoney() < n ? 'disabled' : ''}>${t('tax.help', { n })}</button>`;
};

// ---------- the question, and the news ----------
const dlg = /** @type {HTMLDialogElement} */ (document.createElement('dialog'));
dlg.id = 'taxdlg';
document.body.appendChild(dlg);
// The world waits for the answer.
clockHeld(() => dlg.open);
let openedAt = 0;

/** @param {Champion} c */
const works = c => isWorker(c.name) || isGuard(c.name) || !!S.lodge?.chefs.includes(c.name);
/** @param {Champion} c */
function whoHtml(c) {
  const m = taxMark(c);
  if (!m) return '';
  return `<li>${portrait(c)}<div><b>${heroTag(c)}${esc(c.name)}</b><span>${t('tax.short', { n: m.need, due: TAX.due, left: span(m.left / HOUR) })}</span><small>${works(c) ? jobTxt(c) : t('tax.noWork')}${m.need > TAX.wage ? ' · ' + t('tax.tooMuch') : ''}</small></div>${helpButton(c)}</li>`;
}
/** @param {Champion[]} list */
function askHtml(list) {
  const all = list.reduce((n, c) => n + taxNeed(c), 0);
  return `<header><h2 tabindex="-1" autofocus>${t('tax.title')}</h2><span>${t('tax.town', { n: townMoney() })}</span></header>
  <main><p>${t('tax.about', { n: TAX.due, days: TAX.every })} ${t('tax.wage', { n: TAX.wage })}</p><ul>${list.map(whoHtml).join('')}</ul></main>
  <footer>${list.length > 1 ? `<button type="button" data-tax="all" ${townMoney() < all ? 'disabled' : ''}>${t('tax.helpAll', { n: all })}</button>` : ''}<button type="button" class="go" data-tax="work">${t('tax.findWork')}</button></footer>`;
}
/** @param {string[]} names */
const goneHtml = names =>
  `<header><h2>${t('tax.gone')}</h2></header><main><p>${t('tax.goneNames', { names: names.map(esc).join(', ') })}</p></main><footer><button type="button" class="go" data-tax="read">${t('tax.read')}</button></footer>`;

/** @param {'ask' | 'gone'} kind @param {string} html */
function show(kind, html) {
  dlg.dataset.kind = kind;
  dlg.setAttribute('aria-label', t('tax.title'));
  dlg.innerHTML = html;
  if (dlg.open) return;
  openedAt = performance.now();
  dlg.showModal();
}
// Asks, or tells, as soon as the player is free: not over a battle, nor before they have read what
// a trip brought home.
function refresh() {
  // (Out of sight nothing may read the world clock: that would set it going again.)
  if (document.hidden || dlg.open || UI.busy || R || S.tripReport) return;
  if (S.taxGone?.length) {
    // Nobody goes on standing in a room they are gone from.
    if (IN?.men.some((/** @type {any} */ m) => m.c && !allC().includes(m.c))) inClose();
    return show('gone', goneHtml(S.taxGone));
  }
  const list = taxAsk();
  if (list.length) show('ask', askHtml(list));
}
// To a place with work to give, when someone has none.
/** @param {Champion[]} list */
function toWork(list) {
  if (!list.some(c => expEligible().includes(c))) return;
  if (IN) inClose();
  const i = S.plots.findIndex(
    p => p && JOB[p.k] && p.k !== 'tower' && p.hp > 0 && (p.w || []).length < slots(p),
  );
  UI.view = 'game';
  UI.wk = i;
  UI.wsel = UI.dsel = UI.lsel = null;
  UI.wmsg = UI.dmsg = UI.lmsg = '';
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
  if (act === 'work') {
    taxTold(list);
    dlg.close();
    toWork(list);
  } else if (act === 'read') read();
  else {
    list.forEach(taxHelp);
    goOn();
  }
  draw();
}
// The question stays until everyone in it is paid for, or left to earn it.
function goOn() {
  const list = taxAsk();
  if (list.length) dlg.innerHTML = askHtml(list);
  else dlg.close();
}
document.addEventListener('click', e => {
  const b = /** @type {Element} */ (e.target).closest?.('[data-tax], [data-taxpay]');
  if (!(b instanceof HTMLElement)) return;
  if (dlg.contains(b) && performance.now() - openedAt < STILL) return;
  if (b.dataset.tax) return answer(b.dataset.tax);
  const c = allC().find(x => x.name === b.dataset.taxpay);
  if (c) taxHelp(c);
  if (dlg.contains(b)) goOn();
  draw();
});
// The news has been read, however it was closed.
function read() {
  if (dlg.dataset.kind !== 'gone') return;
  dlg.dataset.kind = '';
  dlg.close();
  delete S.taxGone;
  save();
}
dlg.addEventListener('close', read);
// Only an answer closes the question. (Some browsers let a second Escape through: it is asked
// again.)
dlg.addEventListener('cancel', e => dlg.dataset.kind === 'ask' && e.preventDefault());
on('raid:open', () => dlg.open && dlg.close());
setInterval(refresh, 1000);
