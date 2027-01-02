// What an Assassin's paths do with a blow (js/pathtables4.js), part of the game's rules (docs/PORTING.md): how hard
// it is by the wound, the opening or the back it meets, what it leaves, and when one who acts by
// themselves uses which skill. The three crafts: js/seams.js, js/openings.js, js/backs.js.
import { masteryOf, pathOf, pathRank, pathSlots } from './guardpath.js';
import { PATH_SKILLS } from './pathtables.js';
import { RAID } from './dungeons.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidAggro, wider } from './raidfight.js';
import { breakCast, castingNear } from './raidcasts.js';
import { drag } from './pathfight.js';
import { spellDmg } from './pathspells.js';
import { mendSelf } from './selfheal.js';
import { seamOn, sew, sewnPow } from './seams.js';
import { openFor, openingOf, shutOpening } from './openings.js';
import {
  behindIt,
  canCross,
  fromBehind,
  napeReady,
  staysHid,
  unveil,
  veil,
  veiled,
} from './backs.js';

/** Whether champion u is on a path of blades. @param {any} u */
export const bladed = u => pathOf(u.c)?.blows === 'blade' && !u.clone;
// The mastery of champion u, if it is one of the skill of row K.
const own = (/** @type {any} */ u, /** @type {any} */ K) => {
  const M = masteryOf(u.c);
  return M && PATH_SKILLS[M.needs] === K ? M : null;
};
const halted = (/** @type {any} */ u, /** @type {any} */ g) => !!u.halted?.includes(g);
const rank = (/** @type {any} */ u, /** @type {number[]} */ n) => n[pathRank(u.c) - 1];

// ---------- how hard ----------
/** The pow of champion u's blow of row K on monster g. @param {any} u @param {any} g @param {any} K
 * @param {number} pow */
export function bladePow(u, g, K, pow) {
  const M = own(u, K);
  if (seamOn(u, g)) pow = sewnPow(u, K, M, pow);
  if (halted(u, g)) pow = K.stopped ?? pow;
  else if (K.opened && openingOf(u, g)) pow = M?.opened ?? K.opened;
  if (K.rear && behindIt(u, g)) pow = K.rear;
  if (veiled(u)) pow = (K.dark ?? pow) + (K.darker || 0);
  return pow;
}
/** As a plain blow of theirs begins: whether it is a sure critical. It also settles whether it comes from
 * behind, as a monster may turn once it is hit. @param {any} u @param {any} g */
export function sureBlow(u, g) {
  if (!bladed(u)) return false;
  u.rear = fromBehind(u, g);
  return !!seamOn(u, g)?.fresh || !!openingOf(u, g)?.sure;
}
/** The pow of a plain blow of row K. @param {any} u @param {any} g @param {any} K */
export function plainBlade(u, g, K) {
  const P = pathOf(u.c).passive,
    V = P.type === 'nape' && veiled(u) && PATH_SKILLS[pathSlots(u.c)[1]];
  return (
    bladePow(u, g, K, K.pow) +
    (P.type === 'beat' && openingOf(u, g) ? rank(u, P.pow) : 0) +
    (u.rear && napeReady(u) ? rank(u, P.pow) : 0) +
    (V ? (u.rear ? V.out.rear : V.out.pow) : 0)
  );
}
/** The share of monster g's armor a plain blow of champion u ignores. @param {any} u @param {any} g */
export function plainThrough(u, g) {
  const T = bladed(u) && PATH_SKILLS[pathSlots(u.c)[0]].cutsIn;
  if (!T) return 0;
  return (
    (seamOn(u, g) && T.sewn) || (openingOf(u, g) && T.opened) || (behindIt(u, g) && T.rear) || 0
  );
}

// ---------- what it leaves ----------
/** A plain blow has landed: what it was for is used up. @param {any} u @param {any} g */
export function plainDone(u, g) {
  if (!bladed(u)) return;
  const s = seamOn(u, g);
  if (s) s.fresh = false;
  shutOpening(u, g);
  if (u.rear && napeReady(u)) u.nape = R.t;
  if (u.hook?.g === g) u.hook = null;
  u.rear = false;
  unveil(u);
}
/** Before a skill of row K strikes: it breaks the casts of all it hits at once, and that opens them.
 * @param {any} u @param {any[]} hit @param {any} K */
