// "They found something": the card with the party's question (js/finds.js). In the field it opens
// by itself, over the battle but not stopping it; in town it is behind the light on the Mist
// button (js/tripview.js). And the three buttons that say how far out the party goes.
import { t } from './text.js';
import { emit, on } from './hooks.js';
import { S } from './core.js';
import { UI, qs, tapRepeats } from './dom.js';
import { HOWFAR } from './findkinds.js';
import { howFar, setFar } from './finds.js';
import { askChoose, askView } from './findask.js';
import { findPic } from './findart.js';
import { miniIsOpen } from './minimap.js';
import { packIsOpen } from './packview.js';
import { raidHide } from './raidcontrol.js';
import { hunted } from './tripgear.js';
import { trip, watching } from './trip.js';

const dlg = /** @type {HTMLDialogElement} */ (document.createElement('dialog'));
dlg.id = 'finddlg';
document.body.appendChild(dlg);
// In the field, once the card is put aside: the way back to it.
const again = document.createElement('button');
again.id = 'findagain';
again.type = 'button';
again.hidden = true;
document.body.appendChild(again);
// aside: the question the player put aside in the field. told: what an answer came to, in town.
let aside = /** @type {any} */ (null),
  told = '',
  back = false; // the card was open in town when a fight put the question away

// (Their second answer is already to walk on.)
const OWNWAY = ['vein', 'traveler', 'stone'];
const face = (/** @type {NonNullable<ReturnType<typeof askView>>} */ v) =>
  `${findPic(v.kind)}<div class="fbody"><h2 id="findt">${v.title}</h2><p>${v.text}</p><div class="fans">${v.answers
    .map(
      a =>
        `<button type="button" data-ans="${a.k}" ${a.off ? 'disabled' : ''}><b>${a.label}</b><small>${a.danger ? `<em>⚠ ${t('find.danger')}</em> ` : ''}${a.sub}</small></button>`,
    )
    .join(
      '',
    )}</div><footer><span class="fwait"><i><i></i></i><small></small></span>${OWNWAY.includes(v.kind) ? '' : `<button type="button" data-ans="leave">${t('find.leave')}</button>`}</footer></div><button type="button" class="fx" data-ans="aside" aria-label="${t('find.later')}" title="${t('find.later')}">✕</button>`;
const outcome = () =>
  `<div class="fbody ftold"><p>${told}</p><footer><button type="button" class="go" data-ans="done">${t('trip.done')}</button></footer></div>`;

// In the field the card comes up where people tap to walk and to strike. So its answers wait a moment,
// and a finger that was down before they could be taken never answers.
const WAIT = 600; // ms
let fresh = false,
  freshT = 0,
  shown = /** @type {any} */ (null); // the question on the card
const early = new Set(); // the fingers that came down too soon
// The last finger to leave the screen: when it did (at), and when the page heard of it (seen).
let lifted = { early: false, at: -Infinity, seen: -Infinity };
// When the answers on screen could first be taken. A busy phone hears of a touch late: what counts
// is when the finger came down (the touch's own time), not when the page got to it.
let readyAt = 0;
addEventListener(
  'pointerdown',
  e => {
    if (fresh || !dlg.open || e.timeStamp < readyAt) early.add(e.pointerId);
    else early.delete(e.pointerId);
  },
  true,
);
addEventListener(
  'pointerup',
  e => (lifted = { early: early.delete(e.pointerId), at: e.timeStamp, seen: performance.now() }),
  true,
);
const tooSoon = (/** @type {Event} */ e) =>
  dlg.classList.contains('field') &&
  (fresh ||
    (lifted.early && Math.min(e.timeStamp - lifted.at, performance.now() - lifted.seen) < 400));

