// The plain ranged attack of the champion the player leads (an Archer, a Mage or a Necromancer, while
// exploring a dungeon or the Mist). They shoot while the attack button is held, and only then. Each
// shot, like anyone's swing by the button, plants their feet for STAND seconds; then a held stick
// walks them on until the next one: shoot, step, shoot (the owner, 28 December 2026). A dash is free.
// The aim (the owner's choice, 25 December 2026, later that day): with each shot they turn to what
// the party is fighting, the awake monster in their reach nearest their companions (partyFoe). With
// nothing awake in reach the shot flies the way they faced as the button went down, and takes the
// first monster on its line or nothing: that is how a sleeping pack is shot at.
// Anyone else's button is as much theirs to aim: a swing in front of whoever fights hand to hand, a
// shot from a healer, with a monster near or none (the end of this file).
// (Companions the computer plays choose their targets as before: js/raidfight.js, js/fightstand.js.
// The touch is in js/fireview.js.)
import { paceOf } from './pathfight.js';
import { RAID } from './dungeons.js';
import { R, RCOL, rdist } from './raid.js';
import { raidAggro, raidAlive, wider } from './raidfight.js';
import { castsAlone } from './raidcasts.js';
import { raidHeal } from './raidheals.js';
import { raidSkill } from './raidskills.js';
import { raidNearestGob } from './raidmove.js';
import { raidStrike } from './raidhits.js';
import { nextSwing, stepIn, stepOn } from './tankswings.js';
import { emit } from './hooks.js';
import { delveShown, delveUnit } from './delve.js';
import { dClear } from './delvewalk.js';

export const STAND = 0.35; // seconds they stand still for a shot or a swing the button asked for
export const SHOT = {
  wide: 14, // how far from the shot's line a monster's middle may be, and still be hit
};
export const SWING = {
  reach: 26, // as far as their ordinary blows (and wider for a boss)
  arc: (Math.PI * 2) / 3, // a third of a circle in front of them
  stay: 3, // seconds after a press in which they go to nobody by themselves
  time: 0.2, // how long the blade is on its way: who steps in before it is through is still hit
};

/** Whether u is the champion the player leads, with a weapon that shoots: they aim for themselves.
 * Not on a trip left to walk by itself (R.mist.auto): nobody holds the button, so they shoot as the
 * others do. */
export const aimsOwn = (/** @type {any} */ u) => ledByHand(u) && u.beh === 'ranged';
const ledByHand = (/** @type {any} */ u) =>
  !!R && !!u && R.ex && !R.auto && !R.mist?.auto && u === R.lead && !u.dead;
/** Whether u attacks from afar: their button shoots; anyone else's swings. */
export const shoots = (/** @type {any} */ u) => u.beh === 'ranged' || u.beh === 'healer';
/** Whose attack button it is now: the leader's, or in a town's defense the one picked. Or null. */
export function presser() {
  const u = R && (R.ex ? R.lead : R.sel);
  return u && !u.dead && !R.over && !R.auto ? u : null;
}
/** The first monster a shot from u flying the way `a` (an angle) would meet, or null. */
export function firstInLine(/** @type {any} */ u, /** @type {number} */ a) {
  const dx = Math.cos(a),
    dy = Math.sin(a);
  let first = null,
    near = RAID.shootRange;
  for (const g of R.gobs) {
    if (g.dead || !delveShown(g)) continue;
    const along = (g.x - u.x) * dx + (g.y - u.y) * dy,
      off = Math.abs((g.x - u.x) * dy - (g.y - u.y) * dx);
    if (along <= 0 || along >= near || off > SHOT.wide + wider(g)) continue;
    // (Walls and houses stop a shot.)
    if (!dClear(u, g)) continue;
    first = g;
    near = along;
  }
  return first;
}
/** What the party is fighting, for u's shot: the awake monster u can reach that is nearest u's
 * living companions (nearest u, alone), or null. */
