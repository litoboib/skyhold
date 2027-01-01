// A trip into the Mist, from the step through the portal to the report at home
// (docs/proposals/THE_MIST.md, sections 2, 5 and 6). There is one trip at a time and one state
// behind it: the battle object js/raid.js makes (its `mist` field holds what is the trip's own).
//
// The trip runs on the world clock (js/clock.js), whoever is looking. In the field, each picture
// runs the steps owed since the last one; with the player in town, a timer does (tripTick), using
// the very same battle rules with nothing drawn or heard. So it makes no difference to the party
// whether anyone watches, and closing the game stops the trip like everything else.
import { t } from './text.js';
import { emit, hush } from './hooks.js';
import { TRIP } from './dungeons.js';
import { RUN, S, allC, rand, save } from './core.js';
import { CLOCK, clockHeld, worldNow } from './clock.js';
import { gradeName, stashAdd } from './inventory.js';
import { griefFor } from './relationships.js';
import { bury, fellHow } from './burial.js';
import { quarterTrip } from './homes.js';
import { woke } from './hurt.js';
import { NORMAL, isNormal } from './mode.js';
import { tripPay } from './money.js';
import { runResult } from './combat.js';
import { settleContract } from './contracts.js';
import { backToWork } from './posts.js';
import { wearHome, wearParty } from './wear.js';
import { dispatchHunt } from './mistfoes.js';
import { huntersAt } from './camping.js';
import { goingRound, huntMul } from './findlast.js';
import { hoursOut, nightAt, note, span } from './mist.js';
import { R, raidClose, showBattle, withBattle } from './raid.js';
import { raidStep, raidToast } from './raidfight.js';
import { byItself } from './tripmind.js';
import { openBoxes } from './finds.js';

const DAY = 864e5; // a game day, in world time
/** @type {any} */
let run = null;
// The save the trip belongs to: a new game (or a reset) leaves its trip behind.
let owner = /** @type {Save | null} */ (null);
let unseen = false; // true while its steps run with the player elsewhere

/** The trip under way, or null. */
export const trip = () => (run && !run.over && owner === S ? run : null);
/** Whether the trip is what is on screen. */
export const watching = () => !!run && R === run && !unseen;
// Pausing the field stops the world, so the town cannot get ahead of the party.
clockHeld(() => watching() && !run.over && !run.speed);

// ---------- who can go ----------
/** Game days, or hours, until champion c has rested from their last trip; '' when they have. */
/** @param {Champion} c */
export const restLeft = c => {
  const ms = (c.restUntil || 0) - worldNow();
  return ms > 0 ? span(ms / 36e5) : '';
};
/** Whether champion c is out on the trip. @param {string} name */
export const inMist = name => !!S.trip?.team.includes(name);
/** Why this party cannot step into the Mist now, or ''. */
export function tripWhy(team = S.champs) {
  if (S.trip) return t('trip.why.one');
  const tired = team.filter(c => restLeft(c));
  return tired.length
    ? t('trip.why.rest', { names: tired.map(c => c.name + ' (' + restLeft(c) + ')').join(', ') })
    : '';
}

// ---------- setting out, looking in, going back to the town ----------
/** The party is through the portal. @param {any} r */
export function tripStart(r) {
  run = r;
  owner = S;
  r.mist.at = worldNow();
  r.mist.owed = 0;
  S.trip = { team: r.units.map((/** @type {any} */ u) => u.name) };
  delete S.tripReport;
}
/** A trip read back from the save (js/mistrecovery.js): it carries on where it stood. */
export function tripResume(/** @type {any} */ r) {
  run = r;
  owner = S;
  r.mist.at = worldNow();
  r.speed = 1;
  byItself(r, true);
  S.trip = {
    team: r.units.filter((/** @type {any} */ u) => !u.dead).map((/** @type {any} */ u) => u.name),
  };
}
/** Shows the party in the field; false when a battle is on or nobody is out. */
export function tripLook() {
  if (!trip() || RUN.busy || R) return false;
  showBattle(run);
  return true;
}
/** Back to the town, while the party carries on by itself. */
export function tripLeave() {
  if (!watching() || run.over) return;
  run.speed = 1;
  run.sel = run.pv = null;
  run.packing = false;
  byItself(run, true);
  RUN.busy = false;
  save();
  raidClose();
}

// ---------- the clock ----------
/**
 * Runs the steps the party is owed since the last time. smooth: in the field, where a step is as
 * short as the picture; elsewhere they are all TRIP.step long, and what is left waits.
 */
export function tripRun(smooth = false) {
  const r = run,
    m = r.mist;
  // Paused in the field, or until a death is written down: what is owed waits too.
  if ((watching() && !r.speed) || RUN.hold) return;
  const now = worldNow();
  m.owed = (m.owed || 0) + Math.max(0, now - m.at) / 1000 / CLOCK.speed;
  m.at = now;
  for (let n = 0; n < TRIP.burst && !r.over && !RUN.hold && m.owed > 1e-6; n++) {
    if (!smooth && m.owed < TRIP.step - 1e-6) break;
    const dt = Math.min(TRIP.step, m.owed);
    m.owed -= dt;
    raidStep(dt);
    // Asleep, or on a long way round (js/findmore.js), several steps go by in the time of one, until the
    // moment something wakes them or comes after them.
    for (
      let k = 1;
      k < TRIP.sleepSpeed && (m.sleepUntil || goingRound(r)) && !m.short && !r.over;
      k++
    )
      raidStep(dt);
  }
}
/** The trip's timer (js/main.js), for while the player is not in the field. */
export function tripTick() {
  if (!trip() || watching()) return;
  unseen = true;
  try {
    withBattle(run, () => hush(() => tripRun()));
  } finally {
    unseen = false;
  }
  if (run.over) emit('trip:home');
}