// Draws the card only when what it says has changed, so that no tap is lost.
function paint(/** @type {string} */ html) {
  if (dlg.dataset.html === html) return;
  dlg.dataset.html = html;
  dlg.innerHTML = html;
}
function show(/** @type {boolean} */ field) {
  dlg.setAttribute('aria-labelledby', 'findt');
  dlg.classList.toggle('field', field);
  const ask = trip()?.mist.ask;
  if (field && (!dlg.open || shown !== ask)) {
    fresh = true;
    readyAt = Infinity;
    const turn = ++freshT,
      now = () => {
        if (turn !== freshT) return;
        fresh = false;
        readyAt = performance.now();
        findsDraw();
      };
    // (From when it is on the screen: a slow phone may take a while to draw it.)
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(now, WAIT)));
  }
  shown = ask;
  if (dlg.open) return;
  if (field) dlg.show();
  else dlg.showModal();
}
function hide() {
  if (dlg.open) dlg.close();
  told = '';
  if (dlg.dataset.html) dlg.innerHTML = dlg.dataset.html = '';
}
/** The card, in town (the Mist button, or the trip's page). */
export function openFind() {
  const r = trip();
  if (!r?.mist.ask || watching() || UI.busy) return false;
  told = '';
  draw(r, true);
  return true;
}
// (The potions to choose from lie where the card does.)
const potsOpen = () => !!document.querySelector('[data-pots][aria-expanded="true"]');
function draw(/** @type {any} */ r, open = dlg.open) {
  const v = askView(r),
    field = watching();
  if (told) return;
  if (!v || !open) return hide();
  paint(face(v));
  show(field);
  dlg.classList.toggle('fresh', field && fresh);
  // They fight first: the answers wait (the card itself is put away in the field).
  const fight = hunted(r);
  dlg.classList.toggle('fight', fight);
  for (const b of dlg.querySelectorAll('[data-ans]')) {
    const e = /** @type {HTMLButtonElement} */ (b),
      a = v.answers.find(x => x.k === e.dataset.ans);
    e.disabled = !!a?.off || ((fight || (field && fresh)) && e.dataset.ans !== 'aside');
  }
  qs(dlg, '.fwait i i').style.width = Math.round((100 * v.left) / v.wait) + '%';
  const say = fight ? t('find.fight') : t('find.waits', { n: Math.max(1, Math.ceil(v.left / 60)) }),
    wait = qs(dlg, '.fwait small');
  if (wait.textContent !== say) wait.textContent = say;
}
/** Kept up to date: with the battle's other numbers, and every second in town. */
export function findsDraw() {
  const r = trip(),
    ask = r?.mist.ask,
    field = !!r && watching();
  if (!field) {
    raidHide(again, true);
    aside = null;
    if (dlg.open && dlg.classList.contains('field')) return hide();
    // (Put away while they fight, and back for the answer when it is over.)
    if (r?.mist.held) back ||= dlg.open && !told;
    else if (back) {
      back = false;
      if (openFind()) return;
    }
    if (dlg.open && r) draw(r);
    else if (dlg.open && !told) hide();
    return;
  }
  back = false;
  const clear = !!ask && !hunted(r) && !packIsOpen() && !miniIsOpen() && !potsOpen();
  if (aside !== ask) aside = null;
  raidHide(again, !clear || !aside);
  if (!again.hidden && !again.innerHTML) again.innerHTML = `<b>?</b> ${t('find.again')}`;
  draw(r, clear && !aside);
}
again.onclick = () => {
  aside = null;
  findsDraw();
};
dlg.addEventListener('click', e => {
  const b = /** @type {Element} */ (e.target).closest('[data-ans]'),
    r = trip();
  if (!(b instanceof HTMLButtonElement) || b.disabled) return;
  const k = b.dataset.ans || '';
  if (k === 'done') return hide();
  if (k === 'aside') {
    aside = r?.mist.ask;
    return hide();
  }
  // (A double tap must not strike the vein twice, nor answer what comes after.)
  if (!r || tapRepeats() || tooSoon(e)) return;
  const town = !watching();
  if (!askChoose(r, k)) return draw(r);
  emit('trip:answered'); // (the light on the Mist button goes out at once)
  if (r.mist.ask) return draw(r, true);
  // In the field the battle's own message says what came of it; in town, the card.
  if (town && k !== 'leave') {
    told = r.mist.log[0]?.text || '';
    paint(outcome());
  } else hide();
});
dlg.addEventListener('cancel', () => (told = ''));
on('raid:open', hide);
on('raid:close', () => {
  hide();
  again.hidden = true;
});
on('trip:home', hide);

// ---------- how far out ----------
/** The three buttons; now: which is chosen. A page of its own binds them, or data-far does. */
export const farHtml = (/** @type {string} */ now) =>
  `<div class="farpick" role="group" aria-label="${t('far.label')}">${Object.keys(HOWFAR)
    .map(
      k =>
        `<button type="button" data-far="${k}" aria-pressed="${k === now}">${t('far.' + k)}</button>`,
    )
    .join('')}</div>`;
/** For the trip being planned, with a word on why it starts there, and when the job they took may lie further out. */
export const farPlan = (/** @type {any} */ plan) =>
  farHtml(plan.far) +
  (plan.farWhy ? `<p class="farwhy">${t('far.why.' + plan.farWhy)}</p>` : '') +
  (plan.contract && plan.far === 'near' ? `<p class="tired">${t('far.job')}</p>` : '');
/** The same for the trip under way: on its page, and on the map in the field. */
export const farNow = (/** @type {any} */ r) => farHtml(howFar(r));
export function farTap(/** @type {Event} */ e) {
  const b = /** @type {Element} */ (e.target).closest('[data-far]'),
    r = trip();
  if (!(b instanceof HTMLElement) || !r || !S.trip) return false;
  setFar(r, b.dataset.far || '');
  return true;
}
