// The tax (docs/proposals/ECONOMY.md, "The tax, step by step"). Every champion pays the town
// TAX.due crystals every TAX.every days from their own purse. Whoever cannot goes to jail
// (js/jail.js), and whoever is still there a month later is synthesized: gone for good.
//
// Because it ends that way, none of it comes as a surprise. A week before, whoever will not make
// it is marked (taxMark). One day before, the game stops and asks (taxAsk; the question is
// js/taxview.js): find them work, or pay what is missing from the town's money (taxHelp). Only the
// player's answer (taxTold) starts the last day, and nothing happens to anyone before a full day
// has passed since then: on the world clock, which only moves while the game is open
// (js/clock.js), and in hours the town has really lived, with their wages. If the question comes
// late (a long battle, a party just home) the day of reckoning comes later, never the bill twice.
//
// Whoever is away is not billed there. What came due meanwhile is owed when they are home: they
// are asked about anew, and have a day.
import { t } from './text.js';
import { RUN, S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { dayId, reportTown } from './hold.js';
import { pays, purse, townGain, townPay } from './money.js';
import { hasJob, isAway } from './wildgate.js';
import { jailHour, sendToJail } from './jail.js';

const HOUR = 36e5,
  DAY = 24 * HOUR;
export const TAX = {
  due: 1000, // crystals each time
  every: 30, // days from one bill to the next, and before a newcomer's first
  mark: 7, // days before the bill that whoever will not make it is marked
  // What a day's work earns, half of it at each of these hours, to tell who will make it. (Both are
  // set in socialHour, js/hold.js.)
  wage: 60,
  paidAt: [12, 17],
};

// ---------- what a champion owes ----------
/** The crystals champion c still lacks for their next bill. @param {Champion} c */
export const taxNeed = c => (c.tax ? Math.max(0, TAX.due - purse(c)) : 0);
/**
 * What champion c should have put aside by now: a thirtieth of the tax for each day of the month,
 * the one in hand included. So whoever is on pace every evening has it all on the last one.
 * Nobody spends below it. @param {Champion} c
 */
export function taxPace(c, now = worldNow()) {
  if (!c.tax) return 0;
  const gone = TAX.every - Math.floor((c.tax.at - now) / DAY);
  return Math.ceil((TAX.due * Math.min(TAX.every, Math.max(0, gone))) / TAX.every);
}

// ---------- the last day, of a bill (c.tax) or of a term in jail (c.jail) ----------
/** When it is over for someone nobody pays for. Never before a full day after the question. */
export const lastCall = (/** @type {TaxDay} */ b, now = worldNow()) =>
  Math.max(b.at, (b.told ?? now) + DAY);
/**
 * Which of these the game must stop and ask about now: from a day before the first of their dates,
 * with everyone whose date falls on that same day. None while the town has hours to catch up on
 * (after a battle): the wages in them count.
 * @param {{ c: Champion, b: TaxDay | undefined }[]} list @returns {Champion[]}
 */
export function askNow(list, now = worldNow()) {
  if (S.hapT && now - S.hapT >= HOUR) return [];
  const open = list
    .flatMap(({ c, b }) => (b && b.told === undefined ? [{ c, at: b.at }] : []))
    .sort((a, b) => a.at - b.at);
  if (!open.length || open[0].at - now > DAY) return [];
  const day = dayId(open[0].at);
  return open.filter(x => x.at - now <= DAY || dayId(x.at) === day).map(x => x.c);
}
/** The question has been answered: the last day begins. @param {TaxDay} b */
export function answered(b, now = worldNow()) {
  b.told = now;
  b.hours = DAY / HOUR;
}
/** One more hour of the last day; true once it is over. @param {TaxDay} b @param {number} time */
export function runsOut(b, time) {
  if (b.told === undefined || time <= b.told) return false;
  // (Hours are lost when the town has more than three days to catch up on: hapTick. Then the day
  // may be long over before one of them, with its wages, has been lived.)
  b.hours = (b.hours ?? DAY / HOUR) - 1;
  return b.hours <= 0 && time >= lastCall(b, time);
}

// ---------- who is short ----------
/**
 * What champion c lacks for their next bill and will not have earned by then either; 0 when they
 * will make it. (Someone at work is paid every day, and who is behind the pace spends nothing.)
 * @param {Champion} c
 */
export function taxShort(c, now = worldNow()) {
  const need = taxNeed(c);
  if (!need || !c.tax || !hasJob(c.name)) return need;
  let wages = 0;
  for (let h = Math.floor(now / HOUR) + 1; h * HOUR < c.tax.at; h++)
    if (TAX.paidAt.includes(new Date(h * HOUR).getHours())) wages += TAX.wage / TAX.paidAt.length;
  return wages >= need ? 0 : need;
}
/**
 * For a champion at home whose bill is near (or past) and who will not make it: what they lack,
 * the world time left (ms), and whether the question has been asked. Otherwise null.
 * @param {Champion} c
 */
export function taxMark(c, now = worldNow()) {
  const b = c.tax;
  if (!b || isAway(c.name) || b.at - now > TAX.mark * DAY) return null;
  const need = taxShort(c, now);
  if (!need) return null;
  return { need, left: Math.max(0, lastCall(b, now) - now), told: b.told !== undefined };
}
/** Who the game must stop and ask about now: whoever is at home and will not make it. */
export const taxAsk = (now = worldNow()) =>
  askNow(
    allC()
      .filter(c => !isAway(c.name) && taxShort(c, now) > 0)
      .map(c => ({ c, b: c.tax })),
    now,
  );

// ---------- the player's answer ----------
/** Whether the town can pay for champion c now: they are short, at home, and it is the day before
 * their bill or later. (So it can for everyone in a question, in any order.) @param {Champion} c */
export const canHelp = (c, now = worldNow()) =>
  !!c.tax && taxNeed(c) > 0 && !isAway(c.name) && dayId(c.tax.at) <= dayId(now + DAY);
/**
 * The player has seen the question about these champions and leaves it to them to earn the rest.
 * @param {Champion[]} list
 */
export function taxTold(list) {
  const now = worldNow(),
    asked = taxAsk(now);
  for (const c of list) if (c.tax && asked.includes(c)) answered(c.tax, now);
  save();
}
/**
 * The town pays what champion c lacks, and their bill is settled at once: nothing is left for them
 * to spend on something else. Their own crystals go to the town as always; the town's are gone.
 * False when it is not the time, or the town cannot. @param {Champion} c
 */
export function taxHelp(c) {
  const need = taxNeed(c),
    own = TAX.due - need;
  if (!canHelp(c) || !townPay(need)) return false;
  pays(c, own);
  townGain(own);
  settle(c);
  reportTown(t('tax.news.helped', { name: c.name, n: need }));
  save();
  return true;
}

// ---------- the hourly count ----------
/** A month from now is champion c's next bill: they are new here, or out of jail. */
export const firstBill = (/** @type {Champion} */ c) =>
  void (c.tax = { at: worldNow() + TAX.every * DAY });
// This bill is paid. The next comes a month after its date, however late the money was.
/** @param {Champion} c */
function settle(c) {
  if (c.tax) c.tax = { at: c.tax.at + TAX.every * DAY };
}
// Whether what the player was told still counts when they come home. Not after the Mist, nor if
// the bill came due on an expedition out of the Wildgate: they are asked about again, with a day.
/** @param {Champion} c @param {TaxDay} b */
const newStart = (c, b) =>
  !!S.trip?.team.includes(c.name) || (!!S.exp && b.at >= S.exp.start && b.at <= S.exp.end);
/**
 * One hour of the town, once its wages are in (hapTick in js/lodge.js): new bills, payments, and
 * jail for whoever is out of time. @param {number} time the hour, on the world clock
 */
export function taxHour(time) {
  // (No hour of the town passes in a battle, and none may ever count: work pays nothing in it.)
  if (RUN.busy) return;
  /** @type {Champion[]} */
  const short = [];
  let paid = 0;
  for (const c of allC()) {
    if (c.jail) continue;
    // Someone new (and everyone in a save from before the tax): their first month is free.
    if (!c.tax) firstBill(c);
    const b = /** @type {TaxDay} */ (c.tax);
    if (isAway(c.name)) {
      if (newStart(c, b)) c.tax = { at: b.at };
    } else if (time >= b.at && pays(c, TAX.due)) {
      paid += TAX.due;
      settle(c);
    } else if (runsOut(b, time) && taxNeed(c)) short.push(c);
  }
  if (paid) {
    townGain(paid);
    reportTown(t('tax.news.paid', { n: paid }), time);
  }
  if (short.length) sendToJail(short, time);
  jailHour(time);
}
