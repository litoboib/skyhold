// What a healer's paths do for friends, part of the game's rules (docs/PORTING.md): the skills of a path whose
// row says `mend` (js/pathtables.js), cast like the others (js/pathskills.js), and the Sun Cantor's Held
// Note. Every heal here is a healer's own (CLAUDE.md, "No healing in combat") and has a limit: it is
// counted in a healer's plain heal, which goes by the healer's strength (oneHeal).
//
// A row's mend, and what goes with it:
//   'one'     heals one friend by `heal`, and the path's passive comes with it. Who: of a friend about to
//             be struck by a great blow and the most hurt one, the one who needs it more.
//   'cure'    takes one ailment off a friend, and heals them by `heal` if there was one.
//   'circle'  a circle of `r` where friends take `takes` of each blow, for `last` seconds.
//   'march'   the whole party walks `faster`, and only `slows` of what slows them holds, for `last` seconds.
//             (buds: plants one there too.)
//   'row'     heals by `heal` the healer and all in a strip, `wide` to each side, as far as the friend.
//   'graft'   plants a bud (js/buds.js) on everybody who has neither bud nor flower.
//   'peal'    heals everybody living in `times` parts of `heal`, one each `every` seconds; the first
//             brings the passive to all of them. thorns: each part also strikes the monsters in an arc
//             before the healer, { pow, r, arc }.
//
// On a champion: march { left, faster, slows }. In the battle: R.candles { x, y, r, takes, left },
// R.peals { u, left, next, K, id }.
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { emit } from './hooks.js';
import { raidAggro, raidAlive, wider } from './raidfight.js';
import { angle, dangerSpots, spotOn, turn } from './fightkit.js';
import { budStep, finish, plant, unseeded } from './buds.js';
import { heartBeats, redStep } from './reddoctor.js';
import { spellHit } from './pathspells.js';
import { ailing, cleanse } from './classskills.js';
import { aimedAt, inArea } from './aim.js';
import { neediest, raidHealUnit } from './raidheals.js';
import { masteryOf, pathOf, pathRank, ultimateOf } from './guardpath.js';
import { barrier } from './pathfight.js';

const SUN = '#ffe08a';
/** What one plain heal of champion u gives (Mending Light's). @param {any} u */
export const oneHeal = u => RAID.healBase + u.atk * RAID.healAtk;
/** The healing spells champion u has beside a path: all their own on none; on one Choir of Dawn, until
 * the path's ultimate takes its place. @param {any} u @returns {string[]} */
export const healsOf = u =>
  pathOf(u.c) ? (ultimateOf(u.c) ? [] : ['chorus']) : u.c.heals || ['mend'];
const reach = RAID.healRange;
const share = (/** @type {any} */ o) => o.hp / o.max;
export const inReach = (/** @type {any} */ u) =>
  raidAlive()
    .filter(o => rdist(o, u) < reach)
    .sort(neediest);
// Whether a great blow (a red circle) comes down on friend o within a second.
const doomed = (/** @type {any} */ o) =>
  !!spotOn(
    o,
    dangerSpots().filter(z => z.end - R.t <= 1),
  );
// The awake monsters that can strike friend o from where they stand.
export const foesOn = (/** @type {any} */ o) =>
  raidAggro().filter(g => g.tgt === o && rdist(g, o) <= (g.rng || RAID.hand) + wider(g));
const ring = (/** @type {any} */ o, /** @type {number} */ r, t = 0.5) =>
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r, t, col: SUN });

// ---------- Held Note ----------
const shelters = (/** @type {any} */ u) => pathOf(u.c)?.passive.type === 'note';
/** Champion u's note holds round friend o: a barrier that strikes back if a blow breaks it. cast: one
 * object for all the notes of one casting. @param {any} u @param {any} o @param {string} id @param {any} cast */
function holdNote(u, o, id, cast) {
  const P = pathOf(u.c)?.passive;
  if (P?.type !== 'note') return;
  const M = masteryOf(u.c);
  barrier(o, (oneHeal(u) * P.holds[pathRank(u.c) - 1]) / o.max, M?.last ?? P.last, id, {
    ...{ u, pow: P.pow, r: P.r },
    ...(M?.heal && { answer: M.heal, cast }),
  });
}
/** A blow broke a note: with Answering Choir the weakest friend is healed, once for each casting.
 * @param {any} B what the barrier was to do (barBurst) */
