// A skill's button looks pressed for as long as it is: while a thumb holds it (its reach shows on
// the ground, js/raidcontrol.js; sliding aims it, js/aimview.js), and while it waits for an ally to
// be tapped (Shield Bubble). Only the look: what a press does is in js/raidscreen.js.
import { R } from './raid.js';

const SKILLS = '#rwheel [data-ra], #rwheel [data-rb]';
const keyOf = (/** @type {HTMLElement} */ b) =>
  b.dataset.ra ? 'a' + b.dataset.ra : 'b' + b.dataset.rb;
/** Marks the buttons of wheel `wh` that are held now. (The wheel is drawn anew now and then, under
 * the thumb too: js/raidcontrol.js asks this each time it has looked at it.) @param {ParentNode} wh */
export function heldMark(wh = document) {
  if (!R) return;
  const pick = R.pv?.pick ? 'a' + R.pv.pick : '';
  for (const b of /** @type {NodeListOf<HTMLElement>} */ (wh.querySelectorAll(SKILLS))) {
    const k = keyOf(b);
    b.classList.toggle('held', k === R.hold?.key || k === pick);
  }
}
document.addEventListener(
  'pointerdown',
  e => {
    const b = /** @type {Element} */ (e.target).closest?.(SKILLS);
    // (A second finger on another button does not take the first one's place: it is the one aiming.)
    if (!R || !(b instanceof HTMLElement) || R.hold) return;
    R.hold = { key: keyOf(b), finger: e.pointerId };
    heldMark();
  },
  true,
);
for (const type of ['pointerup', 'pointercancel'])
  document.addEventListener(
    type,
    e => {
      if (!R?.hold || R.hold.finger !== /** @type {PointerEvent} */ (e).pointerId) return;
      R.hold = null;
      // (After the wheel's own handlers: by then it knows whether an ally is being picked.)
      queueMicrotask(heldMark);
    },
    true,
  );
