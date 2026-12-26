// The plain ranged attack of the champion the player leads (an Archer, a Mage or a Necromancer, while
// exploring a dungeon or the Mist). They shoot while the attack button is held, and only then. Their
// feet are the stick's the whole time: a shot never stops a step, and a step never stops a shot, so
// they can shoot behind them as they run.
// The aim (the owner's choice, 25 December 2026, later that day): with each shot they turn to what
// the party is fighting, the awake monster in their reach nearest their companions (partyFoe). With
// nothing awake in reach the shot flies the way they faced as the button went down, and takes the
// first monster on its line or nothing: that is how a sleeping pack is shot at.
// Whoever leads and fights hand to hand has the same button with nothing for it to go for: a swing in
// front of them (the end of this file). With a monster near, it goes for that one (js/raidorders.js).
// (Companions the computer plays choose their targets as before: js/raidfight.js, js/fightstand.js.
// The touch is in js/fireview.js.)
import { RAID } from './dungeons.js';
import { R, RCOL, rdist } from './raid.js';
import { wider } from './raidfight.js';
import { raidNearestGob } from './raidmove.js';
import { raidStrike } from './raidhits.js';
import { emit } from './hooks.js';
import { delveShown, delveUnit } from './delve.js';
import { dClear } from './delvewalk.js';

export const SHOT = {
  wide: 14, // how far from the shot's line a monster's middle may be, and still be hit
};
export const SWING = {
  reach: 26, // as far as their ordinary blows (and wider for a boss)
  arc: (Math.PI * 2) / 3, // a third of a circle in front of them
  time: 0.2, // how long the blade is on its way: who steps in before it is through is still hit
};

/** Whether u is the champion the player leads, with a weapon that shoots: they aim for themselves.
 * Not on a trip left to walk by itself (R.mist.auto): nobody holds the button, so they shoot as the
 * others do. */
export const aimsOwn = (/** @type {any} */ u) => ledByHand(u) && u.beh === 'ranged';
/** Whether u is the champion the player leads, and fights hand to hand: they can swing at nothing. */
export const swingsOwn = (/** @type {any} */ u) =>
  ledByHand(u) && (u.beh === 'melee' || u.beh === 'tank');
const ledByHand = (/** @type {any} */ u) =>
  !!R && !!u && R.ex && !R.auto && !R.mist?.auto && u === R.lead && !u.dead;
/** The monster the attack button sends u at: the nearest the party can see, or null. */
export const buttonFoe = (/** @type {any} */ u) =>
  raidNearestGob(
    u,
    R.gobs.filter((/** @type {any} */ o) => !o.dead && delveShown(o)),
    RAID.hitReach,
  );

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
 * face. A press always gives one shot (or swing), however short it was. False when the leader neither
 * aims for themselves nor has nothing to go for (the button then does what it did).
 * @param {boolean} held @param {number} [a]
 */
export function raidFire(held, a) {
  const u = R?.lead;
  if (!R || R.over || !(aimsOwn(u) || swingsOwn(u))) return false;
  if (!held) {
    if (R.fire) R.fire.held = false;
    return true;
  }
  if (swingsOwn(u)) {
    if (R.mist?.sleepUntil || buttonFoe(u)) return false;
    R.rest = false; // (nobody swings sitting down)
  }
  R.fire = { a: a ?? u.face ?? 0, held: true, owed: true };
  // (They no longer go after a monster they were sent at: the button is theirs to aim.)
  if (aimsOwn(u) && u.order?.k === 'attack') u.order = null;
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
    if (swingsOwn(u)) swingStep(u);
    else if (u === R.lead) R.fire = R.swing = null;
    return false;
  }
  const f = R.fire;
  // (Not once more after the thumb has lifted and its one shot is paid.)
  if (f && (f.held || f.owed) && !u.cast && u.cd <= 0) {
    shoot(u, f.a);
    f.owed = false;
  }
  if (f && !f.held && !f.owed) R.fire = null;
  // A spell under way, an order, or no fight: as before.
  if (u.cast || u.order || !fighting) return false;
  const walks = !!R.dest;
  delveUnit(u, [], [], true, dt);
  // (They keep looking down their aim while they walk.)
  if (R.fire) u.face = R.fire.a;
  u.state = walks ? 'lead' : 'hold';
  return true;
}

// ---------- the swing at nothing ----------
// Who the blade meets, swung the way `a`: the nearest in its reach and arc, as any plain blow of
// theirs lands on one. (Walls and houses stop it.)
function inSwing(/** @type {any} */ u, /** @type {number} */ a) {
  return raidNearestGob(
    u,
    R.gobs.filter((/** @type {any} */ g) => {
      if (g.dead || !delveShown(g) || rdist(u, g) > SWING.reach + wider(g)) return false;
      const off = Math.atan2(g.y - u.y, g.x - u.x) - a;
      return Math.cos(off) >= Math.cos(SWING.arc / 2) && dClear(u, g);
    }),
  );
}
// The leader who fights hand to hand, each step of a battle: swings if the button asks, at the pace of
// their blows. The swing alone is nothing to anyone: no luck is drawn, no health comes back, and it
// neither puts them in combat nor keeps them there (as a shot that hits nothing does not). If it meets
// a monster, that is a plain blow like any other, with all that comes with one (raidStrike).
function swingStep(/** @type {any} */ u) {
  const f = R.fire,
    s = R.swing;
  if (s) {
    const g = s.who === u.name && R.t < s.end ? inSwing(u, s.a) : null;
    if (g) {
      R.fx = R.fx.filter((/** @type {any} */ x) => !x.air);
      raidStrike(u, g, true);
    }
    if (g || s.who !== u.name || R.t >= s.end) R.swing = null;
  }
  if (f && (f.held || f.owed) && !u.cast && u.cd <= 0) {
    // The first goes the way the button was pressed for, the next ones the way they face by then. With
    // an awake monster within the blade's reach, they turn to it, as those who shoot do.
    const foe = raidNearestGob(
        u,
        R.gobs.filter(
          (/** @type {any} */ g) =>
            g.aggro && delveShown(g) && rdist(u, g) <= SWING.reach + wider(g) && dClear(u, g),
        ),
      ),
      a = foe ? Math.atan2(foe.y - u.y, foe.x - u.x) : f.owed ? f.a : (u.face ?? f.a),
      g = inSwing(u, a),
      at = { x: u.x + Math.cos(a) * SWING.reach, y: u.y + Math.sin(a) * SWING.reach };
    f.owed = false;
    u.face = a;
    u.cd = RAID.atkCd[u.beh];
    if (g) raidStrike(u, g);
    else {
      R.swing = { who: u.name, a, end: R.t + SWING.time };
      emit('fx', 'lunge', u, at);
      emit('sound', 'swing');
      R.fx.push({ k: 'slash', x: at.x, y: at.y, a, t: SWING.time, air: true });
    }
  }
  if (f && !f.held && !f.owed) R.fire = null;
}
