// What a path does in a fight without a button, part of the game's rules (docs/PORTING.md):
// the basic attack of each path, the passives (Stand Fast, Borrowed Time, Soul Reservoir) with the
// masteries that change them, barriers, and who takes which share of a blow. The skills with a button
// are js/pathskills.js; the tables js/pathtables.js; which skills somebody has js/guardpath.js.
//
// On a champion in a fight (u):
//   brace { n, at, primed }     Stand Fast: blows counted, when the last was, seconds it stays primed
//   debt [{ amt, left, from }]  Borrowed Time: wounds still to land, the oldest first
//   bells                       Soul Reservoir: 0 to 3
//   bar, barT                   a barrier: what it still holds, and for how long
//   barBurst                    what that barrier does when a blow breaks it (js/pathspells.js)
//   fort { left, takes, ally, r }   Iron Fortress and its like: for the guardian, and allies in reach
//   firm { left, takes }        an ultimate's own protection
//   refuse { left }             Refuse Death: the first killing blow leaves them at 1 health
//   pact { left, share, room, r }   Death Grip: the share of allies' blows taken on, and how much more
//   chains, lit                 a Hellbinder's pact (js/chains.js), a Storm Thief's name (js/stormname.js)
//   blows, reprise, wins, reckon    every third attack; Reprisal's seconds; Red Reckoning
// On a monster: drag, dragPace (walks slower), cowed, cowedBy, cowedTo (does less to the others),
// marked, markedBy, markedFor (Blood Strike).
import { PATHS, PATH_CAP, PATH_FRONT, PATH_SKILLS } from './pathtables.js';
import { masteryOf, pathOf, pathRank, pathSlots } from './guardpath.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidHurtUnit } from './raidhits.js';
import { angle, skillBlow, turn } from './fightkit.js';
import { inArea } from './aim.js';
import { byHand } from './raidcasts.js';
import { alsoShot, strikeStep, wardBroke } from './pathspells.js';
import { countHit, crackStep } from './crumble.js';
import { chainStep, echo } from './chains.js';
import { nameStep } from './stormname.js';
import { goesOn, rainOn } from './rains.js';
import { cord } from './tightline.js';
import { heelStep, steadier, walked } from './setheels.js';
import { bladed, parried, plainBlade, plainDone } from './blades.js';
import { seamStep } from './seams.js';
import { openStep } from './openings.js';
import { backStep } from './backs.js';
import { budGrows } from './buds.js';
import { candled, mendStep } from './pathheals.js';

/** The path of a champion in a fight (never of a shadow or a risen monster), or null. @param {any} u */
export const walks = u => (u?.clone ? null : pathOf(u?.c));
const passive = (/** @type {any} */ u, /** @type {string} */ type) => {
  const P = walks(u)?.passive;
  return P?.type === type ? P : null;
};
const ranked = (/** @type {any} */ u, /** @type {number[]} */ list) => list[pathRank(u.c) - 1];
const mastery = (/** @type {any} */ u, /** @type {string} */ id) => {
  const m = walks(u) && masteryOf(u.c);
  return m && m.id === id ? m : null;
};
const strikeOf = (/** @type {any} */ u) => (walks(u) ? PATH_SKILLS[pathSlots(u.c)[0]] : null);

// ---------- the basic attack ----------
/** Seconds between champion u's plain blows. @param {any} u */
export const paceOf = u => strikeOf(u)?.every ?? RAID.atkCd[u.beh];
// (A shot from afar may do more by where the monster is, or how the Archer stands.)
function plainPow(/** @type {any} */ u, /** @type {any} */ g, /** @type {any} */ K) {
  if (!g) return K.pow;
  if (bladed(u)) return plainBlade(u, g, K);
  if (K.rained && rainOn(u, g) < Infinity) return K.rained;
  if (K.short && rdist(u, g) <= K.short.r) return K.short.pow;
  const firm = K.pow + steadier(u, g);
  return K.walked && walked(u, K.walked.secs) ? Math.max(K.walked.pow, firm) : firm;
}
/** How many times their attack a plain blow or shot does (at monster g). @param {any} u @param {any} [g] */
export function blowPow(u, g) {
  const K = strikeOf(u);
  if (!K) return 1;
  return (
    plainPow(u, g, K) +
    (u.reprise > 0 ? PATHS.vanguard.masteries.vanguard_reprisal.pow : 0) +
    (u.reckon ? PATHS.revenant.masteries.revenant_red_reckoning.pow : 0)
  );
}
/** Champion u's plain blow or shot has landed on monster g. @param {any} u @param {any} g */
export function blowLanded(u, g) {
  const K = strikeOf(u);
  if (!K) return;
  u.reprise = 0;
  // (Stand Fast goes by where they face.)
  if (!byHand(u)) u.face = angle(u, g);
  const spent = u.reckon;
  u.reckon = false;
  if (K.third) {
    u.blows = (u.blows || 0) + 1;
    if (u.blows >= 3) {
      u.blows = 0;
      if (K.third.slow) drag(g, K.third.slow, K.third.last);
      if (K.third.barrier) {
        const o = raidAlive()
          .filter(a => a !== u)
          .sort((a, b) => rdist(a, u) - rdist(b, u))[0];
        if (o) barrier(o, K.third.barrier, K.third.last, pathSlots(u.c)[0]);
      }
    }
  }
  if (passive(u, 'bells')) ring(u);
  if (K.beside) goesOn(u, g, K);
  cord(u, g);
  plainDone(u, g);
  budGrows(u);
  countHit(u, g);
  echo(u, g);
  const D = passive(u, 'debt');
  if (!D) return;
  const more = g.marked > 0 && g.markedBy === u ? g.markedFor : 0,
    cleared = clearDebt(u, u.max * (D.clear + more)),
    M = mastery(u, 'revenant_red_reckoning');
  if (!M || !cleared || spent) return;
  u.wins = (u.wins || 0) + 1;
  if (u.wins >= M.hits) {
    u.wins = 0;
    u.reckon = true;
  }
}
/** Who else champion u's shot at monster g takes (none but on a path that says so). @param {any} u
 * @param {any} g */