export function partyFoe(/** @type {any} */ u) {
  const mates = R.units.filter((/** @type {any} */ m) => m !== u && !m.dead),
    n = mates.length || 1,
    mid = mates.length
      ? {
          x: mates.reduce((/** @type {number} */ s, /** @type {any} */ m) => s + m.x, 0) / n,
          y: mates.reduce((/** @type {number} */ s, /** @type {any} */ m) => s + m.y, 0) / n,
        }
      : u;
  /** @type {any} */
  let foe = null,
    near = Infinity;
  for (const g of R.gobs) {
    if (g.dead || !g.aggro || !delveShown(g) || rdist(u, g) >= RAID.shootRange) continue;
    if (!dClear(u, g)) continue;
    const d = rdist(mid, g);
    if (d < near) [foe, near] = [g, d];
  }
  return foe;
}
// One shot: at what the party fights, or else the way `a`. It lands on the first in line as any shot
// of theirs does, or flies out its range.
function shoot(/** @type {any} */ u, /** @type {number} */ a) {
  const foe = partyFoe(u);
  if (foe) {
    a = Math.atan2(foe.y - u.y, foe.x - u.x);
    if (R.fire) R.fire.a = a; // (and they keep looking at it as they walk)
  }
  const g = firstInLine(u, a) || foe;
  u.face = a;
  u.cd = RAID.atkCd.ranged;
  if (g) return raidStrike(u, g);
  let far = RAID.shootRange;
  const at = () => ({ x: u.x + Math.cos(a) * far, y: u.y + Math.sin(a) * far });
  while (far > 20 && !dClear(u, at())) far -= 20;
  R.fx.push(
    u.rw
      ? { k: 'arrow', x: u.x, y: u.y, x2: at().x, y2: at().y, t: 0.18, n: u.rw.shots }
      : { k: 'bolt', x: u.x, y: u.y, x2: at().x, y2: at().y, t: 0.22, col: RCOL[u.c.role] },
  );
}
/**
 * The attack button goes down (held: true) or is let go. a: the way to shoot; left out, the way they
 * face. A press always gives one shot (or swing), however short it was. False when nobody has the
 * button (the computer plays, they sleep, or a town's defense has not begun).
 * @param {boolean} held @param {number} [a]
 */
export function raidFire(held, a) {
  const u = presser();
  if (!u) return false;
  if (!held) {
    if (R.fire) R.fire.held = false;
    return true;
  }
  if (R.mist?.sleepUntil || R.brief) return false;
  if (!aimsOwn(u)) R.rest = false; // (nobody swings sitting down)
  R.fire = { a: a ?? u.face ?? 0, held: true, owed: true, who: u.name };
  // (They no longer go after a monster they were sent at: the button is theirs to aim. Unless they are
  // being steered, `a`, for those it does not move: steering into a monster is what sent them.)
  if (u.order?.k === 'attack' && (aimsOwn(u) || (a === undefined && !u.order.bash))) u.order = null;
  return true;
}
/**
 * The leader who aims for themselves, each step of a battle: shoots if the button asks, and walks
 * where the stick leads. True when that was all of their step: in a fight they do nothing else by
 * themselves (they neither pick a monster nor step away from one).
 * @param {any} u @param {boolean} fighting @param {number} dt
 */
export function ownAim(u, fighting, dt) {
  if (!aimsOwn(u)) {
    if (u === presser()) return handStep(u, fighting, dt);
    if (u === R.lead) R.fire = R.swing = null;
    return false;
  }
  const f = R.fire;
  // (Not once more after the thumb has lifted and its one shot is paid.)
  if (f && (f.held || f.owed) && !u.cast && u.cd <= 0) {
    shoot(u, f.a);
    u.stand = R.t + STAND;
    f.owed = false;
  }
  if (f && !f.held && !f.owed) R.fire = null;
  // A spell under way, an order, or no fight: as before.
  if (u.cast || u.order || !fighting) return false;
  const walks = !!R.dest && !(u.stand > R.t);
  delveUnit(u, [], [], true, dt);
  // (They keep looking down their aim while they walk.)
  if (R.fire) u.face = R.fire.a;
  u.state = walks ? 'lead' : 'hold';
  return true;
}

