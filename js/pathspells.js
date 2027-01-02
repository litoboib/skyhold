// What the paths of those who cast from afar share, part of the game's rules (docs/PORTING.md): how a
// path's spell finds whom it strikes, what one hit of it does, strikes that come later or one after
// another, a shot that takes several, and the burst of a barrier that a blow broke
// (docs/proposals/MAGE_HEALER_FIT.md, section 6).
//
// A skill's row says it with these:
//   spell: 'one'  one monster: one that casts (if it `breaks`), then the one told to attack, then the
//                 nearest. 'area': all within `r` of a spot. 'self': all within `r` of the champion.
//          'chains': all in the champion's chains, which snap.
//          'fan': all in a fan `arc` wide and `r` long before the champion.
//          'cone': all within `r` in an arc `arc` before the champion.
//          'line': all in a strip, `wide` to each side, as far as a shot flies. 'ward': no monster: a
//          `barrier` (a share of health) on the champion for `last` seconds.
//   pow: the hit at once (none: nothing at once). late: [[seconds, pow], ...]: the same again, later,
//        where it was cast. rides: the later ones go with the monster it was cast on, or strike where it fell.
//   slow, root, daze: a share and how long (`last`), or seconds. breaks: ends casts.
//   burns: the ground burns to look at for so many seconds (`late` does the harm).
//   binds: chains on it and those near it. chained: so much more on a monster in chains (js/chains.js).
//   seeks: a name that lights up on it. lit: so much more on who bears it (js/stormname.js).
//   across: an area's hit only in a strip so wide to each side, across the way it was cast.
//   veins, doubles, cures: the Red Doctor's (js/reddoctor.js): it opens a vein; twice the healing for a friend
//   below this share of health; an ailment goes from whom it heals.
//   blooms: so much more for each open flower of theirs, `upTo` so many (js/buds.js).
//   cracked: so much more on a monster about to crumble. crumbles: all it hits do (js/crumble.js).
//   near, below, auto: js/pathtables2.js.
// A basic attack's: most: how many monsters a shot takes, in a fan `arc` wide. pierces: every so many
// shots one goes through all in its way, `wide` to each side.
import { emit } from './hooks.js';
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
import { takes } from './classpick.js';
import { dClear } from './delvewalk.js';
import { barrier, drag } from './pathfight.js';
import { masteryOf, pathOf } from './guardpath.js';
import { PATH_SKILLS } from './pathtables.js';
import { countHit, cracked, crumble } from './crumble.js';
import { bind, bound, ripe, sealsBroken } from './chains.js';
import { nameIt, named } from './stormname.js';
import { daze, spellGround } from './classskills.js';
import { afterfall, timely, worthOf } from './rains.js';
import { roundFriend, tow, unpin } from './tightline.js';
import { feathered, plucked, stoodFor } from './setheels.js';
import { held, stakeTime, whom } from './shotwho.js';
import {
  BLADE_WHEN,
  bladeDone,
  bladePow,
  bladed,
  keepsHid,
  skillDone,
  stopAll,
  takeStance,
} from './blades.js';
import { canCross, stepBehind } from './backs.js';
import { openBuds } from './buds.js';
import { openVein } from './reddoctor.js';
import { noteAnswers } from './pathheals.js';

// One strike takes no more monsters than this (the package's rule).
const MOST = 6;
const ring = (/** @type {any} */ at, /** @type {number} */ r, /** @type {string} */ col) =>
  R.fx.push({ k: 'ring', x: at.x, y: at.y, r, t: 0.5, col });

/** Monster g cannot walk for `secs` seconds (never a boss). u: whose doing it is.
 * @param {any} g @param {number} secs @param {any} [u] */
export function rootGob(g, secs, u) {
  if (g.boss || g.dead) return;
  g.pin = Math.max(g.pin || 0, secs);
  if (u) g.ours = { u, till: R.t + secs };
}
/** Whether the skills of champion u's path are blows, not spells (js/pathtables2.js). @param {any} u */
const blows = u => !!pathOf(u.c)?.blows;
/** What a spell of pow by champion u does to monster g. (A Mage's element stays their own, whatever the
 * path.) through: the share of its armor the hit ignores.
 * @param {any} u @param {any} g @param {number} pow */