export const shotTakes = (u, g) => alsoShot(u, g, strikeOf(u));
/** How much attention champion u's blows draw, times their class's. @param {any} u */
export const threatOf = u => walks(u)?.threat ?? 1;

// ---------- on a monster ----------
/** Monster g walks slower by the share `by` for `secs` seconds (never a boss).
 * @param {any} g @param {number} by @param {number} secs */
export function drag(g, by, secs) {
  if (g.boss || g.dead) return;
  if (g.drag > 0 && g.dragPace < 1 - by) return; // (a stronger one goes on)
  g.drag = secs;
  g.dragPace = 1 - by;
}

// ---------- bells ----------
/** A bell for champion u, if there is room for it. @param {any} u */
export function ring(u, n = 1) {
  u.bells = Math.min(PATHS.gravewarden.passive.most, (u.bells || 0) + n);
}

// ---------- barriers ----------
/** Champion o gets a barrier of this share of their health; the stronger of two stays. burst: what it
 * does when a blow (never time) breaks it: a strike of pow by u on the monsters within r.
 * @param {any} o @param {number} share @param {number} secs @param {string} by the skill it is of
 * @param {{ u: any, pow: number, r: number, answer?: number, cast?: any } | null} [burst] */
export function barrier(o, share, secs, by, burst = null) {
  const amt = Math.min(share, PATH_CAP.barrier) * o.max;
  if (o.dead || (o.bar || 0) > amt) return;
  o.bar = amt;
  o.barBy = by;
  o.barBurst = burst;
  o.barT = secs;
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 22, t: 0.5, col: '#9fc4ff' });
}
/** What of a blow of d is left after champion u's barrier. @param {any} u @param {number} d */
export function soaked(u, d) {
  const by = Math.min(u.bar || 0, d);
  if (by) u.bar -= by;
  if (by && !(u.bar > 0)) wardBroke(u);
  return d - by;
}

// ---------- the share of a blow they take ----------
/** The share of a blow of monster `from` that champion u takes, by every path in the fight; it counts
 * the blow for Stand Fast. Ask once for each blow. @param {any} u @param {any} from */
export function pathTakes(u, from) {
  let m = walks(u)?.takes ?? 1;
  if (u.fort) m *= u.fort.takes;
  if (u.firm) m *= u.firm.takes;
  // (Of several fortresses only the best counts.)
  let best = 1;
  for (const w of R.units)
    if (w !== u && !w.dead && w.fort?.ally && rdist(w, u) <= w.fort.r)
      best = Math.min(best, w.fort.ally);
  m *= best * candled(u);
  if (from?.cowed > 0 && from.cowedBy !== u) m *= from.cowedTo;
  m *= braced(u, from) * parried(u, from);
  // (Never below the cap, for all that paths give together.)
  return Math.max(PATH_CAP.takes, m);
}
function braced(/** @type {any} */ u, /** @type {any} */ from) {
  const P = passive(u, 'brace');
  if (!P || !from || Math.abs(turn(u.face || 0, angle(u, from))) > PATH_FRONT / 2) return 1;
  const b = (u.brace ||= { n: 0, at: -99, primed: 0 });
  if (b.primed > 0) {
    Object.assign(b, { n: 0, at: R.t, primed: 0 });
    const M = mastery(u, 'vanguard_reprisal');
    if (M) u.reprise = M.last;
    return 1 - ranked(u, P.less);
  }
  if (R.t - b.at < P.gap) return 1;
  b.n = R.t - b.at > P.quiet ? 1 : b.n + 1;
  b.at = R.t;
  if (b.n >= P.hits) b.primed = P.last;
  return 1;
}

