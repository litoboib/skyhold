// What the paths of those who cast from afar share, part of the game's rules (docs/PORTING.md): how a
// path's spell finds whom it strikes, what one hit of it does, strikes that come later or one after
// another, a shot that takes several, and the burst of a barrier that a blow broke. So far no path in
// js/pathtables.js uses it (docs/proposals/MAGE_HEALER_FIT.md, section 6, step B).
//
// A skill's row says it with these:
//   spell: 'one'  one monster: one that casts (if it `breaks`), then the one told to attack, then the
//                 nearest. 'area': all within `r` of a spot. 'self': all within `r` of the champion.
//   pow: the hit at once (none: nothing at once). late: [[seconds, pow], ...]: the same again, later,
//        where it was cast. rides: the later ones go with the monster it was cast on, or strike where it fell.
//   slow, root, daze: a share and how long (`last`), or seconds. breaks: ends casts.
// A basic attack's: most: how many monsters a shot takes, in a fan `arc` wide.
import { RAID } from './dungeons.js';
import { elMul } from './combat.js';
import { arcMul } from './town.js';
import { R, rdist } from './raid.js';
import { raidAggro, wider } from './raidfight.js';
import { raidNearestGob, unblocked } from './raidmove.js';
import { armorOf, raidBuffMul, raidHurtGob, raidShotLands } from './raidhits.js';
import { angle, turn } from './fightkit.js';
import { aimedAt, inArea } from './aim.js';
import { breakCast, castingNear } from './raidcasts.js';
import { daze } from './classskills.js';
import { dClear } from './delvewalk.js';
import { drag } from './pathfight.js';

// One strike takes no more monsters than this (the package's rule).
const MOST = 6;
const ring = (/** @type {any} */ at, /** @type {number} */ r, /** @type {string} */ col) =>
  R.fx.push({ k: 'ring', x: at.x, y: at.y, r, t: 0.5, col });

/** Monster g cannot walk for `secs` seconds (never a boss). @param {any} g @param {number} secs */
export function hold(g, secs) {
  if (!g.boss && !g.dead) g.pin = Math.max(g.pin || 0, secs);
}
/** One hit of a path's spell on monster g, which may dodge it as any shot. True if it landed.
 * @param {any} u @param {any} g @param {number} pow */
export function spellHit(u, g, pow) {
  if (g.dead || !raidShotLands(u, g)) return false;
  const el = u.c.el ? elMul(u.c.el, g.family || R.mon) : 1;
  raidHurtGob(
    g,
    Math.max(
      1,
      u.atk * pow * el * raidBuffMul() * arcMul(u.c) * RAID.heroDmg -
        (u.c.cls === 'Mage' ? 0 : armorOf(g)), // (a mage's magic passes armor by)
    ),
    u,
    '',
  );
  return true;
}
function touch(/** @type {any} */ g, /** @type {any} */ K) {
  if (K.slow) drag(g, K.slow, K.last);
  if (K.root) hold(g, K.root);
  if (K.breaks) breakCast(g);
  if (K.daze) daze(g, K.daze);
}
// The monsters round a spot that one strike takes, the nearest first.
const round = (/** @type {any} */ at, /** @type {number} */ r) =>
  inArea(at, r)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, at) - rdist(b, at))
    .slice(0, MOST);

// ---------- strikes that come later ----------
/** Champion u's strike of pow on all within r of (x, y) comes in `secs` seconds. on: the monster it
 * goes with. R.strikes: { u, x, y, r, pow, at, on, K, col }
 * @param {any} u @param {{ x: number, y: number, r: number, pow: number, on?: any, K?: any, col?: string }} s
 * @param {number} secs */
export function strikeLater(u, s, secs) {
  (R.strikes ||= []).push({ u, at: R.t + secs, K: {}, col: '#9fd8ff', ...s });
}
/** Once in every step of a battle. */
export function strikeStep() {
  if (!R.strikes?.length) return;
  for (const s of R.strikes) if (s.on && !s.on.dead) Object.assign(s, { x: s.on.x, y: s.on.y });
  const due = R.strikes.filter((/** @type {any} */ s) => s.at <= R.t + 1e-6);
  if (!due.length) return;
  R.strikes = R.strikes.filter((/** @type {any} */ s) => s.at > R.t + 1e-6);
  for (const s of due) {
    for (const g of round(s, s.r)) if (spellHit(s.u, g, s.pow)) touch(g, s.K);
    ring(s, s.r, s.col);
  }
}

