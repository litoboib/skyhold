// The tax (docs/proposals/ECONOMY.md, "The tax, step by step"). Every champion pays the town
// TAX.due crystals every TAX.every days from their own purse. Whoever cannot goes to jail
// (js/jail.js) for a month, and then works off what is missing before any new bill.
//
// None of it comes as a surprise. A week before, whoever will not make
// it is marked (taxMark). One day before, the game stops and asks (taxAsk; the question is
// js/taxview.js): find them work, or pay what is missing from the town's money (taxHelp). Only the
// player's answer (taxTold) starts the last day, and nothing happens to anyone before a full day
// has passed since then: on the world clock, which only moves while the game is open
// (js/clock.js), and in hours the town has really lived, with their wages. If the question comes
// late (a long battle, a party just home) the day of reckoning comes later, never the bill twice.
//
// Whoever is away is not billed there. What came due meanwhile is owed when they are home: they
// are asked about anew, and have a day. The same goes for whoever is hurt (a Normal town, js/hurt.js).
import { t } from './text.js';
import { RUN, S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { PAY } from './economy.js';
import { dayId, reportTown } from './hold.js';
import { pays, purse, townGain, townPay } from './money.js';
import { hasJob, isAway } from './wildgate.js';
import { jailHour, sendToJail } from './jail.js';
import { isHurt } from './hurt.js';
import { NORMAL } from './mode.js';

const HOUR = 36e5,
  DAY = 24 * HOUR;
export const TAX = {
  due: 1000, // crystals each time
  every: 30, // days from one bill to the next, and before a newcomer's first
  mark: 7, // days before the bill that whoever will not make it is marked
  // What a day's work earns and at which hours (js/economy.js), to tell who will make it.
  wage: PAY.day,
  paidAt: PAY.at,
};

// Whether champion c is asked for nothing now: away, or in bed after a fall.
const billWaits = (/** @type {Champion} */ c) => isAway(c.name) || (NORMAL.tax && isHurt(c));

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

// ---------- the last day of a bill ----------
/** When they go to jail if nobody pays. Never before a full day after the question. */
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
  // hapTick runs on the town's own hourly cadence, which may be partway
  // through a clock hour. The billing tick pays wages before collecting tax.
  const last = S.hapT && S.hapT <= now && now - S.hapT < HOUR ? S.hapT : now;
  const well = c.life?.illUntil ?? 0;
  let wages = 0;
  for (let time = last; time < c.tax.at; time += HOUR) {
    const tick = time + HOUR;
    if (tick >= well && TAX.paidAt.includes(new Date(tick).getHours()))
      wages += TAX.wage / TAX.paidAt.length;
  }
  return wages >= need ? 0 : need;
}
/**
 * For a champion at home whose bill is near (or past) and who will not make it: what they lack,
 * the world time left (ms), and whether the question has been asked. Otherwise null.
 * @param {Champion} c
 */
export function taxMark(c, now = worldNow()) {
  const b = c.tax;
  if (!b || billWaits(c) || b.at - now > TAX.mark * DAY) return null;
  const need = taxShort(c, now);
  if (!need) return null;
  return { need, left: Math.max(0, lastCall(b, now) - now), told: b.told !== undefined };
}
/** Who the game must stop and ask about now: whoever is at home and will not make it. */
export const taxAsk = (now = worldNow()) =>
  askNow(
    allC()
      .filter(c => !billWaits(c) && taxShort(c, now) > 0)
      .map(c => ({ c, b: c.tax })),
    now,
  );

// ---------- the player's answer ----------
/** Whether the town can pay for champion c now: they are short, at home, and it is the day before
 * their bill or later. (So it can for everyone in a question, in any order.) @param {Champion} c */
export const canHelp = (c, now = worldNow()) =>
  !!c.tax && taxNeed(c) > 0 && !billWaits(c) && dayId(c.tax.at) <= dayId(now + DAY);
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
/** A month from now is champion c's next bill: they are new here, or have paid off a debt. */
export const firstBill = (/** @type {Champion} */ c, time = worldNow()) =>
  void (c.tax = { at: time + TAX.every * DAY });
// This bill is paid. The next comes a month after its date, however late the money was.
/** @param {Champion} c */
function settle(c) {
  if (c.tax) c.tax = { at: c.tax.at + TAX.every * DAY };
}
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
    // (In jail, or working off what they could not pay: no new bill until that is done.)
    if (c.jail || c.owes) continue;
    // Someone new (and everyone in a save from before the tax): their first month is free.
    if (!c.tax) firstBill(c);
    const b = /** @type {TaxDay} */ (c.tax);
    if (billWaits(c)) {
      // What the player was told before counts no more: they are asked again at home, with a day.
      c.tax = { at: b.at };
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
