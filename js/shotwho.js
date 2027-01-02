// Whom an Archer's skill is for (`who` in js/pathtables2.js), part of the game's rules (docs/PORTING.md): the best
// of the monsters in reach, or nobody yet. One who acts by themselves waits for that one; a player's
// tap takes it if there is one, and else whoever they were told to attack, or the nearest.
import { PATH_SKILLS } from './pathtables.js';
import { masteryOf, pathSlots, ultimateOf } from './guardpath.js';
import { R, rdist } from './raid.js';
import { raidNearestGob } from './raidmove.js';
import { BLADE_WHO } from './blades.js';
import { gapOf, quarry } from './tightline.js';
import { heelAsks, feathered, settled, stoodFor } from './setheels.js';

/** @typedef {(u: any, K: any, seen: any[]) => any} Who */
/** The one of a list for which `of` is least. @param {any[]} list @param {(g: any) => number} of */
const least = (list, of) =>
  list.reduce((best, g) => (best && of(best) <= of(g) ? best : g), /** @type {any} */ (null));
const loose = (/** @type {any} */ g) => !g.boss && !(g.pin > 0);
// (One that shoots and has its prey in reach stands where it is.)
const walks = (/** @type {any} */ g) => loose(g) && !(g.rng > 0 && gapOf(g) <= g.rng);
/** Whether monster g cannot walk, or only slowly. @param {any} g */
export const held = g => g.pin > 0 || g.drag > 0 || g.slow > 0;
const great = (/** @type {any[]} */ seen) =>
  seen.find(g => g.boss) ||
  least(
    seen.filter(g => g.captain && g.hp / g.max > 0.5),
    g => -g.hp,
  );
const ready = (/** @type {any} */ u, /** @type {string} */ id, secs = 0.05) =>
  !((u.hcd[id] || 0) > secs);
// (While the great shot is on its way the feather is kept for it.)
const aiming = (/** @type {any} */ u) =>
  (R.strikes || []).some((/** @type {any} */ s) => s.u === u && s.steady);

/** @type {Record<string, Who>} */
const WHO = {
  // ---------- Gatekite ----------
  towed: (u, K, seen) =>
    least(
      seen.filter(g => !g.boss && gapOf(g) <= K.auto.r),
      gapOf,
    ) || seen.find(g => g.boss && quarry(g)),
  runner: (u, K, seen) =>
    least(
      seen.filter(g => walks(g) && gapOf(g) >= K.auto.from && gapOf(g) <= (K.auto.to ?? 1e9)),
      gapOf,
    ),
  held: (u, K, seen) =>
    least(seen.filter(held), g => (g.pin > 0 ? 0 : 1)) || seen.find(g => g.boss),
  // ---------- Stillstring ----------
  prey(u, K, seen) {
    const last = ultimateOf(u.c),
      big = last && ready(u, last) ? great(seen) : null;
    // (For the great shot: once the Archer stands firm.)
    if (big) return settled(u, big) ? big : null;
    const soon = pathSlots(u.c).some(
      id => PATH_SKILLS[id].bank === 'flex' && PATH_SKILLS[id].pow && ready(u, id, 2),
    );
    return soon ? seen.find(g => g.boss) || least(seen, g => -g.hp) : null;
  },
  plated: (u, K, seen) =>
    aiming(u) ? null : seen.find(g => feathered(u, g)) || least(seen, g => -g.def),
  hunter: (u, K, seen) =>
    least(
      seen.filter(g => loose(g) && quarry(g) === u && rdist(g, u) <= K.auto.r),
      g => rdist(g, u),
    ),
  weak: (u, K, seen) =>
    aiming(u)
      ? null
      : least(
          seen.filter(g => g.hp / g.max < K.below.at),
          g => g.hp,
        ),
  eyed(u, K, seen) {
    const g = great(seen);
    return g && feathered(u, g) && settled(u, g) ? g : null;
  },
};
/** Whom champion u's skill of row K is for, of the monsters they see in reach; null: nobody now.
 * told: the one the player sent them at. @param {any} u @param {any} K @param {any[]} seen
 * @param {boolean} force @param {any} told */
export const whom = (u, K, seen, force, told) =>
  (force && told) ||
  (WHO[K.who] || BLADE_WHO[K.who])(u, K, seen) ||
  (force ? raidNearestGob(u, seen) : null);

/** Whether one who acts by themselves sets up their stake now: standing firm, but too near for it to
 * count without. @param {any} u @param {any} K */
export function stakeTime(u, K) {
  const g = u.fights;
  if (!g || g.dead || u.stake || settled(u, g)) return false;
  const M = masteryOf(u.c);
  return rdist(u, g) >= K.far && stoodFor(u) >= (M?.still ?? heelAsks(u).still);
}