export function stopAll(u, hit, K) {
  u.halted = K.breaks ? hit.filter(g => g.cast) : [];
  for (const g of u.halted) {
    breakCast(g);
    openFor(u, g, own(u, K)?.open ?? pathOf(u.c).passive.broke, !!K.sure);
  }
}
/** A skill of row K has hit monster g. hurt: whether it took health. @param {any} u @param {any} g @param {any} K
 * @param {boolean} hurt */
export function bladeDone(u, g, K, hurt) {
  const s = seamOn(u, g),
    o = openingOf(u, g),
    M = own(u, K);
  if (K.sews) sew(u, g);
  if (K.cuts && u.seam?.g === g) u.seam = null;
  if (K.mends && s && hurt && u.hp / u.max < 0.5) mendSelf(u, K.mends);
  if (o && !halted(u, g)) {
    if (K.raps) drag(g, K.raps, K.last);
    if (M?.longer) o.till += M.longer;
    if (K.spends) shutOpening(u, g);
  }
  if (M?.hook && behindIt(u, g)) u.hook = { g, left: M.hook };
}
/** The skill is done. A blow shows whoever hid; a step behind may not. @param {any} u @param {any} K */
export function skillDone(u, K) {
  u.halted = null;
  if (K.pow && !(K.spell === 'step' && staysHid(u))) unveil(u);
}
/** A skill of row K that strikes nobody: hiding, or a guard. @param {any} u @param {any} K @param {string} id */
export function takeStance(u, K, id) {
  if (K.out) veil(u, K.last);
  else if (K.parry) u.parry = { id, left: K.last, takes: K.parry, open: K.opens };
  else if (K.takes) u.firm = { id, left: K.last, takes: K.takes };
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 22, t: 0.5, col: '#9fc4ff' });
}
/** The share of a blow of monster `from` that gets past their crossed blades, which it uses up.
 * @param {any} u @param {any} from */
export function parried(u, from) {
  const p = u.parry;
  if (!p || !from) return 1;
  u.parry = null;
  openFor(u, from, p.open);
  return p.takes;
}

// ---------- by themselves ----------
const reach = (/** @type {any} */ u, /** @type {any} */ g) => rdist(u, g) <= RAID.hand + wider(g);
const share = (/** @type {any} */ o) => o.hp / o.max;
const least = (/** @type {any[]} */ list, /** @type {(g: any) => number} */ of) =>
  [...list].sort((a, b) => of(a) - of(b))[0] || null;
const hunted = (/** @type {any} */ u) =>
  raidAggro().some(g => g.tgt === u && rdist(g, u) <= 60 + (g.rng || 0));
const sewnIn = (/** @type {any} */ u, /** @type {any[]} */ seen) =>
  seen.includes(u.seam?.g) ? u.seam : null;

/** Whom a single blow is for (`who`), as in js/shotwho.js.
 * @type {Record<string, (u: any, K: any, seen: any[]) => any>} */