export function noteAnswers(B) {
  if (!B.answer || B.cast.answered || B.u.dead) return;
  const o = raidAlive().sort(neediest)[0];
  if (!o) return;
  B.cast.answered = true;
  raidHealUnit(B.u, o, oneHeal(B.u) * B.answer);
}

// ---------- the skills ----------
// Champion u and the friends in the strip of row K from them to friend o.
const inRow = (/** @type {any} */ u, /** @type {any} */ o, /** @type {any} */ K) => {
  const long = rdist(u, o) || 1,
    x = (o.x - u.x) / long,
    y = (o.y - u.y) / long;
  return raidAlive().filter(a => {
    const on = (a.x - u.x) * x + (a.y - u.y) * y;
    return (
      a === u || (on > 0 && on <= long + 1 && Math.abs((a.y - u.y) * x - (a.x - u.x) * y) <= K.wide)
    );
  });
};
/** Whom each kind is for, used now; null: nobody. By themselves (not force) only when it is worth it.
 * @type {Record<string, (u: any, K: any, force: boolean) => any>} */
const FOR = {
  one(u, K, force) {
    const near = inReach(u),
      low = near[0],
      // (Nobody waits for a second note while one holds.)
      struck = shelters(u) && near.find(o => doomed(o) && !(o.bar > 0));
    if (struck && !(low && share(low) < RAID.healAt.urgent)) return struck;
    if (!force) return low && share(low) < RAID.healAt.hot ? low : null;
    // (Nobody hurt: whoever has most monsters on them.)
    return low && low.hp < low.max
      ? low
      : near.sort((a, b) => foesOn(b).length - foesOn(a).length)[0];
  },
  cure: u => inReach(u).find(ailing),
  row(u, K, force) {
    const best = inReach(u)
      .filter((/** @type {any} */ o) => o !== u)
      .map((/** @type {any} */ o) => ({
        o,
        hurt: inRow(u, o, K).filter(a => share(a) < RAID.healAt.group),
      }))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => b.hurt.length - a.hurt.length)[0];
    if (force) return best?.o || u;
    // (By themselves for two or more; whoever is near death gets their heal for one first.)
    const one = pathOf(u.c).signature,
      dying = inReach(u).some(a => share(a) < RAID.healAt.urgent) && !(u.hcd?.[one] > 0);
    return best?.hurt.length > 1 && !dying ? best.o : null;
  },
  // (By themselves as a fight begins, not for one friend alone.)
  graft(u, K, force) {
    const n = unseeded(u).length;
    return n && (force || (n > 1 && raidAggro().length)) ? u : null;
  },
  circle(u, K, force) {
    const spot = aimedAt(u);
    if (spot) return spot;
    const o = inReach(u).sort((a, b) => foesOn(b).length - foesOn(a).length)[0],
      foes = o ? foesOn(o) : [];
    return o && (force || foes.length > 1 || foes.some(g => g.boss)) ? o : null;
  },
  march: (u, K, force) =>
    force || raidAlive().some(o => o.ails?.length || spotOn(o, dangerSpots())) ? u : null,
  peal(u, K, force) {
    const all = raidAlive(),
      low = all.filter(o => share(o) < RAID.healAt.group).length;
    return force || low >= Math.min(2, all.length) ? u : null;
  },
};
/** Champion u casts skill id of their path, which is for friends. True if there was somebody for it.
 * @param {any} u @param {string} id @param {any} K its row @param {boolean} force */
