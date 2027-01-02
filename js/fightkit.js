// What every part of a battle asks, answered in one place, part of the game's rules (docs/PORTING.md):
// angles, the map's edge, the red marks on the ground, who stands on a line, how hard a skill or a
// monster hits, and what a used skill costs. For the skills in js/raidskills.js, js/classskills.js and
// js/supportskills.js, the monsters' tricks in js/raidcasts.js and js/goblintricks.js, and the step
// itself (js/raidfight.js).
//
// Kept from walking, there are three kinds, on purpose (raidMoveTo stops them all):
//   u.held (until, battle time)   a champion in a kobold's snare: strikes and casts, tears loose with a dash
//   g.snared (seconds left)       a monster in a sabotager's snare: does nothing; a boss only cannot walk
//   g.pin (seconds left)          a monster nailed by a Pinning Arrow: strikes whoever it reaches
// And g.daze (seconds left): a monster that does nothing for a moment (never a boss).
import { RAID } from './dungeons.js';
import { SUPPORT } from './skills.js';
import { elMul } from './combat.js';
import { R, rdist } from './raid.js';
import { dangerZones } from './raidmove.js';
import { armorOf, raidBuffMul, raidHurtGob } from './raidhits.js';
import { feeble } from './classskills.js';

/** @typedef {{ x: number, y: number }} Spot */

// ---------- angles and places ----------
/** The angle from a to b. @param {Spot} a @param {Spot} b */
export const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
/** The smaller way round from angle a to angle b. @param {number} a @param {number} b */
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/** Whether p is on the map, at least `edge` inside it. @param {Spot} p */
export const onMap = (p, edge = 18) =>
  p.x >= edge && p.x <= R.map.w - edge && p.y >= edge && p.y <= R.map.h - edge;
/** Whether o stands within `wide` of a line from `from` at angle a, before it and nearer than `far`.
 * @param {Spot} o @param {Spot} from @param {number} a @param {number} wide */
export function onStrip(o, from, a, wide, far = Infinity) {
  const dx = o.x - from.x,
    dy = o.y - from.y,
    on = dx * Math.cos(a) + dy * Math.sin(a);
  return on > 0 && on < far && Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) < wide;
}

// ---------- the red marks on the ground ----------
/** The circles about to be struck: { x, y, radius, from, end }, half ones with `half`. (An archer's line is a row of them.) */
export const dangerSpots = () => dangerZones().map((/** @type {any} */ g) => g.windup);
/** The first of these circles that holds p, or comes within `room` of it.
 * @param {Spot} p @param {any[]} spots */
export const spotOn = (p, spots, room = 0) => spots.find(z => inZone(p, z, room));
/** Whether p is on red mark z, or within `room` of it. A half circle (z.half: which way it lies) ends
 * at the line through its middle. @param {Spot} p @param {any} z */
export const inZone = (p, z, room = 0) =>
  rdist(p, z) < z.radius + room && (z.half == null || aheadOf(p, z) > -room);
/** How far p stands before the straight side of half circle z (less than none: behind it).
 * @param {Spot} p @param {any} z */
export const aheadOf = (p, z) => (p.x - z.x) * Math.cos(z.half) + (p.y - z.y) * Math.sin(z.half);

// ---------- how hard a blow is ----------
/** One blow of a skill: `pow` times champion u's attack on monster g, its armor taken off.
 * @param {any} u @param {any} g @param {number} pow */
export function skillBlow(u, g, pow, kind = 'crit') {
  const el = u.c.el ? elMul(u.c.el, g.family || R.mon) : 1;
  raidHurtGob(
    g,
    Math.max(1, u.atk * pow * el * raidBuffMul() * RAID.heroDmg - armorOf(g)),
    u,
    kind,
  );
}
/** `times` monster g's attack: more under a shaman's chant, less withered or under a Hex.
 * @param {any} g */
export const monsterBlow = (g, times = 1) =>
  g.atk *
  times *
  (g.fury > 0 ? 1 + RAID.chant.more : 1) *
  feeble(g) *
  (R.debuff.Hex > 0 ? SUPPORT.Hex : 1);
/** The share of its speed and attack rate monster g has left: chilled, or under a Slow. @param {any} g */
export const slowed = g => (g.slow > 0 || R.debuff.Slow > 0 ? SUPPORT.Slow : 1);

// ---------- a skill was used ----------
/** Counts it, for the tests and the balance reports. @param {string} as */
export const counted = as => {
  R.casts ||= {};
  R.casts[as] = (R.casts[as] || 0) + 1;
};
/** Champion u has used the skill of this row: it is in combat, with the row's wait, a short pause before the next, and
 * its name over their head. @param {any} u @param {{ cd: number }} row
 * @param {string} id @param {string} name @param {string} as */
export function skillUsed(u, row, id, name, as) {
  u.calm = 0;
  u.hcd[id] = row.cd;
  u.scd = 1;
  u.tag = name;
  u.tagT = 1;
  counted(as);
}