export function spellDmg(u, g, pow, through = 0) {
  const el = u.c.el ? elMul(u.c.el, g.family || R.mon) : 1;
  return Math.max(
    1,
    u.atk * pow * el * raidBuffMul() * (blows(u) ? 1 : arcMul(u.c)) * RAID.heroDmg -
      (u.c.cls === 'Mage' ? 0 : armorOf(g) * (1 - through)), // (a mage's magic passes armor by)
  );
}
/** One hit of a path's spell on monster g, which may dodge it as any shot. True if it landed. K: the
 * skill's row. @param {any} u @param {any} g @param {number} pow @param {any} [K] */
export function spellHit(u, g, pow, K = {}) {
  if (g.dead || (!blows(u) && !raidShotLands(u, g))) return false;
  if (K.below && g.hp / g.max < K.below.at) pow = K.below.pow;
  if (K.bossPow && g.boss) pow = K.bossPow;
  const M = (K.held || K.through) && masteryOf(u.c),
    nailed = M?.nailed && K.held && g.pin > 0 ? M.nailed : 0,
    through = M?.through && K.through && feathered(u, g) ? M.through : K.through || 0;
  if (K.held && held(g)) pow = nailed || K.held;
  const blade = bladed(u),
    was = g.hp;
  if (blade) pow = bladePow(u, g, K, pow);
  const more =
    (K.cracked && cracked(u, g) ? K.cracked : 0) +
    (K.chained && bound(u).includes(g) ? K.chained : 0) +
    (K.lit && named(u) === g ? K.lit : 0) +
    plucked(u, g, K.bank);
  raidHurtGob(g, spellDmg(u, g, pow + more, through), u, '');
  if (nailed) unpin(u, g);
  if (blade) bladeDone(u, g, K, g.hp < was);
  (K.crumbles ? crumble : countHit)(u, g);
  return true;
}
function touch(/** @type {any} */ g, /** @type {any} */ K, /** @type {any} */ u) {
  if (K.slow) drag(g, K.slow, K.last);
  if (K.root) rootGob(g, K.root, u);
  if (K.breaks) breakCast(g);
  if (K.daze) daze(g, K.daze);
}
// The monsters round a spot that one strike takes, the nearest first. across, a: only those in a strip
// so wide, which lies across the way a. all: those asleep too (only where the player aimed it there).
export const round = (
  /** @type {any} */ at,
  /** @type {number} */ r,
  /** @type {number} */ across = 0,
  /** @type {number} */ a = 0,
  all = false,
) =>
  inArea(at, r)
    .filter(
      (/** @type {any} */ g) =>
        (all || g.aggro) &&
        (!across ||
          Math.abs((g.x - at.x) * Math.cos(a) + (g.y - at.y) * Math.sin(a)) <= across + wider(g)),
    )
    .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, at) - rdist(b, at))
    .slice(0, MOST);

// Where it struck: its circle, or the strip's line.
function shown(
  /** @type {any} */ p,
  /** @type {number} */ r,
  /** @type {string} */ col,
  across = 0,
  a = 0,
) {
  if (!across) return ring(p, r, col);
  const x = -Math.sin(a) * r,
    y = Math.cos(a) * r;
  R.fx.push({ k: 'bolt', x: p.x - x, y: p.y - y, x2: p.x + x, y2: p.y + y, t: 0.4, col });
}

// ---------- strikes that come later ----------
/** Champion u's strike of pow on all within r of (x, y) comes in `secs` seconds. on: the monster it
 * goes with. again: so much more on those hit before. R.strikes: { u, x, y, r, pow, at, on, again, K, col }
 * @param {any} u @param {{ x: number, y: number, r: number, pow: number, on?: any, again?: { hit: any[], pow: number }, K?: any, rain?: number, one?: boolean, ran?: number, steady?: any, col?: string, across?: number, a?: number, all?: boolean }} s
 * @param {number} secs */
