// The aggro bar: how firmly each monster's attention sits on the one it is after. The player never
// sees it; the party's tank reads it. Every monster keeps a tally of who has angered it how much
// (g.threat: js/raidfight.js; a tank's blows count RAID.tankThreat times) and goes for the highest.
// Here that tally is read as a bar for each monster, and the tank learns from it which monsters it
// has lost, and to whom, and which are about to slip away. Numbers: RAID.aggro in js/dungeons.js.
import { RAID } from './dungeons.js';
import { rdist } from './raid.js';

const A = RAID.aggro;

/** Champion u angers each monster of list by amt more (a tank's skills: RAID.tankDraw). Nobody is
 * made to turn at once: each goes on choosing whoever has angered it most. */
export function drawOn(u, amt, list) {
  for (const g of list) if (!g.dead) g.threat.set(u, (g.threat.get(u) || 0) + amt);
}
/** The awake monsters near enough to mind what tank u does (as far as a Taunt reaches). */
export const inEarshot = (u, aggro) => aggro.filter(g => !g.dead && rdist(g, u) < RAID.tauntR);
/** The aggro bar of monster g: who it is after (on), who comes next, and how full the next one's
 * bar is: 0 nobody else has angered it, 1 they are level and it is about to turn.
 * @returns {{ on: any, next: any, fill: number }} */
export function aggroBar(g) {
  const on = g.tgt && !g.tgt.dead ? g.tgt : null,
    own = (on && g.threat.get(on)) || 0;
  let next = null,
    most = 0;
  g.threat.forEach((v, u) => {
    if (u !== on && !u.dead && !(u.hid > 0) && v > most) {
      most = v;
      next = u;
    }
  });
  return { on, next, fill: !next ? 0 : own ? Math.min(1, most / own) : 1 };
}
// How much a tank wants monster g, less is more (level units, as far as it would have to run): one
// that is after a friend counts by how soon it will hit them, the healer, the champion the player
// leads and anyone badly hurt first; one still on the tank whose bar is filling counts further off.
// Infinity: held firmly, or nothing to be done.
function need(u, g, led) {
  const ally = g.tgt;
  if (g.dead || !ally || ally.dead || ally.clone) return Infinity;
  if (ally.beh === 'tank') {
    if (ally !== u || g.taunt > 0 || aggroBar(g).fill < A.slip) return Infinity;
    return A.slipFar + rdist(u, g) * A.run;
  }
  return (
    Math.max(0, rdist(g, ally) - (g.rng || 22)) +
    rdist(u, g) * A.run -
    (ally.beh === 'healer' ? A.healer : 0) -
    (ally === led ? A.led : 0) -
    (ally.hp / ally.max < RAID.retreatAt ? A.hurt : 0)
  );
}
/** The monster tank u should go for, by the aggro bars: one it has lost to a friend, or one that is
 * slipping; null when it holds them all. It keeps to the one it chose (u.fights) unless another needs
 * it clearly more. led: the champion the player leads, if any.
 * @returns {{ g: any, lost: boolean } | null} */
export function tankFoe(u, enemies, led) {
  let best = /** @type {any} */ (null),
    score = Infinity;
  for (const g of enemies) {
    const n = need(u, g, led) - (g === u.fights ? A.keep : 0);
    if (n < score) {
      best = g;
      score = n;
    }
  }
  return best && { g: best, lost: best.tgt !== u };
}
