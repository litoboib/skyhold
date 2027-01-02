// The Briarsage's Sleeping Bud (a healer's path, js/pathtables3.js), part of the game's rules
// (docs/PORTING.md). Every third hit of their plain shot plants a bud on a friend. It sleeps until they are
// wounded, then opens and heals them in `ticks` parts, one a second. One bud or flower to a friend,
// whoever planted it; both are gone with whoever falls. Once planted it needs its healer no more.
//
// On a champion: bud { u, left }; bloom { u, amt, ticks, next }: what each part heals, and how many are left.
import { R, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidHealUnit } from './raidheals.js';
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { foesOn, inReach, oneHeal } from './pathheals.js';
import { glimmer } from './crumble.js';

const LEAF = '#8fdc7a';
const rule = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'bud' ? P : null;
};
const bare = (/** @type {any} */ o) => !o.bud && !o.bloom;

/** Champion u plants a bud on friend o, if there is neither bud nor flower. True if it did.
 * @param {any} u @param {any} o */
export function plant(u, o) {
  const P = rule(u);
  if (!P || o.dead || !bare(o)) return false;
  o.bud = { u, left: masteryOf(u.c)?.last ?? P.last };
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 16, t: 0.5, col: LEAF });
  return true;
}
/** The friends champion u can reach who have neither. @param {any} u */
export const unseeded = u => inReach(u).filter(bare);
/** A plain shot of champion u has landed: the third plants a bud on the friend with most monsters on them,
 * then the most hurt; if everybody has one, the oldest still asleep starts anew. @param {any} u */
export function budGrows(u) {
  const P = rule(u);
  if (!P) return;
  u.growth = (u.growth || 0) + 1;
  if (u.growth < P.hits) return;
  u.growth = 0;
  const o = unseeded(u).sort((a, b) => foesOn(b).length - foesOn(a).length)[0];
  if (o) return plant(u, o);
  const old = inReach(u)
    .filter((/** @type {any} */ a) => a.bud?.u === u)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => a.bud.left - b.bud.left)[0];
  if (old) old.bud.left = masteryOf(u.c)?.last ?? P.last;
}
/** Champion o lost health: a bud on them opens. @param {any} o */
export function budOpens(o) {
  const u = o.bud?.u,
    P = u && rule(u);
  if (!P) return;
  o.bud = null;
  const amt = (oneHeal(u) * P.heals[pathRank(u.c) - 1]) / P.ticks;
  o.bloom = { u, amt, ticks: P.ticks, next: R.t + 1 };
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 24, t: 0.6, col: LEAF });
}
/** The flower on champion o ends now: what it had still to give comes at once. @param {any} o */
export function finish(o) {
  const B = o.bloom;
  if (!B) return;
  o.bloom = null;
  if (B.ticks) raidHealUnit(B.u, o, B.amt * B.ticks, true);
  const M = masteryOf(B.u.c);
  if (M?.fruit)
    for (const a of raidAlive())
      if (a !== o && rdist(a, o) <= M.r) raidHealUnit(B.u, a, oneHeal(B.u) * M.fruit, true);
}
/** How many flowers of champion u are open. @param {any} u */
export const openBuds = u => R.units.filter((/** @type {any} */ o) => o.bloom?.u === u).length;
/** Once in every step of a battle. @param {number} dt */
export function budStep(dt) {
  for (const o of R.units) {
    if (o.dead) o.bud = o.bloom = null;
    if (o.bud) {
      if ((o.bud.left -= dt) <= 1e-6) o.bud = null;
      else if (glimmer(dt)) R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 12, t: 0.5, col: LEAF });
    }
    const B = o.bloom;
    if (!B || R.t + 1e-6 < B.next) continue;
    B.next += 1;
    B.ticks--;
    raidHealUnit(B.u, o, B.amt, true);
    if (B.ticks <= 0) finish(o);
  }
}
