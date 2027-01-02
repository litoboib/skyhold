// The Storm Thief's False Name, a Mage's path (js/pathtables.js), part of the game's rules
// (docs/PORTING.md): a name lights up on one monster, lightning strikes it, and the name jumps to
// another, by chance, those not struck yet first; where there is only one, it takes them all. The first
// bolt a monster takes of each casting throws a spark at one beside it (First Contact); a spark goes no further.
//
// On a champion: lit { g, left, at, pow, every, hit }: who bears the name, bolts to come, when the next
// strikes, and who each bolt of this casting struck.
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { RAID } from './dungeons.js';
import { rand } from './core.js';
import { R, rdist } from './raid.js';
import { raidAggro, wider } from './raidfight.js';
import { raidHurtGob } from './raidhits.js';
import { inArea } from './aim.js';
import { dClear } from './delvewalk.js';
import { spellDmg, spellHit } from './pathspells.js';
import { glimmer } from './crumble.js';

const STORM = '#8fe3ff';
const mastery = (/** @type {any} */ u, /** @type {string} */ id) => {
  const M = masteryOf(u.c);
  return M?.id === id ? M : null;
};
const flash = (/** @type {any} */ a, /** @type {any} */ b) =>
  R.fx.push({ k: 'bolt', x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0.25, col: STORM });
/** The monster that bears the name champion u wrote, or undefined. @param {any} u */
export const named = u => (u.lit?.g.dead ? undefined : u.lit?.g);

/** Champion u's name lights up on monster g. @param {any} u @param {any} g
 * @param {{ bolts: number, pow: number, every: number }} N */
export function nameIt(u, g, N) {
  u.lit = { g, left: N.bolts, at: R.t + N.every, pow: N.pow, every: N.every, hit: [] };
}
// Where the name goes next: one not struck yet, else anyone but the last, else the last again.
function seek(/** @type {any} */ u) {
  const L = u.lit,
    may = raidAggro().filter(g => rdist(g, u) <= RAID.shootRange + wider(g) && dClear(u, g)),
    others = may.filter(g => g !== L.g),
    fresh = others.filter(g => !L.hit.includes(g)),
    list = fresh.length ? fresh : others.length ? others : may;
  return list[Math.floor(rand() * list.length)];
}
function spark(/** @type {any} */ u, /** @type {any} */ g) {
  const P = pathOf(u.c)?.passive;
  if (P?.type !== 'spark') return;
  const pow = P.pow[pathRank(u.c) - 1],
    M = mastery(u, 'storm_thief_open_circuit');
  inArea(g, P.r)
    .filter(o => o !== g && o.aggro)
    .sort((a, b) => rdist(a, g) - rdist(b, g))
    .slice(0, M ? 2 : 1)
    .forEach((o, i) => {
      flash(g, o);
      raidHurtGob(o, spellDmg(u, o, pow * (i ? M?.pow || 0 : 1)), u, '');
    });
}
/** Once in every step of a battle. @param {any} u @param {number} dt */
export function nameStep(u, dt) {
  const L = u.lit;
  if (!L) return;
  const gone = (/** @type {any} */ g) => g.dead || !g.aggro || !R.gobs.includes(g);
  if (R.t + 1e-6 < L.at) {
    if (glimmer(dt) && !gone(L.g))
      R.fx.push({ k: 'ring', x: L.g.x, y: L.g.y, r: 18, t: 0.5, col: STORM });
    return;
  }
  if (gone(L.g)) L.g = seek(u);
  if (!L.g) return void (u.lit = null);
  L.at += L.every;
  L.left--;
  const g = L.g,
    M = mastery(u, 'storm_thief_stolen_thunder'),
    // (Only the last of four that all struck the same one.)
    more =
      M && L.hit.length === M.bolts && L.hit.every((/** @type {any} */ o) => o === g) ? M.pow : 0;
  flash(u, g);
  if (spellHit(u, g, L.pow + more)) {
    const first = !L.hit.includes(g);
    L.hit.push(g);
    if (first) spark(u, g);
  }
  L.g = L.left ? seek(u) : null;
  if (!L.g) u.lit = null;
}
