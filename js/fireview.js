// The big attack button under the thumb of a player who leads an Archer, a Mage or a Necromancer:
// held, they shoot the way they faced as the thumb came down, and go on shooting until it lifts, while
// the other thumb walks them with the stick (the rules: js/freeshot.js). Sliding down is still the
// dash (js/slidedash.js). Who fights hand to hand swings the same
// way, and a healer shoots: where the stick is pushed, or else the way they face. A press is not also a tap: the click it sends is dropped here.
import { R } from './raid.js';
import { aimsOwn, presser, raidFire } from './freeshot.js';
import { steerAngle } from './keys.js';
import { raidWheelUnit } from './raidcontrol.js';

const BIG = '#rwheel .rwb.big';
/** @type {number | null} */
let finger = null,
  // Whether a finger's press shot: the click it still sends is not another shot.
  pressed = false;
document.addEventListener(
  'pointerdown',
  e => {
    if (e.button || finger !== null) return;
    if (!(e.target instanceof Element) || !e.target.closest(BIG)) return;
    pressed = false;
    if (!R || raidWheelUnit() !== presser()) return;
    if (!raidFire(true, aimsOwn(presser()) ? undefined : steerAngle())) return;
    finger = e.pointerId;
    pressed = true;
  },
  true,
);
function lift(/** @type {PointerEvent} */ e) {
  if (e.pointerId !== finger) return;
  finger = null;
  if (R) raidFire(false);
}
document.addEventListener('pointerup', lift, true);
document.addEventListener('pointercancel', lift, true);
window.addEventListener('blur', () => {
  finger = null;
  if (R) raidFire(false);
});
// (On the window, so before the wheel's own. A keyboard's or a screen reader's click comes with no
// press before it: that one shoots once, js/raidorders.js.)
window.addEventListener(
  'click',
  e => {
    if (!pressed || !(e.target instanceof Element) || !e.target.closest(BIG)) return;
    pressed = false;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