export function strikeLater(u, s, secs) {
  (R.strikes ||= []).push({ u, at: R.t + secs, K: {}, col: '#9fd8ff', ...s });
}
/** Once in every step of a battle. */
export function strikeStep() {
  if (!R.strikes?.length) return;
  R.strikes = R.strikes.filter((/** @type {any} */ s) => !(s.u.dead && blows(s.u)));
  for (const s of R.strikes) if (s.on && !s.on.dead) Object.assign(s, { x: s.on.x, y: s.on.y });
  const due = R.strikes.filter((/** @type {any} */ s) => s.at <= R.t + 1e-6);
  if (!due.length) return;
  R.strikes = R.strikes.filter((/** @type {any} */ s) => s.at > R.t + 1e-6);
  for (const s of due) {
    if (s.one) {
      lateHit(s);
      continue;
    }
    for (const g of round(s, s.r, s.across, s.a, s.all)) {
      const more = s.again?.hit.includes(g) ? s.again.pow : 0;
      if (spellHit(s.u, g, s.pow + more, s.K)) touch(g, s.K, s.u);
    }
    if (s.rain != null)
      R.fx.push({ k: 'ring', x: s.x, y: s.y, r: s.r, t: 0.4, col: s.col, as: 'volley' });
    else shown(s, s.r, s.col, s.across, s.a);
  }
}

// The later part of a skill on one monster: if the champion still has it in reach and in sight.
// ran: only if it has got so far from where it was first hit. steady: harder from one who has not
// moved since, and far enough off.
function lateHit(/** @type {any} */ s) {
  const { u, on: g } = s;
  if (g.dead || rdist(g, u) > RAID.shootRange + wider(g) || !dClear(u, g)) return;
  if (s.ran && rdist(g, s.from) < s.ran) return;
  const S = s.steady,
    firm = S && stoodFor(u) >= R.t - s.rain - 1e-6 && rdist(u, g) >= S.far;
  R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: 1 });
  spellHit(u, g, firm ? S.pow : s.pow, s.K);
  ring(g, 22, s.col);
}

// ---------- a spell with a button ----------
/** Whom the spell of row K takes, used now: where, and who. Null: nobody. By themselves (not force) an
 * area only for two or more, or for a boss, one that breaks casts only for one that casts, and a
 * barrier only when a monster close enough to strike is after them. (way: where a line or an area is aimed.)
 * @param {any} u @param {any} K @param {boolean} force @param {any} [way]
 * @returns {{ at: any, g?: any, a?: number, hit: any[] } | null} */
