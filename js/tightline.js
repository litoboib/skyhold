// A Gatekite's craft (js/pathtables2.js), part of the game's rules (docs/PORTING.md): how near a monster has
// come to whom it hunts, the cord that catches it there, pushing it away from them, and circles of
// arrows round a friend. (No friend is healed or shielded: they only hurt and hold the monsters.)
//
// On a monster: cords, a Map from the champion to when their Tight Line last caught it; ours { u, till }, the
// pin a path's skill holds it with.
import { masteryOf, pathOf, pathRank, pathSlots } from './guardpath.js';
import { R, rdist } from './raid.js';
import { raidAlive, wider } from './raidfight.js';
import { dWalk } from './delvewalk.js';
import { heavy, shove } from './classskills.js';
import { drag } from './pathfight.js';
import { round, spellHit } from './pathspells.js';

const COL = '#8fd0c4';
/** Whom monster g hunts: a living champion, or null. @param {any} g */
export const quarry = g => (g.tgt && !g.tgt.dead && !g.tgt.clone ? g.tgt : null);
/** How far monster g is from whom it hunts (Infinity: nobody). @param {any} g */
export const gapOf = g => (quarry(g) ? rdist(g, quarry(g)) : Infinity);

/** Whether champion u's next shot that lands on monster g catches it with a cord. @param {any} u @param {any} g */
export function catches(u, g) {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'tight' && gapOf(g) <= P.r && R.t - (g.cords?.get(u) ?? -99) >= P.rest - 1e-6;
}
/** A plain shot of champion u has landed on monster g. @param {any} u @param {any} g */
export function cord(u, g) {
  if (g.dead || !catches(u, g)) return;
  const P = pathOf(u.c).passive,
    n = pathRank(u.c) - 1;
  (g.cords ||= new Map()).set(u, R.t);
  spellHit(u, g, P.pow[n]);
  drag(g, P.slow[n], P.last);
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 18, t: 0.5, col: COL });
}

/** Champion u's skill of row K pushes monster g away from whom it hunts. A mastery pushes further, and
 * hits again where something stands in the way. @param {any} u @param {any} g @param {any} K */
export function tow(u, g, K) {
  const from = quarry(g);
  if (!from || g.boss || g.dead) return;
  const M = masteryOf(u.c),
    long = M?.tow ? M : null,
    far = (long || K).tow,
    d = rdist(g, from);
  if (long && d > 0.5) {
    // (Every bit of the way it is going to go: big ones half as far, js/classskills.js.)
    const go = far * (heavy(g) ? 0.5 : 1),
      free = (/** @type {number} */ n) =>
        dWalk(g.x + ((g.x - from.x) / d) * n, g.y + ((g.y - from.y) / d) * n);
    for (let n = 4; n <= go; n += 4)
      if (!free(n)) {
        spellHit(u, g, long.wall);
        break;
      }
  }
  shove(g, from, far);
}
/** Champion u's own pin on monster g ends; another's goes on. @param {any} u @param {any} g */
export function unpin(u, g) {
  if (g.ours?.u === u && g.pin > 0 && g.pin <= g.ours.till - R.t + 0.11) g.pin = 0;
}

/** Round which champion a circle of row K goes, and whom it takes: the one the player aims at, else the
 * one with the most monsters round them. @param {any} u @param {any} K @param {boolean} force
 * @param {any} [way] */
export function roundFriend(u, K, force, way) {
  const friends = raidAlive().filter((/** @type {any} */ o) => !o.clone && rdist(o, u) <= K.reach),
    made = friends.map((/** @type {any} */ o) => ({ at: o, hit: round(o, K.r) }));
  if (way) return made.sort((a, b) => rdist(a.at, way) - rdist(b.at, way))[0] || null;
  const p = made.sort((a, b) => b.hit.length - a.hit.length)[0];
  if (!p?.hit.length) return null;
  if (force) return p;
  const A = K.auto,
    // (One that stands right at a friend is pushed away first, if that is ready.)
    first =
      A.after &&
      pathSlots(u.c).includes(A.after) &&
      !((u.hcd[A.after] || 0) > 0.05) &&
      p.hit.some(g => !g.boss && gapOf(g) <= A.close + wider(g));
  if (first) return null;
  if (A.walks && !p.hit.some(g => !g.boss && !(g.pin > 0))) return null;
  return p.hit.length >= A.least || (A.boss && p.hit.some(g => g.boss)) ? p : null;
}
