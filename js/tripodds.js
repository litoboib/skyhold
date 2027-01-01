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
    near: [
      11.722, 0.507, -2.359, 0.128, -0.443, 1.233, 1.464, -0.193, -2.062, 0.153, -1.303, 0.246,
      -0.644,
    ],
    half: [
      13.451, 0.507, -2.359, 0.128, -0.443, 1.233, 1.464, -0.193, -2.062, 0.153, -1.303, 0.246,
      -0.644,
    ],
    far: [
      14.857, 0.507, -2.359, 0.128, -0.443, 1.233, 1.464, -0.193, -2.062, 0.153, -1.303, 0.246,
      -0.644,
    ],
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
  const whole = has('tank') * has('healer') * Number(us.length > 2);
  return [
    1,
    Math.log(sum(u => u.hp)),
    Math.log(sum(u => u.hit)),
    sum(u => u.def) / us.length,
    has('healer'),
    has('tank'),
    has('melee'),
    Number(us.length < 3),
    // The weakest of them: a strong leader does not keep a weak companion alive.
    Math.log(Math.min(...us.map(u => u.hp))),
    Math.min(...us.map(u => u.def)),
    // How far the strongest stands above the weakest: such a party goes where the weak one dies.
    Math.log(Math.max(...us.map(u => u.hp)) / Math.min(...us.map(u => u.hp))),
    // A whole party, a tank, a healer and a third, is worth more than each alone...
    whole,
    // ...and its blows count for more: what they kill soon, the healer need not mend.
    whole * Math.log(sum(u => u.hit)),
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