export function spellTakes(u, K, force, way = aimedAt(u)) {
  if (!force && keepsHid(u, K)) return null;
  if (K.spell === 'ward' && walled(u, K)) return null;
  if (K.spell === 'ward') return force || hunted(u) ? { at: u, hit: [] } : null;
  if (K.spell === 'chains') {
    const hit = bound(u);
    return hit.length && (force || ripe(u)) ? { at: u, hit } : null;
  }
  if (K.spell === 'line') {
    const p = takes(u, { type: 'line', wide: K.wide }, raidAggro(), way, force);
    if (!p?.hit.length) return way ? p : null;
    const hit = p.hit
      .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, u) - rdist(b, u))
      .slice(0, MOST);
    return worth({ ...p, hit }, force);
  }
  if (K.spell === 'fan') {
    const fan = (/** @type {number} */ a, all = false) => ({
      at: { x: u.x + Math.cos(a) * K.r, y: u.y + Math.sin(a) * K.r },
      a,
      hit: round(u, K.r, 0, 0, all).filter(
        (/** @type {any} */ g) => Math.abs(turn(a, angle(u, g))) <= K.arc / 2 && dClear(u, g),
      ),
    });
    if (way) return fan(angle(u, way), true);
    return best(
      u,
      K,
      force,
      unblocked(u, raidAggro()).filter(g => rdist(g, u) < K.r),
      (/** @type {any} */ g) => ({ ...fan(angle(u, g)), g }),
    );
  }
  if (K.spell === 'stance') {
    const now = force || (K.when ? BLADE_WHEN[K.when](u, []) : stakeTime(u, K));
    return now ? { at: u, hit: [] } : null;
  }
  if (K.spell === 'friend') return roundFriend(u, K, force, way);
  if (K.spell === 'self') {
    const p = { at: u, hit: round(u, K.r) };
    return K.when && !force ? (BLADE_WHEN[K.when](u, p.hit) ? p : null) : worth(p, force);
  }
  if (K.spell === 'cone') {
    const near = round(u, K.r, 0, 0, !!way),
      swept = (/** @type {number} */ a) =>
        near.filter(g => Math.abs(turn(a, angle(u, g))) <= K.arc / 2);
    if (way) return { at: u, a: angle(u, way), hit: swept(angle(u, way)) };
    const best = near
      .map(g => ({ at: u, a: angle(u, g), hit: swept(angle(u, g)) }))
      .sort((p, q) => q.hit.length - p.hit.length)[0];
    return best ? worth(best, force) : null;
  }
  if (K.spell === 'area' && way) {
    const a = angle(u, way);
    return { at: way, a, hit: round(way, K.r, K.across, a, true) };
  }
  const reach = reachOfRow(u, K),
    seen = unblocked(u, raidAggro()).filter(
      g => rdist(g, u) <= reach + wider(g) && (K.spell !== 'step' || canCross(u, K, g)),
    ),
    told = u.order?.k === 'attack' && seen.includes(u.order.g) ? u.order.g : null,
    caster = K.breaks && castingNear(u, seen, Infinity, !force);
  if (K.who) {
    const g = caster || whom(u, K, seen, force, told);
    return g ? { at: g, g, hit: [g] } : null;
  }
  if (K.breaks && !caster && !force) {
    // (One that hits those beside it too is used on a crowd, but kept while anything casts.)
    if (!K.near || seen.some(g => g.cast)) return null;
    const g = seen.find(g => timely(u, K, round(g, K.near.r)));
    return g ? { at: g, g, hit: [g] } : null;
  }
  if (K.spell === 'one') {
    const lit = K.lit && seen.includes(named(u)) && named(u),
      g = caster || told || lit || raidNearestGob(u, seen);
    return g ? { at: g, g, hit: [g] } : null;
  }
  const first = (/** @type {any} */ g) => (g === told ? -1 : rdist(g, u));
  if (force) seen.sort((a, b) => first(a) - first(b));
  return best(u, K, force || !!caster, caster ? [caster] : seen, (/** @type {any} */ g) => {
    const a = angle(u, g);
    return { at: g, g, a, hit: round(g, K.r, K.across, a) };
  });
}
// Of these monsters the one at which a skill takes the most (made: what it takes there), if that is worth it.
// (With as many here as there, a player means the one they are at, then the nearest.)
function best(
  /** @type {any} */ u,
  /** @type {any} */ K,
  /** @type {boolean} */ force,
  /** @type {any[]} */ foes,
  /** @type {(g: any) => { at: any, g?: any, a?: number, hit: any[] }} */ made,
) {
  /** @type {any} */
  let top = null,
    most = -1;
  for (const p of foes.map(made)) {
    const n = K.auto && !force ? worthOf(u, K, p.hit) : p.hit.length;
    if (n > most) [top, most] = [p, n];
  }
  if (!top || (K.auto && !force)) return top && timely(u, K, top.hit) ? top : null;
  return worth(top, force);
}
/** How far champion u's skill of row K reaches: struck hand to hand, or thrown only so far (`reach`; a mastery
 * may throw further), else as far as a shot flies. @param {any} u @param {any} K */
export function reachOfRow(u, K) {
  const M = K.reach && masteryOf(u.c);
  return (M?.reach && PATH_SKILLS[M.needs] === K && M.reach) || K.reach || RAID.shootRange;
}
/** Whether a barrier stronger than that of row K holds already. @param {any} u @param {any} K */
export const walled = (u, K) => (u.bar || 0) > K.barrier * u.max;
const hunted = (/** @type {any} */ u) =>
  raidAggro().some(g => g.tgt === u && rdist(g, u) <= (g.rng || RAID.hand) + wider(g));
const worth = (
  /** @type {{ at: any, g?: any, a?: number, hit: any[] }} */ p,
  /** @type {boolean} */ force,
) => (p.hit.length >= (force || p.hit.some(g => g.boss) ? 1 : 2) ? p : null);
/** Champion u casts their path's spell id. True if there was somebody for it.
 * @param {any} u @param {string} id @param {boolean} force @param {string} col
 * @param {number} [dir] the way a cone was aimed */