export function castMend(u, id, K, force) {
  const o = FOR[K.mend](u, K, force);
  if (!o) return false;
  if (K.mend === 'one') {
    const M = masteryOf(u.c),
      more = M?.extra && M.needs === id && share(o) < M.under ? M.extra : 0;
    raidHealUnit(u, o, oneHeal(u) * (K.heal + more));
    holdNote(u, o, id, {});
    finish(o);
  } else if (K.mend === 'cure') {
    cleanse(o);
    if (K.heal) raidHealUnit(u, o, oneHeal(u) * K.heal);
    if (K.buds) plant(u, o);
  } else if (K.mend === 'row') {
    for (const a of inRow(u, o, K)) raidHealUnit(u, a, oneHeal(u) * K.heal, a !== o);
  } else if (K.mend === 'graft') {
    for (const a of unseeded(u)) plant(u, a);
  } else if (K.mend === 'circle') {
    (R.candles ||= []).push({ x: o.x, y: o.y, r: K.r, takes: K.takes, left: K.last });
    ring(o, K.r, 0.7);
  } else if (K.mend === 'march') {
    for (const a of raidAlive()) {
      a.march = { left: K.last, faster: K.faster, slows: K.slows };
      ring(a, 20);
    }
  } else {
    (R.peals ||= []).push({ u, left: K.times, next: R.t + K.every, K, id });
    if (K.beats) heartBeats(u, K.beats);
    ring(u, 60, 0.7);
  }
  emit('fx', 'restore', u, o === u || o.c ? o : u);
  // (A short pause before the next of their spells or shots, as after any heal.)
  u.hgcd = 0.5;
  u.cd = Math.max(u.cd, 0.5);
  return true;
}

// ---------- what goes on meanwhile ----------
/** The share of a blow that champion u takes where candles burn; of several circles only the best counts.
 * @param {any} u */
export const candled = u =>
  (R.candles || [])
    .filter((/** @type {any} */ c) => rdist(u, c) <= c.r)
    .reduce((/** @type {number} */ m, /** @type {any} */ c) => Math.min(m, c.takes), 1);
/** How much faster (or slower) than usual champion o walks: slow is what their ailments leave of it.
 * @param {any} o @param {number} slow */
export const marchPace = (o, slow) =>
  o.march ? (1 + o.march.faster) * (1 - (1 - slow) * o.march.slows) : slow;
// Thorns fly the way the nearest awake monster is, or ahead.
function thorns(/** @type {any} */ u, /** @type {any} */ T) {
  const near = inArea(u, T.r)
      .filter((/** @type {any} */ g) => g.aggro)
      .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, u) - rdist(b, u)),
    way = near[0] ? angle(u, near[0]) : u.face;
  R.fx.push({ k: 'sweep', x: u.x, y: u.y, a: way, r: T.r, arc: T.arc, t: 0.35 });
  for (const g of near
    .filter((/** @type {any} */ g) => Math.abs(turn(way, angle(u, g))) <= T.arc / 2)
    .slice(0, 6))
    spellHit(u, g, T.pow);
}
/** Once in every step of a battle. @param {number} dt */
export function mendStep(dt) {
  budStep(dt);
  redStep(dt);
  for (const o of R.units) if (o.march && (o.dead || (o.march.left -= dt) <= 1e-6)) o.march = null;
  if (R.candles?.length) {
    const blink = Math.floor(R.t * 2) !== Math.floor((R.t - dt) * 2);
    for (const c of R.candles) {
      c.left -= dt;
      if (blink && c.left > 0) ring(c, c.r);
    }
    R.candles = R.candles.filter((/** @type {any} */ c) => c.left > 1e-6);
  }
  if (!R.peals?.length) return;
  for (const p of R.peals) {
    // (The bells fall silent with whoever rang them.)
    if (p.u.dead) p.left = 0;
    if (!p.left || R.t + 1e-6 < p.next) continue;
    const cast = (p.cast ||= {});
    for (const o of raidAlive()) {
      raidHealUnit(p.u, o, oneHeal(p.u) * p.K.heal, true);
      R.fx.push({ k: 'heal', x: o.x, y: o.y, t: 0.6 });
      if (p.left === p.K.times) holdNote(p.u, o, p.id, cast);
    }
    if (p.K.thorns) thorns(p.u, p.K.thorns);
    p.next += p.K.every;
    p.left--;
  }
  R.peals = R.peals.filter((/** @type {any} */ p) => p.left > 0);
}
/** The ring the button of row K shows. @param {any} K @param {string} col */
export const mendRing = (K, col) =>
  K.mend === 'circle'
    ? { r: reach, area: K.r, col, heal: 1, spot: 'ground' }
    : ['peal', 'march', 'graft'].includes(K.mend)
      ? null
      : { r: reach, col, heal: 1 };
