// The plain ranged attack of the champion the player leads (an Archer, a Mage or a Necromancer, while
// exploring a dungeon or the Mist). They shoot while the attack button is held, and only then: the
// way they faced as the button went down, and that way it stays until the button is let go. The shot
// flies straight and takes the first monster on its line within range, or nothing: it picks no
// monster and follows none. Their feet are the stick's the whole time: a shot never stops a step,
// and a step never stops a shot. (Companions the computer plays choose their targets as before:
// js/raidfight.js, js/fightstand.js. The touch is in js/fireview.js.)
// The owner's choice (25 December 2026): the aim is the way they face, and never snaps to a monster.
import { RAID } from './dungeons.js';
import { R, RCOL } from './raid.js';
import { wider } from './raidfight.js';
import { raidStrike } from './raidhits.js';
import { delveShown, delveUnit } from './delve.js';
import { dClear } from './delvewalk.js';

export const SHOT = {
  wide: 14, // how far from the shot's line a monster's middle may be, and still be hit
};

/** Whether u is the champion the player leads, with a weapon that shoots: they aim for themselves. */
export const aimsOwn = (/** @type {any} */ u) =>
  !!R && !!u && R.ex && !R.auto && u === R.lead && u.beh === 'ranged' && !u.dead;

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
// One shot that way: it lands on the first in line as any shot of theirs does, or flies out its range.
function shoot(/** @type {any} */ u, /** @type {number} */ a) {
  const g = firstInLine(u, a);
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
 * face. A press always gives one shot, however short it was. False when the leader does not aim for
 * themselves (the button then does what it did).
 * @param {boolean} held @param {number} [a]
 */
export function raidFire(held, a) {
  const u = R?.lead;
  if (!R || R.over || !aimsOwn(u)) return false;
  if (!held) {
    if (R.fire) R.fire.held = false;
    return true;
  }
  R.fire = { a: a ?? u.face ?? 0, held: true, owed: true };
  // (They no longer go after a monster they were sent at: the button is theirs to aim.)
  if (u.order?.k === 'attack') u.order = null;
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
    if (u === R.lead) R.fire = null;
    return false;
  }
  const f = R.fire;
  if (f && !u.cast && u.cd <= 0) {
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
