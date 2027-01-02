// A Stillstring's craft (js/pathtables2.js), part of the game's rules (docs/PORTING.md): how long the Archer has
// stood still and whether that settles a shot, the red feather on one monster, and the range stake.
//
// On a champion in a fight: stood { x, y, at, moved }: where they stand, since when, and when they last took a
// step; feather { g, left }; stake { id, left }.
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { PATH_SKILLS } from './pathtables.js';
import { R, rdist } from './raid.js';
import { raidAggro } from './raidfight.js';
import { unblocked } from './raidmove.js';
import { RAID } from './dungeons.js';
import { glimmer } from './crumble.js';

const RED = '#e2483c';
const heels = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'heels' ? P : null;
};
/** Seconds champion u has stood still in this fight. @param {any} u */
export const stoodFor = u => (u.stood ? R.t - u.stood.at : 0);
/** Whether champion u took a step in the last `secs` seconds. @param {any} u @param {number} secs */
export const walked = (u, secs) => !!u.stood && R.t - u.stood.moved <= secs;
/** How long they have to stand still, and how far off a monster has to be. @param {any} u */
export function heelAsks(u) {
  const P = heels(u),
    M = u.stake && masteryOf(u.c);
  return {
    still: M?.still ?? P?.still ?? Infinity,
    far: u.stake ? PATH_SKILLS[u.stake.id].far : P?.far,
  };
}
/** Whether champion u's shot at monster g is a settled one. @param {any} u @param {any} g */
export function settled(u, g) {
  if (!heels(u)) return false;
  const need = heelAsks(u);
  return stoodFor(u) >= need.still - 1e-6 && rdist(u, g) >= need.far;
}
/** Whether champion u, of a path that `roots`, stays where they are though the party's shape has moved on:
 * while a monster they can shoot at is far enough off for a settled shot. @param {any} u @param {any[]} foes */
export const rooted = (u, foes) =>
  !!heels(u)?.roots &&
  unblocked(u, foes).some(g => rdist(u, g) >= heelAsks(u).far && rdist(u, g) < RAID.shootRange);
/** What a settled shot of champion u does more at monster g (0: it is not one). @param {any} u @param {any} g */
export const steadier = (u, g) => (settled(u, g) ? heels(u).pow[pathRank(u.c) - 1] : 0);

/** Whether champion u's feather is on monster g. @param {any} u @param {any} g */
export const feathered = (u, g) => !!g && u.feather?.g === g;
/** A skill of bank `bank` of champion u hits monster g: what the feather adds. It is spent.
 * @param {any} u @param {any} g @param {string} [bank] */
export function plucked(u, g, bank) {
  if (!feathered(u, g) || (bank !== 'flex' && bank !== 'ultimate')) return 0;
  const more = u.feather.pow;
  u.feather = null;
  return more;
}

/** Once in every step of a battle. @param {any} u @param {number} dt */
export function heelStep(u, dt) {
  if (!heels(u)) return;
  const s = (u.stood ||= { x: u.x, y: u.y, at: R.t, moved: -99 });
  if (Math.hypot(u.x - s.x, u.y - s.y) > 0.01)
    Object.assign(s, { x: u.x, y: u.y, at: R.t, moved: R.t });
  // (Standing about before a fight counts for nothing.)
  else if (!raidAggro().length) s.at = R.t;
  if (!u.feather) return;
  u.feather.left -= dt;
  const { g, left } = u.feather;
  if (g.dead || left <= 1e-6) u.feather = null;
  else if (glimmer(dt)) R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.5, col: RED });
}