// ---------- wounds that land later ----------
const owe = (/** @type {any} */ u, /** @type {number} */ amt, /** @type {any} */ from) => {
  const P = PATHS.revenant.passive;
  // (Who struck it: for the memorial, js/burial.js.)
  (u.debt ||= []).push({
    amt,
    left: mastery(u, 'revenant_long_fuse')?.last ?? P.last,
    from: from?.k && { k: from.k },
  });
};
/** What of a blow of d reaches champion u's health now: a Revenant's share lands later, and one with
 * a pact close by takes on a part of an ally's. @param {any} u @param {number} d @param {any} from */
export function landsNow(u, d, from) {
  if (!(d > 0)) return d;
  const P = passive(u, 'debt');
  if (P) {
    const later = d * ranked(u, P.delay);
    owe(u, later, from);
    return d - later;
  }
  const w = u.clone
    ? null
    : R.units.find(
        (/** @type {any} */ o) =>
          o !== u && !o.dead && o.pact && o.pact.room > 0 && rdist(o, u) <= o.pact.r,
      );
  if (!w) return d;
  const on = Math.min(d * w.pact.share, w.pact.room);
  w.pact.room -= on;
  owe(w, on, from);
  return d - on;
}
/** All that is still to land on champion u. @param {any} u */
export const debtOf = u =>
  (u.debt || []).reduce((/** @type {number} */ n, /** @type {any} */ x) => n + x.amt, 0);
/** Clears up to amt of it, the oldest first. Returns how much was cleared.
 * @param {any} u @param {number} amt */
export function clearDebt(u, amt) {
  let left = amt;
  for (const x of u.debt || []) {
    const by = Math.min(x.amt, left);
    x.amt -= by;
    left -= by;
  }
  if (u.debt) u.debt = u.debt.filter((/** @type {any} */ x) => x.amt > 1e-9);
  return amt - left;
}

/** Champion u's health is gone: whether Refuse Death holds them at 1 health, this once. It never gives
 * health back: `had` is what they had before. @param {any} u @param {number} had */
export function refuses(u, had) {
  if (!u.refuse) return false;
  u.refuse = null;
  u.hp = Math.min(1, had);
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 26, t: 0.6, col: '#ff7a86' });
  return true;
}

// ---------- step by step ----------
const runs = (/** @type {any} */ o, /** @type {string} */ k, /** @type {number} */ dt) => {
  if (o[k] > 0) o[k] = Math.max(0, o[k] - dt);
};
/** Once in every step of a battle. @param {number} dt */
export function pathStep(dt) {
  if (!R.units.some(walks)) return;
  for (const g of R.gobs) for (const k of ['drag', 'cowed', 'marked']) runs(g, k, dt);
  for (const u of R.units) {
    if (u.dead) {
      u.fort = u.pact = u.firm = u.refuse = u.chains = u.lit = null;
      u.stake = u.feather = u.seam = u.parry = u.hook = null;
      continue;
    }
    chainStep(u, dt);
    nameStep(u, dt);
    crackStep(u, dt);
    heelStep(u, dt);
    seamStep(u, dt);
    openStep(u, dt);
    backStep(u, dt);
    for (const k of ['barT', 'reprise']) runs(u, k, dt);
    if (!u.barT) u.bar = 0;
    for (const k of ['fort', 'firm', 'pact', 'refuse', 'stake', 'parry'])
      if (u[k] && (u[k].left -= dt) <= 1e-6) u[k] = null;
    if (u.brace?.primed > 0) {
      runs(u.brace, 'primed', dt);
      if (!u.brace.primed) u.brace.n = 0;
    }
    if (!u.debt?.length) continue;
    for (const x of u.debt) x.left -= dt;
    const due = u.debt.filter((/** @type {any} */ x) => x.left <= 1e-6);
    u.debt = u.debt.filter((/** @type {any} */ x) => x.left > 1e-6);
    for (const x of due) raidHurtUnit(u, x.amt, x.from, 'debt');
  }
  for (const x of (R.tolls || []).filter((/** @type {any} */ x) => R.t >= x.at)) {
    for (const g of inArea(x, x.r)) skillBlow(x.u, g, x.pow, '');
    R.fx.push({ k: 'ring', x: x.x, y: x.y, r: x.r, t: 0.5, col: '#b9a8ff' });
  }
  mendStep(dt);
  strikeStep();
  if (R.tolls?.length) R.tolls = R.tolls.filter((/** @type {any} */ x) => R.t < x.at);
}
