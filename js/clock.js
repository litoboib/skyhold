// The world clock (docs/proposals/THE_MIST.md, section 2). One game day lasts one real hour of
// play, and the world only moves while the game is open: closing it (or putting it away) stops
// the town, the weather and every timer until you come back.
// Game rules read the time here, never from Date.now. World times are kept as ms since 1970 on
// the game's own calendar, so a day, a season or the hour of day work as they always have.
// A wait that was set in real minutes (an injury, a vigil) is kept as long in real play time:
// use playMs() for it.
import { S } from './core.js';

export const CLOCK = {
  speed: 24, // world time runs this many times faster than real time
  gap: 35000, // the most real time (ms) one reading counts; a longer gap means the game was away
};
let last = 0;
/** @type {(() => boolean)[]} */
const holds = [];
/**
 * The whole world stands still while fn says so: pausing a trip in the Mist (js/trip.js) must
 * not let the town get ahead of it, the question about the tax (js/taxview.js) waits for its
 * answer, and a phone held upright shows only the page asking to turn it (js/main.js).
 * @param {() => boolean} fn
 */
export function clockHeld(fn) {
  holds.push(fn);
}
/** The world's time now, in ms on the game's calendar. */
export function worldNow() {
  const real = Date.now();
  if (!S.wt) S.wt = real;
  else if (last && !holds.some(held => held()))
    S.wt += Math.min(Math.max(0, real - last), CLOCK.gap) * CLOCK.speed;
  last = real;
  return S.wt;
}
/** The game was put away (hidden or closed): the world stands still until it is read again. */
export function clockPause() {
  worldNow();
  last = 0;
}
/** For tests and the developer panel: set the world's time. @param {number} t */
export function setWorld(t) {
  S.wt = t;
  last = Date.now();
}
/** World time that lasts this many ms of real play. @param {number} ms */
export const playMs = ms => ms * CLOCK.speed;
/** Whole minutes of real play left until a world time. @param {number} until */
export const playMinLeft = until =>
  Math.ceil(Math.max(0, until - worldNow()) / CLOCK.speed / 60000);
