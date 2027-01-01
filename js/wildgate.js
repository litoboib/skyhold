// Who is out of the town, who has a job and who is free; the seasons, and how ingredients are found.
// (The Wildgate this file was named for is closed: js/gatehome.js.)
import { t } from './text.js';
import { INGREDIENTS } from './ingredients.js';
import { S, rand } from './core.js';
import { fearful } from './units.js';
import { relV } from './relationships.js';
import { isGuard } from './defenses.js';
import { inJail, jailed } from './jail.js';
import { inBed, isHurt } from './hurt.js';
import { worldNow } from './clock.js';

export const HR = 36e5; // an hour of world time
const SEASON = 168; // hours in one
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
/** The season in hour h of the world. @param {number} h */
export const seasonAt = h => SEASONS[Math.floor(h / SEASON) % 4];
export const seasonNow = () => seasonAt(worldNow() / HR);

// Finds about n ingredients gathered by skill `by` (in `land`, in `season`), weighted by how
// common each is, and puts them in the pantry (S.ing). Returns { key: count } of what was found.
export function ingFind(by, land, season, n) {
  const ok = Object.keys(INGREDIENTS).filter(k => {
      const I = INGREDIENTS[k];
      return (
        I.by === by &&
        (!land || !I.use?.includes('cook')) &&
        (!land || !I.land || I.land === land) &&
        (!I.season || I.season.includes(season))
      );
    }),
    tot = ok.reduce((a, k) => a + INGREDIENTS[k].w, 0),
    got = {};
  if (!ok.length) return got;
  let cnt = Math.floor(n) + (rand() < n % 1 ? 1 : 0);
  while (cnt-- > 0) {
    let x = rand() * tot,
      k = ok[0];
    for (const id of ok)
      if ((x -= INGREDIENTS[id].w) < 0) {
        k = id;
        break;
      }
    got[k] = (got[k] || 0) + 1;
  }
  S.ing = S.ing || {};
  for (const k in got) S.ing[k] = (S.ing[k] || 0) + got[k];
  return got;
}

/** Away from the town, on a trip into the Mist (js/trip.js). @param {string} n */
export const isAway = n => !!S.trip?.team.includes(n);
/**
 * Whether nobody can call on this champion now: they are away, in jail (js/jail.js) or, in a Normal
 * town, in bed after a fall (js/hurt.js). Every list
 * of who is available (work, party, defence, gear, walks, talks, weddings...) asks this.
 * @param {string} n
 */
export const isOut = n => isAway(n) || inJail(n) || inBed(n);
/** Where someone out of the town is. @param {Champion} c */
export const outTxt = c =>
  t(jailed(c) ? 'jail.isIn' : isHurt(c) ? 'hurt.isIn' : 'trip.isOut', { name: c.name });
export const isWorker = n => S.plots.some(p => p && (p.w || []).includes(n));
/**
 * @param {Champion} c
 * @param {Champion} [out] a champion leaving the party (not counted)
 */
export function noParty(c, out) {
  const rv = S.champs.find(o => o !== c && o !== out && relV(c.name, o.name) <= -30);
  return fearful(c)
    ? t('units.afraid', { name: c.name })
    : isOut(c.name)
      ? outTxt(c)
      : rv
        ? t('units.rival', { name: c.name, rival: rv.name })
        : '';
}
/** Whether someone has a job: a guard, a worker or a cook. @param {string} n */
export const hasJob = n => isGuard(n) || isWorker(n) || !!S.lodge?.chefs.includes(n);
/** Who of the reserve is in town with nothing to do. */
export const freeReserve = () => (S.bench || []).filter(c => !hasJob(c.name) && !isOut(c.name));
/**
 * Who can be given a job: anyone in town without one, resting from a trip or in the party too
 * (it waits while they go out or fight: js/posts.js). The reserve comes first.
 */
export const jobEligible = () =>
  (S.bench || []).concat(S.champs).filter(c => !hasJob(c.name) && !isOut(c.name));
