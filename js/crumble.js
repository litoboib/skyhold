// Crumble, what a Veilweaver has without a button (js/pathtables.js), part of the game's rules
// (docs/PORTING.md): each monster keeps count of the hits this Mage landed on it, and the third one
// bursts. Every hit counts one: a shot, a spell, each part of a spell that strikes twice. What the
// burst itself does counts for nothing, so bursts never set each other off.
//
// On a monster: crumbs, a Map from the champion to 0, 1 or 2 hits (each Veilweaver has a count of their own).
import { PATHS } from './pathtables.js';
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { R, rdist } from './raid.js';
import { raidHurtGob } from './raidhits.js';
import { inArea } from './aim.js';
import { spellDmg } from './pathspells.js';

const ASH = '#c9d2dc';
const rule = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'crumble' ? P : null;
};
/** Whether champion u's next hit on monster g makes it crumble. @param {any} u @param {any} g */
export const cracked = (u, g) => (g.crumbs?.get(u) || 0) >= PATHS.veilweaver.passive.hits - 1;

/** Monster g bursts under champion u's hand, and begins at none again. @param {any} u @param {any} g */
export function crumble(u, g) {
  const P = rule(u);
  if (!P) return;
  g.crumbs?.delete(u);
  const rank = pathRank(u.c) - 1,
    others = inArea(g, P.r)
      .filter(o => o !== g)
      .sort((a, b) => rdist(a, g) - rdist(b, g))
      .slice(0, P.most),
    M = masteryOf(u.c),
    alone = M?.id === 'veilweaver_pale_thread' && !others.length ? M.pow : 0;
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: P.r, t: 0.5, col: ASH });
  raidHurtGob(g, spellDmg(u, g, P.pow[rank] + alone), u, '');
  for (const o of others) raidHurtGob(o, spellDmg(u, o, P.near[rank]), u, '');
}
/** A hit of champion u has landed on monster g. @param {any} u @param {any} g */
export function countHit(u, g) {
  if (!rule(u)) return;
  if (cracked(u, g)) return crumble(u, g);
  (g.crumbs ||= new Map()).set(u, (g.crumbs?.get(u) || 0) + 1);
}
/** Whether a mark that stays on a monster is drawn anew in this step: twice a second. @param {number} dt */
export const glimmer = dt => Math.floor(R.t * 2) !== Math.floor((R.t - dt) * 2);
/** Once in every step of a battle: cracks show on those the next hit makes crumble.
 * @param {any} u @param {number} dt */
export function crackStep(u, dt) {
  if (!rule(u) || !glimmer(dt)) return;
  for (const g of R.gobs)
    if (!g.dead && cracked(u, g)) R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.5, col: ASH });
}