// ---------- everyone else's button ----------
// Who the blade meets, swung the way `a`: the nearest in its reach and arc, as any plain blow of
// theirs lands on one. (Walls and houses stop it.)
function inSwing(/** @type {any} */ u, /** @type {number} */ a) {
  return inHand(u, (/** @type {any} */ g) => {
    const off = Math.atan2(g.y - u.y, g.x - u.x) - a;
    return Math.cos(off) >= Math.cos(SWING.arc / 2);
  });
}
// The nearest monster within the blade's reach that `ok` allows, or null.
const inHand = (/** @type {any} */ u, /** @type {(g: any) => boolean} */ ok) =>
  raidNearestGob(
    u,
    R.gobs.filter(
      (/** @type {any} */ g) =>
        !g.dead && delveShown(g) && rdist(u, g) <= SWING.reach + wider(g) && ok(g) && dClear(u, g),
    ),
  );
// One swing the way `a`: at whoever it meets, or at the air. The empty one is nothing to anyone: no
// luck is drawn, no health comes back, and it neither puts them in combat nor keeps them there (the
// owner, 26 December 2026: only engaging an enemy does). If it meets a monster, that is a plain blow
// like any other, with all that comes with one (raidStrike).
function swing(/** @type {any} */ u, /** @type {number} */ a) {
  const g = inSwing(u, a),
    at = { x: u.x + Math.cos(a) * SWING.reach, y: u.y + Math.sin(a) * SWING.reach };
  u.face = a;
  u.cd = paceOf(u);
  if (g) return raidStrike(u, g);
  R.swing = { who: u.name, a, end: R.t + SWING.time };
  const cut = nextSwing(u)?.k;
  emit('fx', 'lunge', u, at, cut);
  emit('sound', 'swing');
  R.fx.push({ k: 'slash', x: at.x, y: at.y, a, t: SWING.time, air: true, cut });
}
// A swing at the air under way: whoever steps in before it is through is hit, once.
function swingOn(/** @type {any} */ u) {
  const s = R.swing;
  if (!s) return;
  const g = s.who === u.name && R.t < s.end ? inSwing(u, s.a) : null;
  if (g) {
    R.fx = R.fx.filter((/** @type {any} */ x) => !x.air);
    raidStrike(u, g, true);
  }
  if (g || s.who !== u.name || R.t >= s.end) R.swing = null;
}
// Each step of a battle for whoever has the button and does not aim for themselves (above). A press is
// a swing, or a shot, from where they stand: it never sends them at a monster (the owner, 26 December
// 2026). For SWING.stay seconds after it their feet are the player's alone: they still strike who
// comes within reach, and go to nobody. Left alone longer than that they fight with their own sense,
// as they do unasked. True when that was all of their step.
function handStep(/** @type {any} */ u, /** @type {boolean} */ fighting, /** @type {number} */ dt) {
  swingOn(u);
  if (R.fire && R.fire.who !== u.name) R.fire = null;
  const f = R.fire,
    asked = !!f && (f.held || f.owed);
  if (asked) u.steady = R.t + SWING.stay;
  const steady = fighting && (u.steady || 0) > R.t;
  if (!u.cast && u.cd <= 0 && (asked || (steady && !u.order))) {
    // The first goes the way the button was pressed for, the next ones the way they face by then. With
    // an awake monster within reach, they turn to it, as those who aim for themselves do.
    const foe = shoots(u) ? partyFoe(u) : inHand(u, (/** @type {any} */ g) => g.aggro),
      a = foe ? Math.atan2(foe.y - u.y, foe.x - u.x) : f?.owed ? f.a : (u.face ?? 0);
    if (asked || foe) (shoots(u) ? shoot : swing)(u, a);
    // (Not for a blow they strike unasked while the player leads them away.)
    // (A tank on the move takes a short step with it: js/tankswings.js.)
    if (asked) {
      u.stand = R.t + STAND;
      stepIn(u);
    }
    if (f) f.owed = false;
  }
  stepOn(u, dt);
  if (f && !f.held && !f.owed) R.fire = null;
  if (!steady || u.cast || u.order) return false;
  // (Set to use their skills by themselves, they still do.)
  if (castsAlone(u)) {
    raidSkill(u, raidAggro());
    if (u.beh === 'healer') raidHeal(u, raidAlive(), raidAggro());
  }
  const walks = R.ex && !!R.dest;
  // (Standing, this is where they stand from now on: never back to where they last stood.)
  if (walks) delveUnit(u, [], [], true, dt);
  else u.home = { x: u.x, y: u.y };
  u.state = walks ? 'lead' : 'hold';
  return true;
}
