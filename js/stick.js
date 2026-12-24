// The on-screen stick, as in Diablo Immortal: put a thumb down on the left half of the town, a
// room or a battle and slide it, and a stick appears under it; your champion walks that way
// (in a battle: the selected champion, or the party's leader while exploring). A plain tap
// still taps. While no thumb is on it, a faint outline of the stick waits at the bottom left
// of each view, so players know it is there.
import { keyScene, raidNudge, stickMarch, stickWalk } from './keys.js';
import { R } from './raid.js';

const STICK = {
  start: 12, // pixels a thumb slides before the stick takes over (less is a tap)
  reach: 50, // pixels from the centre to the stick's rim
  every: 0.2, // seconds between a battle's steps while the stick is held
};
/** @type {{ id: number, scene: string, x: number, y: number, on: boolean, last: number, dir: number[] | null } | null} */
let held = null,
  swallow = false;
/** @type {HTMLElement | null} */
let el = null;

// The views the stick works in: the canvas a thumb lands on must be in one of them.
// (A monster's card lies where the left thumb goes: a tap closes it, a slide is still the stick.)
const VIEWS = '#townwalk canvas, #inside canvas, #raid .rwrap > canvas, #rinfo, #sqv canvas';
function show(x, y, kx, ky) {
  if (!el) {
    el = document.createElement('div');
    el.className = 'stick';
    el.innerHTML = '<i></i>';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  el.hidden = false;
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  /** @type {HTMLElement} */ (el.firstElementChild).style.transform = `translate(${kx}px, ${ky}px)`;
}
function hide() {
  if (el) el.hidden = true;
  homes(false);
}
// The resting outline in each view (the views are rebuilt now and then, so it is put back when
// missing). on: hidden while a thumb works the stick.
const HOSTS = ['#townwalk', '#inside', '#raid .rwrap', '#sqv'];
function homes(on = false) {
  HOSTS.forEach(sel => {
    const h = document.querySelector(sel);
    if (!h) return;
    let r = /** @type {HTMLElement | null} */ (h.querySelector(':scope > .stick-home'));
    if (!r) {
      r = document.createElement('div');
      r.className = 'stick-home';
      r.innerHTML = '<i></i>';
      r.setAttribute('aria-hidden', 'true');
      h.appendChild(r);
    }
    r.hidden = on;
  });
}
setInterval(() => !held && homes(false), 500);
document.addEventListener(
  'pointerdown',
  e => {
    const tg = /** @type {Element} */ (e.target);
    // (A finger's slide ends without a click: the next touch is a new tap, not to be swallowed.)
    swallow = false;
    if (tg.closest?.('#sqv canvas') && !e.isPrimary) return resetStick();
    if (held || !tg.closest || !tg.closest(VIEWS)) return;
    const scene = keyScene();
    if (!scene) return;
    const r = (tg.closest('#raid .rwrap') || tg).getBoundingClientRect();
    if (e.clientX - r.left > r.width / 2) return;
    held = { id: e.pointerId, scene, x: e.clientX, y: e.clientY, on: false, last: 0, dir: null };
  },
  true,
);
document.addEventListener(
  'pointermove',
  e => {
    if (!held || e.pointerId !== held.id) return;
    if (held.scene !== keyScene()) return resetStick();
    const dx = e.clientX - held.x,
      dy = e.clientY - held.y,
      d = Math.hypot(dx, dy);
    if (!held.on) {
      if (d < STICK.start) return;
      held.on = true;
      // Whatever the view began on this touch (a look-around drag, holding on a monster) stops.
      tgCancel(e);
    }
    e.stopPropagation();
    const k = Math.min(d, STICK.reach) / (d || 1);
    homes(true);
    show(held.x, held.y, dx * k, dy * k);
    held.dir = d ? [dx / d, dy / d] : null;
    if (held.scene === 'raid') {
      if (R.ex && !R.auto) {
        stickMarch(d < STICK.start ? null : held.dir, resetStick);
        return;
      }
      if (d < STICK.start) held.dir = null;
      nudge();
    } else stickWalk(held.dir);
  },
  true,
);
// A town's defense: the picked champion is sent a short step that way, again and again.
/** @type {any} */
let sent = null; // the last step's order
function nudge() {
  const now = performance.now() / 1000;
  if (!held?.dir || now - held.last < STICK.every) return;
  held.last = now;
  raidNudge(held.dir[0], held.dir[1]);
  sent = R.sel?.order;
}
// (A steady thumb sends no events, so the step is renewed here, until another order comes. Before the
// defense starts only a moving thumb moves the mark: each step there goes on from the last.)
setInterval(() => {
  if (!held?.on || held.scene !== 'raid' || !R || R.over || R.brief || (R.ex && !R.auto)) return;
  const order = R.sel?.order;
  if (!order || order === sent) nudge();
}, 50);
// The view's own handlers hear that the touch was taken over.
function tgCancel(/** @type {PointerEvent} */ e) {
  const tg = document.elementFromPoint(e.clientX, e.clientY);
  if (tg && tg.closest(VIEWS))
    tg.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId, bubbles: true }));
}
function resetStick() {
  if (held?.scene === 'raid') stickMarch(null);
  if (held?.on) {
    stickWalk(null);
    hide();
  }
  held = null;
}
function end(/** @type {PointerEvent} */ e) {
  // The stick's own cancel (tgCancel) is for the view, not the end of the stick.
  if (!held || e.pointerId !== held.id || !e.isTrusted) return;
  if (held.on) {
    e.stopPropagation();
    swallow = e.type === 'pointerup';
  }
  resetStick();
}
// A browser makes a click only of a tap by the one finger on the screen. While a thumb is on the
// battle's stick, another finger's tap on what can be tapped there counts as one too. (Where the browser does
// send a click as well, it is dropped.)
const BESIDE = '#raid :is(button:not(:disabled), [data-ru], #rinfo)';
/** @type {{ id: number, on: Element } | null} */
let second = null;
let made = { at: -1e9, on: /** @type {Element | null} */ (null) };
document.addEventListener(
  'pointerdown',
  e => {
    const on = held?.scene === 'raid' && e.pointerId !== held.id && e.target;
    second = on instanceof Element && on.closest(BESIDE) ? { id: e.pointerId, on } : null;
  },
  true,
);
// (After the wheel's own handlers, which may already have cast an aimed ability.)
document.addEventListener('pointerup', e => {
  if (second?.id !== e.pointerId) return;
  const b = second.on.closest(BESIDE);
  second = null;
  if (!b || document.elementFromPoint(e.clientX, e.clientY)?.closest(BESIDE) !== b) return;
  made = { at: e.timeStamp, on: b };
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
});
document.addEventListener(
  'click',
  e => {
    if (!e.isTrusted || e.timeStamp - made.at > 500) return;
    if (!(e.target instanceof Element) || e.target.closest(BESIDE) !== made.on) return;
    made.at = -1e9;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
window.addEventListener('blur', resetStick);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetStick();
});
document.addEventListener('pointerup', end, true);
document.addEventListener('pointercancel', end, true);
// A slide on the stick is never also a tap on the map.
document.addEventListener(
  'click',
  e => {
    if (!swallow) return;
    swallow = false;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
