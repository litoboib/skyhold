// The fingers (and mouse buttons) on the screen now, for what must not happen under one: a button
// made anew between a finger's coming down and its lifting loses the tap, and heavy work under a
// finger makes the page slow to answer it.
const LIFTED = 60; // ms after the last finger lifted: the page has answered its tap by then
/** The fingers (or mouse buttons) down now. @type {Set<number>} */
const down = new Set();
/** What waits for them to lift. @type {(() => void)[]} */
let waiting = [];
let touched = 0, // when the last one went up, or the page last moved under it
  timer = 0;
function tell() {
  if (down.size) return;
  const all = waiting;
  waiting = [];
  for (const fn of all) fn();
}
const soon = () => {
  clearTimeout(timer);
  if (waiting.length && !down.size) timer = window.setTimeout(tell, LIFTED);
};
const lift = (/** @type {PointerEvent} */ e) => {
  down.delete(e.pointerId);
  touched = performance.now();
  soon();
};
document.addEventListener('pointerdown', e => void down.add(e.pointerId), true);
document.addEventListener('pointerup', lift, true);
document.addEventListener('pointercancel', lift, true);
document.addEventListener('scroll', () => void (touched = performance.now()), true);
// (A mouse button let go outside the window is never heard of here: nothing is down on a page that
// is not the one in use.)
window.addEventListener('blur', () => {
  down.clear();
  soon();
});

/** How many fingers (or mouse buttons) are down. */
export const fingersDown = () => down.size;
/** When the last finger went up or the page last moved under one (ms, as performance.now()). */
export const lastTouch = () => touched;
/**
 * Calls `fn` once no finger is down and the page has answered the tap of the last one: a moment
 * from now if none is down.
 * @param {() => void} fn
 */
export function whenLifted(fn) {
  waiting.push(fn);
  soon();
}
