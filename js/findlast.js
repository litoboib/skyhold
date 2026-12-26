// What a find leaves with the party for a while (js/findmore.js): the standing stone's gift, and thick
// mist about them. Asked by the rules for fighting, seeing and being hunted; the amounts are in
// js/findkinds.js.
import { FINDS } from './findkinds.js';

/** How much harder everyone hits: 1 as ever, more while the stone's gift lasts. */
export const giftMul = (/** @type {any} */ r) =>
  r?.mist?.gift > r?.t ? 1 + FINDS.stone.harder : 1;
/** Whether they walk in thick mist now. */
export const inThick = (/** @type {any} */ r) => !!r?.mist && r.mist.thick > r.t;
/** How far they see in it, as a share of what they usually do. */
export const sightMul = (/** @type {any} */ r) => (inThick(r) ? FINDS.thick.sight : 1);
/** How many times as often hunters come. */
export const huntMul = (/** @type {any} */ r) => (inThick(r) ? FINDS.thick.hunted : 1);
/** Whether they feel their way round a bank of thick mist with nobody after them: only then does their
 * time run faster (js/trip.js). A fight on the way is fought at the pace of any other. */
export const goingRound = (/** @type {any} */ r) =>
  !!r?.mist?.round && !r.gobs.some((/** @type {any} */ g) => g.aggro && !g.dead);
