// The guild's warning: how dangerous a trip looks for these champions, this far out. It comes from
// measured trips (scripts/tripodds.js), not from the party's own guess before each fight, which
// is poor. The numbers in ODDS are what that script fitted; run it again after a change to fights,
// monsters or trips.
import { RAID, TRIP } from './dungeons.js';
import { bondMul } from './relationships.js';
import { stats } from './units.js';
import { raidBeh } from './tactics.js';

export const ODDS = {
  safe: 0.15, // someone dies on fewer trips than this: "Safe"
  doomed: 0.5, // on more than this, so more likely than not: "They will likely die"
  /** @type {Record<string, number[]>} */
  fit: {
    near: [18.693, -1.858, -3.358, 0.469, -1.245, 0.815, 0.989, -1.048],
    half: [19.457, -1.858, -3.358, 0.469, -1.245, 0.815, 0.989, -1.048],
    far: [20.334, -1.858, -3.358, 0.469, -1.245, 0.815, 0.989, -1.048],
  },
};
/** What the warning looks at. @param {Champion[]} team */
export function tripSigns(team) {
  const us = team.map(c => {
      const s = stats(c),
        beh = raidBeh(c),
        bond = bondMul(c, team);
      return {
        beh,
        hp: s.hp * bond,
        def: s.def,
        hit: (s.atk * bond * RAID.heroDmg) / (RAID.atkCd[beh] || 1.2),
      };
    }),
    sum = (/** @type {(u: any) => number} */ of) => us.reduce((n, u) => n + of(u), 0),
    has = (/** @type {string} */ beh) => Number(us.some(u => u.beh === beh));
  return [
    1,
    Math.log(sum(u => u.hp)),
    Math.log(sum(u => u.hit)),
    sum(u => u.def) / us.length,
    has('healer'),
    has('tank'),
    has('melee'),
    Number(us.length < 3),
  ];
}
/** How likely someone of this team dies on a trip this far out, 0 to 1. */
export function tripRisk(/** @type {Champion[]} */ team, /** @type {string} */ far) {
  const fit = ODDS.fit[far] || ODDS.fit.far,
    n = tripSigns(team).reduce((sum, x, i) => sum + x * (fit[i] || 0), 0);
  return 1 / (1 + Math.exp(-n));
}
/** Whether food for this many days lasts: 'full', 'thin' (hungry, but alive) or 'starve'. */
export function foodLasts(/** @type {number} */ fed) {
  if (fed >= TRIP.days) return 'full';
  return 24 * (TRIP.days - fed) - TRIP.mealAt < Math.ceil(100 / TRIP.hunger) ? 'thin' : 'starve';
}
/** The warning in one word: 'safe', 'risky' or 'doomed' (js/text.js: 'odds.'), and why. With less
 * food than the trip needs it is never safe, whoever goes. */
export function tripOdds(
  /** @type {Champion[]} */ team,
  /** @type {string} */ far,
  fed = TRIP.days,
) {
  const p = tripRisk(team, far),
    food = foodLasts(fed),
    k =
      p > ODDS.doomed || food === 'starve'
        ? 'doomed'
        : p < ODDS.safe && food === 'full'
          ? 'safe'
          : 'risky';
  return { k, p, why: food === 'full' ? k : 'hungry' };
}