// ---------- ambushes ----------
/** Rolls for an ambush each hour, and sends the hunters when it comes. */
export function tripAmbush(/** @type {any} */ r, /** @type {any[]} */ alive) {
  const m = r.mist,
    A = TRIP.ambush;
  if (!m.short && r.t >= m.rollAt) {
    m.rollAt += m.hour;
    const chance = (nightAt(r) ? A.night : A.day) * (m.sleepUntil ? A.asleep : 1) * huntMul(r);
    // Some time within the hour, with room for the watchtower's warning.
    if (rand() < chance) m.hunt = r.t + 5 + rand() * (m.hour - 10);
  }
  if (r.t < m.hunt) return;
  const count = huntersAt(r, m.hunt);
  m.hunt = m.short ? m.hunt + 14 : 1e9;
  const hunters = dispatchHunt(r, alive, count);
  if (hunters.length) raidToast(t(hunters.length === 2 ? 'raid.mist.hunt2' : 'raid.mist.hunt1'));
}

// ---------- death, and coming home ----------
/**
 * The dead are gone from the town at once, whatever becomes of the trip: their name joins the
 * fallen and their friends grieve. What they wore may still be found when the trip ends.
 */
export function buryFallen(/** @type {any} */ r) {
  const dead = r.units.filter((/** @type {any} */ u) => u.dead && !u.buried);
  if (!dead.length) return;
  const gone = bury(
    dead.map((/** @type {any} */ u) => u.c),
    c =>
      fellHow(
        r,
        dead.find((/** @type {any} */ u) => u.c === c),
      ),
  );
  for (const u of dead) {
    u.buried = true;
    const c = u.c;
    // (Nobody mourns someone who lives, hurt: a Normal town.)
    if (gone.some(d => d.name === c.name))
      r.mist.grief = (r.mist.grief || []).concat(griefFor(c.name, 1)).slice(0, 3);
    else wearHome(r, u);
    // (Someone who starved has already been told of.)
    if (!(u.hunger <= 0)) note(r, t('raid.fell', { name: c.name }));
  }
  save();
}
/** The trip is over (raidFinish): the time is up, or nobody is left. */
export function tripFinish(/** @type {boolean} */ win) {
  const r = run,
    m = r.mist,
    seen = watching();
  r.over = true;
  r.won = win;
  buryFallen(r);
  wearParty(r);
  const contract = settleContract(S, r, win);
  let share = 0;
  // Who is paid: whoever walked home, and in a Normal town those a monster struck down as well
  // (the owner, 1 January 2027); hunger sends home empty-handed (the owner, 31 December 2026).
  const paid = r.units.filter(
    (/** @type {any} */ u) => !u.dead || (NORMAL.purse && !(u.hunger <= 0) && woke([u]).length > 0),
  );
  if (win) {
    m.gear.push(...openBoxes(r));
    share = tripPay(
      m.crystals,
      paid.map((/** @type {any} */ u) => allC().find(c => c.name === u.name) || u.c),
    );
    S.res.wood += m.wood;
    S.res.stone += m.stone;
    S.res.herbs += m.herbs;
    S.res.ore += m.ore;
    m.gear.forEach((/** @type {Item} */ it) => stashAdd(it));
  }
  const names = (/** @type {boolean} */ dead) =>
      r.units
        .filter((/** @type {any} */ u) => !!u.dead === dead)
        .map((/** @type {any} */ u) => u.name),
    home = names(false),
    // (In a Normal town whoever fell out there lives: js/hurt.js.)
    hurt = woke(r.units.filter((/** @type {any} */ u) => u.dead)).map(u => u.name),
    after = runResult(
      win,
      r.units.map((/** @type {any} */ u) => ({ ...u.c, hp: u.dead ? 0 : u.hp })),
      1,
      true,
    );
  // A trip from before trips lasted days asks no rest, as it did when they set out.
  if (!m.short)
    for (const c of allC())
      if (home.includes(c.name) || hurt.includes(c.name))
        c.restUntil = worldNow() + TRIP.rest * DAY;
  // Each new level of the inn asks for trips brought home (js/lodge.js).
  if (win && !m.short) S.tripsHome = (S.tripsHome || 0) + 1;
  // The first party home after all 7 days opens the Inn Quarter (saved with the rest, below).
  const page = quarterTrip(win && home.length > 0, hoursOut(r));
  delete S.trip;
  delete S.mistRun;
  S.last = win ? 'win' : 'loss';
  S.tripReport = {
    win,
    days: Math.min(TRIP.days, Math.ceil(hoursOut(r) / 24)),
    home,
    fallen: isNormal() ? [] : names(true),
    ...(hurt.length ? { hurt } : {}),
    crystals: win ? m.crystals : 0,
    share,
    ...(paid.length > home.length ? { shares: paid.length } : {}),
    wood: win ? m.wood : 0,
    stone: win ? m.stone : 0,
    herbs: win ? m.herbs : 0,
    ore: win ? m.ore : 0,
    gear: win ? m.gear.map(gradeName) : [],
    kills: r.killed,
    rest: m.short ? 0 : TRIP.rest,
    notes: [page, contract, after, ...(m.grief || [])].filter(Boolean),
  };
  if (seen) RUN.busy = false;
  backToWork(home);
  save();
  emit('sound', win ? 'win' : 'lose');
  emit('raid:hud', true);
}
