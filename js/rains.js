// An Archer's falls of arrows (js/pathtables2.js), part of the game's rules (docs/PORTING.md): what the
// second fall on a place does to those the first one hit, which monsters stand where more is about to
// fall, the arrow that goes on to a neighbour, and the moments an Archer who acts by themselves waits for.
//
// What is still to fall is in R.strikes (js/pathspells.js), with rain: when it was shot.
import { PATH_SKILLS } from './pathtables.js';
import { pathOf, pathRank, pathSlots } from './guardpath.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { raidAggro } from './raidfight.js';
import { unblocked } from './raidmove.js';
import { spellHit } from './pathspells.js';
import { held } from './shotwho.js';
import { catches, gapOf } from './tightline.js';
import { likedByBlade } from './blades.js';
import { feathered } from './setheels.js';

const awakeIn = (/** @type {any} */ at, /** @type {number} */ r) =>
  raidAggro().filter(g => g !== at && !g.dead && rdist(g, at) < r);

/** How much more the second fall of a skill of champion u does to those its first one hit. @param {any} u */
export function afterfall(u) {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'afterfall' ? P.pow[pathRank(u.c) - 1] : 0;
}
/** When champion u's next arrows fall where monster g stands (Infinity: none will).
 * @param {any} u @param {any} g */
export const rainOn = (u, g) =>
  (R.strikes || [])
    .filter((/** @type {any} */ s) => s.u === u && s.rain != null && !s.one && rdist(g, s) < s.r)
    .reduce((/** @type {number} */ n, /** @type {any} */ s) => Math.min(n, s.at), Infinity);

// ---------- the basic attack ----------
/** A shot of row K has landed on monster g: what it does to the nearest other one.
 * @param {any} u @param {any} g @param {any} K */
export function goesOn(u, g, K) {
  const [o] = awakeIn(g, K.beside.r).sort((a, b) => rdist(a, g) - rdist(b, g));
  if (!o) return;
  spellHit(u, o, K.beside.pow);
  R.fx.push({ k: 'arrow', x: g.x, y: g.y, x2: o.x, y2: o.y, t: 0.18, n: 1 });
}
// How good monster g is for the shot of row K, 0 for nothing special: the neighbours an arrow can go on to;
// how soon the next arrows fall on it; how near it is to whom it hunts, if the cord would catch it, or
// else how near to the Archer, if that counts; the boss; one that is after the Archer, or has the feather.
/** @type {Record<string, (u: any, g: any, K: any) => number>} */
const GOOD = {
  crowd: (u, g, K) => awakeIn(g, K.beside.r).length,
  rain: (u, g) => Math.max(0, 9 - (rainOn(u, g) - R.t)),
  gap: (u, g, K) =>
    catches(u, g) ? 200 - gapOf(g) : K.short && rdist(u, g) <= K.short.r ? 0.1 : 0,
  boss: (u, g) => (g.boss ? 1 : 0),
  chaser: (u, g, K) =>
    g.tgt === u && rdist(u, g) <= K.walked.r ? 200 - rdist(u, g) : feathered(u, g) ? 1 : 0,
};
/** Whom champion u shoots at by themselves instead of monster foe, if their shot would do nothing special
 * there: one as much the party's business (on the tank, or not) for which it would.
 * @param {any} u @param {any} foe @param {any} tank */
export function ratherShoot(u, foe, tank) {
  const K = PATH_SKILLS[pathSlots(u.c)[0]];
  if (!foe || !K?.likes) return foe;
  const good = (/** @type {any} */ g) => GOOD[K.likes](u, g, K);
  if (good(foe)) return foe;
  let best = foe,
    most = 0;
  // (Most only between those the tank has, or those it has not; one who guards the others may leave the tank's.)
  const apart = (/** @type {any} */ g) => g.tgt !== tank;
  for (const g of unblocked(u, raidAggro())) {
    if (rdist(g, u) > RAID.shootRange || !(apart(g) === apart(foe) || (K.leaves && apart(g))))
      continue;
    const n = good(g);
    if (n > most) [best, most] = [g, n];
  }
  return best;
}

// ---------- the moments for a skill ----------
// Those who count toward `least`.
const count = (/** @type {any} */ A, /** @type {any[]} */ hit) =>
  A.walks ? hit.filter(g => !g.boss && !(g.pin > 0)).length : hit.length;
/** Whether one who acts by themselves uses the skill of row K on these monsters.
 * @param {any} u @param {any} K @param {any[]} hit */
export function timely(u, K, hit) {
  const A = K.auto,
    ripe = (/** @type {any} */ g) => !A.weak || g.hp / g.max < K.below.at;
  if (A.boss && hit.length >= A.boss && hit.some(g => g.boss && ripe(g))) return true;
  if (A.held && hit.some(g => g.pin > 0)) return true;
  if (A.close && hit.some(g => rdist(g, u) <= A.close)) return true;
  return count(A, hit) >= A.least && hit.some(ripe);
}
/** How good a spot with these monsters is for the skill of row K: as many as it takes, and of two with as
 * many the one it likes better. @param {any} u @param {any} K @param {any[]} hit */
export function worthOf(u, K, hit) {
  const { likes } = K.auto;
  if (likes === 'sewn' || likes === 'rear')
    return count(K.auto, hit) + likedByBlade(u, likes, hit) / 10;
  const more = !likes ? [] : hit.filter(likes === 'rain' ? g => rainOn(u, g) < Infinity : held);
  return count(K.auto, hit) + more.length / 10;
}