export const BLADE_WHO = {
  // (A wound on one that the next blows fell anyway is wasted.)
  seam: (u, K, seen) =>
    u.seam
      ? null
      : least(
          seen.filter(g => g.hp > u.atk * 2),
          g => -g.hp,
        ),
  cut(u, K, seen) {
    const s = sewnIn(u, seen);
    if (!s || s.fresh) return null;
    const pow = sewnPow(u, K, own(u, K), K.pow);
    return share(s.g) < 0.15 || spellDmg(u, s.g, pow) >= s.g.hp ? s.g : null;
  },
  baste(u, K, seen) {
    const s = sewnIn(u, seen);
    if (u.seam) return s && s.n >= (own(u, K)?.after || K.after)[0][0] ? s.g : null;
    return least(
      seen.filter(g => share(g) < 0.3),
      share,
    );
  },
  cord: (u, K, seen) => (share(u) < 0.5 && sewnIn(u, seen)?.g) || null,
  knot(u, K, seen) {
    const s = sewnIn(u, seen);
    return s && (s.n >= 5 || (s.n >= 2 && share(s.g) < 0.2)) ? s.g : null;
  },
  // (Kept for casts while anything awake can cast.)
  word: (u, K, seen) =>
    raidAggro().some(g => kindOf(g).trick === 'chant')
      ? null
      : seen.find(g => openingOf(u, g) && !openingOf(u, g)?.sure && !reach(u, g)),
  rap: (u, K, seen) => seen.find(g => openingOf(u, g) && !openingOf(u, g)?.sure),
  low: (u, K, seen) =>
    least(
      seen.filter(g => share(g) < K.below.at),
      g => g.hp,
    ),
  hook: (u, K, seen) => seen.find(g => behindIt(u, g)) || seen.find(g => share(g) < 0.25),
  flame(u, K, seen) {
    const back = seen.filter(g => behindIt(u, g)),
      pack = raidAggro().filter(g => rdist(g, u) < 90).length >= 3;
    return back.find(g => g.boss || g.captain) || (pack && back.find(g => share(g) > 0.5)) || null;
  },
  cross(u, K, seen) {
    const can = seen.filter(g => canCross(u, K, g)),
      caster = castingNear(u, can, Infinity, true);
    if (caster || veiled(u)) return caster || can[0];
    const wait = u.hcd[pathOf(u.c).signature] || 0;
    return wait <= 0.05 && !seen.some(g => reach(u, g) && behindIt(u, g)) ? can[0] : null;
  },
};
/** Whether now is the moment for a skill that strikes all round or nobody (`when`). hit: whom it would hit.
 * @type {Record<string, (u: any, hit: any[]) => boolean>} */
export const BLADE_WHEN = {
  hall(u, hit) {
    const cast = hit.filter(g => g.cast && R.t - g.cast.from >= RAID.breakLate);
    return cast.length >= 2 || (cast.length > 0 && (cast.some(g => g.boss) || hit.length >= 3));
  },
  teeth: (u, hit) => hit.length >= 2 && hit.some(g => openingOf(u, g) && !openingOf(u, g)?.sure),
  brace: u =>
    raidAggro().some(
      g => g.windup && g.windup.end - R.t <= 1 && rdist(u, g.windup) < g.windup.radius + 6,
    ) ||
    (share(u) < 0.5 && hunted(u)),
  sleeve: u => share(u) < 0.55 && hunted(u),
  hide: u =>
    (share(u) < 0.45 && hunted(u)) ||
    raidAggro().some(g => rdist(g, u) <= 26 + wider(g) && behindIt(u, g)),
};
/** Whether one who hides keeps the skill of row K for later, so as not to be seen. @param {any} u @param {any} K */
export const keepsHid = (u, K) => veiled(u) && !K.hidden && !(K.spell === 'step' && staysHid(u));
/** Of spots as good as each other: how many of these it likes better. @param {any} u @param {string} likes
 * @param {any[]} hit */
export const likedByBlade = (u, likes, hit) =>
  hit.filter(g => (likes === 'sewn' ? seamOn(u, g) : behindIt(u, g))).length;
/** Whom champion u strikes by themselves instead of monster foe, if one within their reach is worth more: the
 * one they have sewn, one that is open (the soonest shut first), one whose back they have.
 * @param {any} u @param {any} foe */
export function ratherStab(u, foe) {
  if (!bladed(u) || !foe) return foe;
  const near = raidAggro().filter(g => !g.dead && rdist(g, u) <= 26 + wider(g));
  if (near.includes(u.seam?.g)) return u.seam.g;
  const till = (/** @type {any} */ g) => openingOf(u, g)?.till ?? Infinity,
    soon = least(
      near.filter(g => till(g) < Infinity),
      till,
    );
  if (soon) return soon;
  if (pathOf(u.c).passive.type !== 'nape' || behindIt(u, foe)) return foe;
  return near.find(g => behindIt(u, g)) || foe;
}
/** What their own craft has ready stands on the attack button: { s, key, n } (js/raidcontrol.js), or null.
 * @param {any} u */
export function bladeSign(u) {
  if (!bladed(u)) return null;
  if (u.seam) return { s: '●'.repeat(u.seam.n) || '○', key: 'raid.stitches', n: u.seam.n };
  const g = u.fights;
  if (!g || g.dead) return null;
  if (openingOf(u, g)) return { s: '◉', key: 'raid.openNow', n: 0 };
  return napeReady(u) && behindIt(u, g) ? { s: '◉', key: 'raid.fromBehind', n: 0 } : null;
}
