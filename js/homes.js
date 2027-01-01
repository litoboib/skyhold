// A home of their own: the six houses round the well in the Inn Quarter
// (docs/proposals/INN_QUARTER.md). The quarter is closed until the first party comes home after all
// 7 days in the Mist, with a page from a lost diary; it opens once and stays open. From then on the
// player chooses a house and who moves in, and the town pays for it (js/homesview.js). Nobody buys
// one by themselves. A home costs nothing a night, and is its people's for as long as they live. A
// husband or wife lives there too, and keeps it after a death. A house with nobody left in it stays
// the town's: it can be given to someone else, and costs nothing more.
//
// Everything is in S.quarter, which is missing while the quarter is closed (as in every old save).
import { t } from './text.js';
import { S, allC } from './core.js';
import { TRIP } from './dungeons.js';
import { worldNow } from './clock.js';
import { dayId, reportTown } from './hold.js';
import { townPay } from './money.js';
import { isOut } from './wildgate.js';
import { isHurt } from './hurt.js';
import { jailed } from './jail.js';

export const HOMES = {
  count: 6,
  price: 1500, // crystals for a house, once, from the town (nobody in town gets them)
  mood: 100, // what the mood of those who live in one moves toward (never worse than the best bed)...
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

// Someone no longer lives in house h. The last one out leaves it to the town.
function leave(/** @type {Home} */ h, /** @type {string} */ name, when = worldNow()) {
  if (!h.who.includes(name)) return;
  h.who = h.who.filter(n => n !== name);
  if (!h.who.length) reportTown(t('homes.empty'), when);
}
/**
 * Someone has died (recordLoss in js/hold.js, before the marriage is struck off). Their husband or
 * wife keeps the home, even if they had not moved in yet; with nobody left it stands empty.
 * @param {Champion} c
 */
export function homeLoss(c) {
  const h = S.quarter?.homes[homeOf(c.name)],
    mate = spouse(c);
  if (!h) return;
  if (mate && !isHome(mate)) h.who.push(mate.name);
  leave(h, c.name);
}
// Newlyweds share the home one of them has; if both have one, the one lived in longest, and the
// other stands empty. Whoever has left town in some other way than by dying is gone from theirs.
function settle(/** @type {number} */ time) {
  const town = new Map(allC().map(c => [c.name, c])),
    homes = (S.quarter?.homes || []).filter(h => !!h).sort((a, b) => a.day - b.day);
  for (const h of homes) for (const n of h.who.slice()) if (!town.has(n)) leave(h, n, time);
  for (const h of homes)
    for (const n of h.who.slice()) {
      const c = town.get(n),
        mate = c && spouse(c);
      if (!mate || h.who.includes(mate.name)) continue;
      h.who.push(mate.name);
      for (const o of homes) if (o !== h) leave(o, mate.name, time);
      reportTown(t('homes.movedIn', { name: mate.name, mate: n }), time);
    }
}

// ---------- the player gives someone a home ----------
/**
 * What it costs the town to give house i (0 to 5) to someone: the price if nobody ever bought it,
 * nothing if it is the town's and stands empty, null if someone lives there or it is not for sale.
 * @param {number} i
 */
export function homeCost(i) {
  const h = S.quarter?.homes[i];
  return h === null ? HOMES.price : h && !h.who.length ? 0 : null;
}
/**
 * Who can be given a home: every champion without one, each with their husband or wife, but not
 * someone in jail alone. (Someone just married to a home owner moves in there within the hour.)
 * @returns {Champion[][]}
 */
export function homeSeekers() {
  const all = allC();
  return all
    .map(c => [c, spouse(c)].filter(x => !!x))
    .filter(
      two =>
        !two.some(isHome) &&
        !two.every(jailed) &&
        !(two[1] && all.indexOf(two[1]) < all.indexOf(two[0])),
    );
}
/**
 * The player gives house i to champion c, whose husband or wife moves in too. The town pays, if the
 * house is not its own yet. False, and nothing is paid, when it cannot be done.
 * @param {number} i @param {Champion} c
 */
export function giveHome(i, c) {
  const homes = S.quarter?.homes,
    cost = homeCost(i),
    who = homeSeekers().find(two => two.includes(c));
  if (!homes || cost === null || !who || !townPay(cost)) return false;
  homes[i] = { who: who.map(x => x.name), day: dayId() };
  reportTown(t(cost ? 'homes.bought' : 'homes.given', { who: homeNames(homes[i].who), n: cost }));
  return true;
}
/** The people of a house in words: 'Aria', 'Aria and Bo'. @param {string[]} who */
export const homeNames = who =>
  who.length > 1 ? t('homes.two', { a: who[0], b: who[1] }) : who[0] || '';

// ---------- every hour (prodHour in js/town.js) ----------
/**
 * An hour in the quarter: newlyweds move in, and those at home eat from the town's pantry (1 food
 * an hour, as a guest at the inn, but no cook is needed).
 */
export function homesHour(time = worldNow()) {
  const q = S.quarter;
  if (!q) return;
  settle(time);
  const eat = allC().filter(c => isHome(c) && (!isOut(c.name) || isHurt(c))).length;
  q.fed = (S.res.food || 0) >= eat;
  if (q.fed) S.res.food -= eat;
}
