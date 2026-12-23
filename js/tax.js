// The tax (docs/proposals/NEXT_DECISIONS.md, section 2). Every champion pays the town 7 crystals
// every 7 days from their own purse; whoever cannot pay on the day dies, like any other death.
//
// Because it kills for good, it never comes as a surprise. Three days before, a champion who is
// short is marked (taxMark). One day before, the game stops and asks (taxAsk; the question is
// js/taxview.js): find them work, or pay what is missing from the town's money (taxHelp). Only the
// player's answer to that question (taxTold) starts the last day, and nobody dies before a full
// day has passed since then: on the world clock, which only moves while the game is open
// (js/clock.js), and in hours the town has really lived, with their wages. If the question comes
// late (a long battle, a party just home) the day of reckoning comes later, never the bill twice.
//
// Whoever is out in the Mist is neither billed nor killed there. What came due meanwhile is owed
// when they are home: they are asked about anew, and have a day.
import { t } from './text.js';
import { ROLE } from './champions.js';
import { RUN, S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { dayId, recordLoss, reportTown } from './hold.js';
import { pays, purse, townGain, townPay } from './money.js';
import { stashAdd } from './inventory.js';
import { griefFor } from './relationships.js';
import { lodgeFix } from './lodge.js';
import { defFix } from './defenses.js';
import { jobFix } from './town.js';
import { isOut } from './wildgate.js';

const HOUR = 36e5,
  DAY = 24 * HOUR;
export const TAX = {
  due: 7, // crystals each time
  every: 7, // days from one bill to the next, and before a newcomer's first
  mark: 3, // days before the bill that a champion who is short is marked
  wage: 4, // what a day's work earns (js/hold.js), for the player to judge by
};

// ---------- what a champion owes ----------
/**
 * The crystals champion c still lacks for their next bill: 0 once it is saved. spend: what they
 * lack if they first paid this much for something else (a bed, a meal), so that nobody spends
 * their tax: taxNeed(c, price) > 0 means they cannot afford it. @param {Champion} c
 */
export const taxNeed = (c, spend = 0) => Math.max(0, TAX.due - Math.max(0, purse(c) - spend));
// When it is over for someone who stays short. Never before a full day after the question.
/** @param {TaxBill} b @param {number} now */
const lastCall = (b, now) => Math.max(b.at, (b.told ?? now) + DAY);
/**
 * For a champion at home whose bill is near (or past) and who is short: what they lack, the world
 * time left (ms), and whether the question has been asked. Otherwise null. @param {Champion} c
 */
export function taxMark(c, now = worldNow()) {
  const b = c.tax,
    need = taxNeed(c);
  if (!b || !need || isOut(c.name) || b.at - now > TAX.mark * DAY) return null;
  return { need, left: Math.max(0, lastCall(b, now) - now), told: b.told !== undefined };
}
/**
 * Who the game must stop and ask about now: everyone at home who is short, from a day before the
 * first of their bills, with those whose bill falls on that same day. Empty while the town has
 * hours to catch up on (after a battle): the wages in them count.
 */
export function taxAsk(now = worldNow()) {
  if (S.hapT && now - S.hapT >= HOUR) return [];
  const short = allC()
    .flatMap(c => (c.tax && c.tax.told === undefined ? [{ c, at: c.tax.at }] : []))
    .filter(x => !isOut(x.c.name) && taxNeed(x.c) > 0)
    .sort((a, b) => a.at - b.at);
  if (!short.length || short[0].at - now > DAY) return [];
  const day = dayId(short[0].at);
  return short.filter(x => x.at - now <= DAY || dayId(x.at) === day).map(x => x.c);
}

// ---------- the player's answer ----------
/**
 * The player has seen the question about these champions and leaves it to them to earn the rest:
 * their last day starts now. @param {Champion[]} list
 */
export function taxTold(list) {
  const now = worldNow(),
    asked = taxAsk(now);
  for (const c of list)
    if (c.tax && asked.includes(c)) Object.assign(c.tax, { told: now, hours: DAY / HOUR });
  save();
}
/**
 * The town pays what champion c lacks, and their bill is settled at once: nothing is left for them
 * to spend on something else. Their own crystals go to the town as always; the town's are gone.
 * Open from the question until the day itself. False when there is nothing to pay, or the town
 * cannot. @param {Champion} c
 */
export function taxHelp(c) {
  const need = taxNeed(c),
    own = TAX.due - need;
  if (!need || !(taxMark(c)?.told || taxAsk().includes(c)) || !townPay(need)) return false;
  pays(c, own);
  townGain(own);
  settle(c);
  reportTown(t('tax.news.helped', { name: c.name, n: need }));
  save();
  return true;
}

// ---------- the hourly count ----------
// This bill is paid. The next comes a week after its date, however late the money was.
/** @param {Champion} c */
function settle(c) {
  if (c.tax) c.tax = { at: c.tax.at + TAX.every * DAY };
}
// Whether what the player was told still counts when they come home. Not after the Mist, nor if
// the bill came due on an expedition out of the Wildgate: they are asked about again, with a day.
/** @param {Champion} c @param {TaxBill} b */
const newStart = (c, b) =>
  !!S.trip?.team.includes(c.name) || (!!S.exp && b.at >= S.exp.start && b.at <= S.exp.end);
/**
 * One hour of the town, once its wages are in (hapTick in js/lodge.js): new bills, payments, and
 * the end for whoever is out of time. @param {number} time the hour, on the world clock
 */
export function taxHour(time) {
  // (No hour of the town passes in a battle, and none may ever count: work pays nothing in it.)
  if (RUN.busy) return;
  /** @type {Champion[]} */
  const lost = [];
  let paid = 0;
  for (const c of allC()) {
    // Someone new (and everyone in a save from before the tax): their first week is free.
    c.tax ||= { at: worldNow() + TAX.every * DAY };
    if (isOut(c.name)) {
      if (newStart(c, c.tax)) c.tax = { at: c.tax.at };
      continue;
    }
    // On the day; or, for someone who was short, as soon as they have it.
    while ((time >= c.tax.at || c.tax.told !== undefined) && pays(c, TAX.due)) {
      paid += TAX.due;
      settle(c);
    }
    const b = c.tax;
    if (b.told === undefined || time <= b.told) continue;
    // (Hours are lost when the town has more than three days to catch up on: hapTick. Then the
    // day may be long over before one of them, with its wages, has been lived.)
    b.hours = (b.hours ?? DAY / HOUR) - 1;
    if (b.hours <= 0 && time >= lastCall(b, time)) lost.push(c);
  }
  if (paid) {
    townGain(paid);
    reportTown(t('tax.news.paid', { n: paid }), time);
  }
  if (lost.length) taxDeaths(lost, time);
}

// ---------- whoever could not pay ----------
// The one place where the tax kills. All of it is in die(): the caller saves.
/** @param {Champion[]} lost @param {number} time */
function taxDeaths(lost, time) {
  for (const c of lost) {
    die(c, { L: 0, tax: 1 });
    reportTown(t('tax.news.died', { name: c.name }), time);
  }
  // Nobody dead keeps a room or a job through the hours still to come.
  lodgeFix();
  defFix();
  jobFix();
  // Until the player has read it (js/taxview.js).
  S.taxGone = (S.taxGone || []).concat(lost.map(c => c.name));
  save();
}
/**
 * A death at home, as any other: they leave the party and the reserve, their name joins the
 * fallen, their partner is alone and their friends grieve, and what they wore stays in the town.
 * (To be die() of js/burial.js, where every death comes together: same arguments, same result.)
 * @param {Champion} c @param {{ L: number, tax?: number }} how
 */
function die(c, how) {
  S.fallen = (S.fallen || []).concat({ n: c.name, r: c.cls || ROLE[c.role], ...how });
  S.champs = S.champs.filter(x => x !== c);
  S.bench = (S.bench || []).filter(x => x !== c);
  recordLoss(c);
  for (const it of Object.values(c.eq || {}).concat(c.inv || []))
    if (it) {
      if (it.saga) it.saga.heir = c.name;
      stashAdd(it);
    }
  return griefFor(c.name, 1);
}
