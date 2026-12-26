// Sliding down on the big attack button: the champion you play dashes the way your other thumb pushes
// the stick (the rules are in js/dash.js; Shift does the same on a keyboard). The dash starts while the
// thumb is still down, once for each press (which began with a swing or a shot, as the thumb landed). Also
// the button's looks: a ring round it fills up until the next dash, and a small arrow under it, which
// glows while they stand in a red circle. The arrow is a button too, for whoever cannot slide: a screen
// reader or the Tab key finds it.
import { t } from './text.js';
import { byId } from './dom.js';
import { DASH, canDash, dashWait, inDanger, steerDash } from './dash.js';
import { R } from './raid.js';
import { raidToast } from './raidfight.js';
import { raidWheelUnit } from './raidcontrol.js';
import { raidHud } from './raidscreen.js';
import { marchOn, steerDir } from './keys.js';

const BIG = '#rwheel .rwb.big';
// How far down the thumb slides: 30 pixels on a phone 390 high, a little less or more on others.
const slideMin = () => Math.min(40, Math.max(27, (30 * innerHeight) / 390));

/** The champion you play dashes, if they can. */
export function dashNow() {
  const u = raidWheelUnit(),
    did = steerDash(u, steerDir());
  if (did === 'no') return;
  if (did === 'dash') marchOn();
  else shake();
  if (did === 'room') raidToast(t('raid.noRoom'));
  raidHud();
}
function shake() {
  const b = document.querySelector(BIG);
  if (!b) return;
  b.classList.remove('nodash');
  void b.getBoundingClientRect(); // (so that a second shake starts afresh)
  b.classList.add('nodash');
}

// The finger on the big button, from where it landed. (Heard on the whole page: a finger that slides
// off the button, or a wheel drawn anew under it, is still the same press.)
/** @type {{ id: number, x: number, y: number } | null} */
let press = null,
  // Whether the last press slid: no click it still sends counts.
  slid = false;
document.addEventListener(
  'pointerdown',
  e => {
    if (e.button || !(e.target instanceof Element) || !e.target.closest(BIG)) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    slid = false;
  },
  true,
);
function slide(/** @type {PointerEvent} */ e) {
  if (!press || e.pointerId !== press.id) return;
  const down = e.clientY - press.y;
  if (down < slideMin() || down < Math.abs(e.clientX - press.x) || !canDash()) return;
  press = null;
  slid = true;
  dashNow();
}
document.addEventListener('pointermove', slide, true);
document.addEventListener(
  'pointerup',
  e => {
    slide(e); // (a quick flick on a slow phone may be told only as it ends)
    if (press?.id === e.pointerId) press = null;
  },
  true,
);
document.addEventListener(
  'pointercancel',
  e => {
    if (press?.id === e.pointerId) press = null;
  },
  true,
);
window.addEventListener('blur', () => (press = null));
// (On the window, so before js/stick.js. A keyboard's or screen reader's click has no detail.)
window.addEventListener(
  'click',
  e => {
    if (!slid || (e.isTrusted && !e.detail)) return;
    if (!(e.target instanceof Element) || !e.target.closest(BIG)) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);

/** The ring and the arrow of the big button (part of raidHud). */
export function dashHud() {
  const wh = document.getElementById('rwheel');
  if (!wh || wh.hidden || !R) return;
  let ring = /** @type {HTMLElement | null} */ (wh.querySelector('.rdash'));
  if (!ring) {
    wh.insertAdjacentHTML(
      'beforeend',
      `<i class="rdash" aria-hidden="true"></i><button id="rdash" aria-label="${t('raid.dash')}" aria-keyshortcuts="Shift"></button>`,
    );
    byId('rdash').onclick = dashNow;
    wh.dataset.dash = '';
    ring = /** @type {HTMLElement} */ (wh.querySelector('.rdash'));
  }
  const u = raidWheelUnit(),
    wait = dashWait(u),
    full = Math.round(100 * (1 - wait / DASH.wait)) + '%',
    look = !R.ex || R.auto ? 'none' : wait > 0 ? 'wait' : 'ready';
  if (wh.dataset.dash !== look) {
    wh.dataset.dash = look;
    byId('rdash').setAttribute('aria-disabled', String(look !== 'ready'));
  }
  const danger = String(!!u && inDanger(u));
  if (wh.dataset.danger !== danger) wh.dataset.danger = danger;
  if (ring.style.getPropertyValue('--full') !== full) ring.style.setProperty('--full', full);
}
