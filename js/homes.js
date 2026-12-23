// A home of their own: the six houses round the well in the Inn Quarter
// (docs/proposals/INN_QUARTER.md). The quarter is closed until the first party comes home after all
// 7 days in the Mist, with a page from a lost diary; it opens once and stays open. From then on a
// champion who lives at the inn buys a house by themselves, one evening, once they have saved
// enough; a married couple pays together. A home costs nothing a night. When its owner dies, their
// husband or wife keeps it; with nobody left, it stands empty for the next buyer.
//
// Everything is in S.quarter, which is missing while the quarter is closed (as in every old save).
import { t } from './text.js';
import { S, allC } from './core.js';
import { TRIP } from './dungeons.js';
import { worldNow } from './clock.js';
import { dayId, reportTown } from './hold.js';
import { pays, purse } from './money.js';
import { isOut } from './wildgate.js';

export const HOMES = {
  count: 6,
  price: 60, // crystals, from the buyers' own purses (nobody in town gets them)
  keep: 7, // what each buyer must still have afterwards: their next tax
  hour: 19, // the hour of the evening they buy, once the day's wages are in
  mood: 90, // what the mood of those who live in one moves toward...
  hungry: 40, // ...and while the pantry cannot feed them: as in the stable
};

// ---------- the quarter opens ----------
/** Whether the Inn Quarter is open. */
export const quarterOpen = () => !!S.quarter;
/**
 * A trip is over (tripFinish in js/trip.js), after so many hours out: the first party home after
 * all 7 days brings the page that opens the quarter. Gives the line for their report, or ''. The
 * trip is saved right after it, so the quarter is open in the same save as what they brought.
 * @param {boolean} home whether anyone came home @param {number} hours
 */
export function quarterTrip(home, hours) {
  if (S.quarter || !home || hours < TRIP.days * 24 - 1e-6) return '';
  S.quarter = { day: dayId(), homes: Array(HOMES.count).fill(null) };
  reportTown(t('homes.open', { n: HOMES.count }));
  return t('homes.page', { n: HOMES.count });
}

// ---------- who lives where ----------
/** Which house someone lives in (0 to 5), or -1. @param {string} name */
export const homeOf = name => (S.quarter?.homes || []).findIndex(h => !!h && h.who.includes(name));
/** Whether champion c lives in a home of their own. @param {Champion} c */
export const isHome = c => homeOf(c.name) >= 0;
/**
 * What the mood of a champion at home moves toward, wishes and grief aside; null for everyone else
 * (the inn's rules say, js/lodge.js).
 * @param {Champion} c
 */
export const homeMood = c =>
  !isHome(c) ? null : S.quarter?.fed === false ? HOMES.hungry : HOMES.mood;
/** Where they live, in words; '' for someone with no home. @param {Champion} c */
export function homeText(c) {
  const h = S.quarter?.homes[homeOf(c.name)];
  if (!h) return '';
  const mate = h.who.find(n => n !== c.name);
  return mate ? t('homes.with', { name: mate }) : t('homes.at');
}
/** A champion's husband or wife, if they live. @param {Champion} c */
const spouse = c =>
  c.life?.married ? allC().find(x => x !== c && x.name === c.life?.partner) : undefined;

/**
 * Someone has died (recordLoss in js/hold.js, before the marriage is struck off). Their husband or
 * wife keeps the home, even if they had not moved in yet; with nobody left it stands empty.
 * @param {Champion} c
 */
export function homeLoss(c) {
  const h = S.quarter?.homes[homeOf(c.name)],
    mate = spouse(c);
  if (!h) return;
  h.who = h.who.filter(n => n !== c.name);
  if (mate && !isHome(mate)) h.who.push(mate.name);
  clearOut();
}
// A house with nobody left in it is for sale again.
function clearOut(when = worldNow()) {
  const homes = S.quarter?.homes || [];
  homes.forEach((h, i) => {
    if (!h || h.who.length) return;
    homes[i] = null;
    reportTown(t('homes.empty'), when);
  });
}
// Newlyweds share the home one of them has; if both have one, the first bought, and the other is
// for sale again. Whoever has left town in some other way than by dying is gone from theirs.
function settle(/** @type {number} */ time) {
  const homes = S.quarter?.homes || [],
    town = new Map(allC().map(c => [c.name, c])),
    first = homes.filter(h => !!h).sort((a, b) => a.day - b.day);
  for (const h of first) h.who = h.who.filter(n => town.has(n));
  for (const h of first)
    for (const n of h.who.slice()) {
      const c = town.get(n),
        mate = c && spouse(c);
      if (!mate || h.who.includes(mate.name)) continue;
      for (const o of first) o.who = o.who.filter(x => x !== mate.name);
      h.who.push(mate.name);
      reportTown(t('homes.movedIn', { name: mate.name, mate: n }), time);
    }
  clearOut(time);
}

// ---------- buying one ----------
/**
 * Who would buy a home with champion c: c alone, or c and their husband or wife. None while either
 * is out of town or would have less than their next tax left, or while they have not saved the
 * price together.
 * @param {Champion} c @returns {Champion[]}
 */
export function homeBuyers(c) {
  const mate = spouse(c),
    who = mate ? [c, mate] : [c],
    spare = who.map(x => purse(x) - HOMES.keep);
  return !who.some(x => isHome(x) || isOut(x.name)) &&
    spare.every(n => n >= 0) &&
    spare.reduce((a, n) => a + n, 0) >= HOMES.price
    ? who
    : [];
}
/**
 * Champion c buys the first empty house, together with their husband or wife, each paying half or
 * as much of it as they can. False, and nothing is paid, when they cannot.
 * @param {Champion} c
 */
export function buyHome(c, time = worldNow()) {
  const homes = S.quarter?.homes || [],
    i = homes.indexOf(null),
    [a, b] = homeBuyers(c);
  if (i < 0 || !a) return false;
  const half = b ? Math.floor(HOMES.price / 2) : 0,
    theirs = b
      ? Math.min(purse(b) - HOMES.keep, Math.max(half, HOMES.price - (purse(a) - HOMES.keep)))
      : 0;
  pays(a, HOMES.price - theirs);
  if (b) pays(b, theirs);
  homes[i] = { who: b ? [a.name, b.name] : [a.name], day: dayId(time) };
  reportTown(
    b
      ? t('homes.boughtTwo', { a: a.name, b: b.name, n: HOMES.price })
      : t('homes.bought', { name: a.name, n: HOMES.price }),
    time,
  );
  return true;
}

// ---------- every hour (prodHour in js/town.js) ----------
/**
 * An hour in the quarter: newlyweds move in, those at home eat from the town's pantry (1 food an
 * hour, as a guest at the inn, but no cook is needed), and in the evening whoever has saved enough
 * buys a home, those with the most saved first.
 */
export function homesHour(time = worldNow()) {
  const q = S.quarter;
  if (!q) return;
  settle(time);
  const eat = allC().filter(c => isHome(c) && !isOut(c.name)).length;
  q.fed = (S.res.food || 0) >= eat;
  if (q.fed) S.res.food -= eat;
  if (new Date(time).getHours() !== HOMES.hour) return;
  const saved = (/** @type {Champion} */ c) =>
    homeBuyers(c).reduce((n, x) => n + purse(x) - HOMES.keep, 0);
  // (A couple is in the list twice; the second time they have a home already.)
  for (const c of allC().sort((a, b) => saved(b) - saved(a))) buyHome(c, time);
}