// ---------- a spell with a button ----------
/** Whom the spell of row K takes, used now: where, and who. Null: nobody. By themselves (not force) an
 * area only for two or more, or for a boss, and one that breaks casts only for one that casts.
 * @param {any} u @param {any} K @param {boolean} force @returns {{ at: any, g?: any, hit: any[] } | null} */
export function spellTakes(u, K, force) {
  if (K.spell === 'self') return worth({ at: u, hit: round(u, K.r) }, force);
  const spot = K.spell === 'area' && aimedAt(u);
  if (spot) return worth({ at: spot, hit: round(spot, K.r) }, true);
  const seen = unblocked(u, raidAggro()).filter(g => rdist(g, u) <= RAID.shootRange + wider(g)),
    told = u.order?.k === 'attack' && seen.includes(u.order.g) ? u.order.g : null,
    caster = K.breaks && castingNear(u, seen, Infinity, !force);
  if (K.breaks && !caster && !force) return null;
  if (K.spell === 'one') {
    const g = caster || told || raidNearestGob(u, seen);
    return g ? { at: g, g, hit: [g] } : null;
  }
  /** @type {any} */
  let best = null;
  for (const g of caster ? [caster] : seen) {
    const hit = round(g, K.r);
    if (!best || hit.length > best.hit.length) best = { at: g, g, hit };
  }
  return best && (caster ? best : worth(best, force));
}
const worth = (/** @type {{ at: any, g?: any, hit: any[] }} */ p, /** @type {boolean} */ force) =>
  p.hit.length >= (force || p.hit.some(g => g.boss) ? 1 : 2) ? p : null;
/** Champion u casts the spell of row K. True if there was somebody for it.
 * @param {any} u @param {any} K @param {boolean} force @param {string} col */
export function castSpell(u, K, force, col) {
  if (u.scd > 0.05) return false;
  const p = spellTakes(u, K, force);
  if (!p) return false;
  u.face = p.at === u ? u.face : angle(u, p.at);
  if (p.at !== u) R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: p.at.x, y2: p.at.y, t: 0.25, col });
  if (K.r) ring(p.at, K.r, col);
  const { x, y } = p.at;
  for (const g of p.hit) if (!K.pow || spellHit(u, g, K.pow)) touch(g, K);
  // (What it does besides hitting it does once, at the first.)
  for (const [secs, pow] of K.late || [])
    strikeLater(u, { x, y, r: K.r, pow, on: K.rides ? p.g : undefined, col }, secs);
  u.scd = 1; // (a short pause before the next, as after any spell)
  return true;
}

// ---------- a shot that takes several ----------
/** Who else a shot of the basic attack of row K at monster g takes: those in its fan nearest to g.
 * @param {any} u @param {any} g @param {any} K */
export function alsoShot(u, g, K) {
  if (!(K?.most > 1)) return [];
  const way = angle(u, g);
  return raidAggro()
    .filter(
      o =>
        o !== g &&
        rdist(o, u) <= RAID.shootRange &&
        Math.abs(turn(way, angle(u, o))) <= K.arc / 2 &&
        dClear(u, o),
    )
    .sort((a, b) => rdist(a, g) - rdist(b, g))
    .slice(0, K.most - 1);
}

// ---------- a barrier that a blow broke ----------
/** A blow used up the barrier on champion o: what its maker had it do (`burst`: { u, pow, r }). It
 * strikes in this same moment of the battle, once the blow itself is done with.
 * @param {any} o */
export function wardBroke(o) {
  const B = o.barBurst;
  o.barBurst = null;
  if (B) strikeLater(B.u, { x: o.x, y: o.y, r: B.r, pow: B.pow, col: '#ffe08a' }, 0);
}
