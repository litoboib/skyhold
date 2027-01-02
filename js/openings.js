// A Hushsteel's craft (js/pathtables4.js), part of the game's rules (docs/PORTING.md): a monster is open for a
// moment after it has struck one of the party, and for longer once this Assassin has broken its
// cast. Each Hushsteel has openings of their own, and uses each once.
//
// On a monster: open, a Map from the champion to { till, sure } (sure: the blow that uses it is a sure critical).
import { pathOf } from './guardpath.js';
import { R } from './raid.js';
import { glimmer } from './crumble.js';

const COL = '#ffe08a';
const listens = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'beat' ? P : null;
};
/** Champion u's opening on monster g, or null. @param {any} u @param {any} g */
export function openingOf(u, g) {
  const o = g?.open?.get(u);
  return o && !g.dead && R.t < o.till - 1e-6 ? o : null;
}
/** Monster g is open to champion u for `secs` seconds; the later end counts, and a sure critical stays.
 * @param {any} u @param {any} g @param {number} secs @param {boolean} [sure] */
export function openFor(u, g, secs, sure = false) {
  if (!g || g.dead || !listens(u)) return;
  const was = openingOf(u, g);
  (g.open ||= new Map()).set(u, {
    till: Math.max(was?.till || 0, R.t + secs),
    sure: sure || !!was?.sure,
  });
}
/** Champion u has used it. @param {any} u @param {any} g */
export const shutOpening = (u, g) => g.open?.delete(u);
/** Monster g has struck a champion (whether it hurt or not), or a boss's red circle has gone off.
 * @param {any} g */
export function hasStruck(g) {
  for (const u of R.units) {
    const P = !u.dead && listens(u);
    if (P) openFor(u, g, P.last);
  }
}
/** Once in every step of a battle: a ring under those that are open. @param {any} u @param {number} dt */
export function openStep(u, dt) {
  if (!listens(u) || !glimmer(dt)) return;
  for (const g of R.gobs)
    if (openingOf(u, g)) R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.5, col: COL });
}