export function castSpell(u, id, force, col, dir) {
  if (u.scd > 0.05) return false;
  const K = PATH_SKILLS[id],
    aim = dir == null ? undefined : { x: u.x + Math.cos(dir) * 40, y: u.y + Math.sin(dir) * 40 },
    p = spellTakes(u, K, force, aim || undefined);
  if (!p || (aim && !p.hit.length)) return false;
  // (A mastery of this very spell, which makes its later part wider and harder on those hit twice.)
  const M = masteryOf(u.c),
    mine = M?.needs === id ? M : null,
    again = K.pow ? (mine?.again || 0) + afterfall(u) : 0, // (with no first hit, none is the second)
    arrows = pathOf(u.c).blows === 'arrow',
    blade = bladed(u);
  u.face = p.at === u ? (K.arc ? (p.a ?? u.face) : u.face) : angle(u, p.at);
  if (arrows && p.at !== u && (K.pow || K.r)) {
    emit('fx', 'lunge', u, p.at);
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: p.at.x, y2: p.at.y, t: 0.18, n: 3 });
  } else if (blade && p.at !== u) emit('fx', 'lunge', u, p.at);
  else if (!arrows && p.at !== u)
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: p.at.x, y2: p.at.y, t: 0.25, col });
  const a = angle(u, p.at),
    all = K.spell === 'area' && !!aimedAt(u);
  if (K.arc) R.fx.push({ k: 'sweep', x: u.x, y: u.y, a: u.face, r: K.r, arc: K.arc, t: 0.35 });
  else if (arrows && K.r && K.pow)
    R.fx.push({ k: 'ring', x: p.at.x, y: p.at.y, r: K.r, t: 0.4, col, as: 'volley' });
  else if (K.r && !arrows) shown(p.at, K.r, col, K.across, a);
  const { x, y } = p.at;
  if (K.barrier) barrier(u, K.barrier, K.last, id);
  if (K.spell === 'stance') {
    if (K.far) u.stake = { id, left: K.last };
    else takeStance(u, K, id);
  }
  if (K.spell === 'step') stepBehind(u, p.g);
  if (blade) stopAll(u, p.hit, K);
  if ((arrows || blade) && p.g && p.g === p.at) ring(p.at, 18, col);
  const snap = K.spell === 'chains',
    pow =
      (K.pow || 0) +
      (snap ? sealsBroken(u) : 0) +
      (K.blooms ? K.blooms * Math.min(K.upTo, openBuds(u)) : 0),
    hit = p.hit.filter(g => !pow || spellHit(u, g, pow, K));
  for (const g of hit) {
    touch(g, K, u);
    if (mine?.slow) touch(g, mine, u);
    if (K.tow) tow(u, g, K);
    if (K.feather) u.feather = { g, left: K.last, pow: K.feather };
  }
  if (K.near && p.g) {
    for (const o of round(p.g, K.near.r)) if (o !== p.g) spellHit(u, o, K.near.pow);
    shown(p.g, K.near.r, col);
  }
  if (blade) skillDone(u, K);
  if (snap) u.chains = null;
  if (K.binds && hit.length) bind(u, hit[0], K.binds);
  if (K.veins && hit.length) openVein(u, hit[0], K);
  if (K.seeks && p.g) nameIt(u, p.g, K.seeks);
  if (K.burns) spellGround(u, { ground: { dur: K.burns }, range: K.r }, { x, y });
  // (What it does besides hitting it does once, at the first.)
  for (const [secs, pow] of K.late || [])
    strikeLater(
      u,
      {
        ...{
          x,
          y,
          r: mine?.r ?? K.r,
          pow,
          on: K.rides ? p.g : undefined,
          col,
          across: K.across,
          a,
          all,
        },
        again: again ? { hit, pow: again } : undefined,
        ...(arrows && { rain: R.t, K: { below: K.below, bank: K.bank } }),
        ...(K.alone && { one: true, from: { x, y }, ran: K.ran, steady: K.steady }),
      },
      secs,
    );
  u.scd = 1; // (a short pause before the next, as after any spell)
  return true;
}

// ---------- a shot that takes several ----------
/** Who else a shot of the basic attack of row K at monster g takes: those in its fan nearest to g.
 * @param {any} u @param {any} g @param {any} K */
export function alsoShot(u, g, K) {
  if (K?.pierces) {
    u.shots = (u.shots || 0) + 1;
    if (u.shots % K.pierces) return [];
    const through = takes(u, { type: 'line', wide: K.wide }, raidAggro(), g, true);
    return (through?.hit || [])
      .filter((/** @type {any} */ o) => o !== g && o.aggro)
      .slice(0, (K.most || MOST) - 1);
  }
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
  if (!B) return;
  strikeLater(B.u, { x: o.x, y: o.y, r: B.r, pow: B.pow, col: '#ffe08a' }, 0);
  noteAnswers(B);
}
