// Gather, part of the game's rules (docs/PORTING.md): for a few seconds everyone runs to the leader
// and fights close to them. It gets a healer who is being chased to safety, and brings the foes
// after them together. The button: js/gatherview.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { R, rdist } from './raid.js';
import { raidAggro, raidAlive, raidMoveTo, raidNearestGob } from './raidfight.js';
import { teach } from './raidcasts.js';

export const GATHER = {
  time: 5, // seconds it lasts
  far: 62, // further than this from the leader, they only run...
  haste: 1.3, // ...this much faster than usual
  near: 80, // tank and melee go for monsters this close to the leader
  round: 32, // where the others stand, from the leader
};
/** Seconds of gathering left (0: they fight as usual). */
export const gathering = () => Math.max(0, (R.gather || 0) - R.t);
/** Whether the leader can call everyone: exploring, with something awake and somebody to call. */
export const canGather = () =>
  !!R?.ex &&
  !R.auto &&
  !R.over &&
  !R.mist?.auto &&
  !R.mist?.sleepUntil &&
  !!R.lead &&
  !R.lead.dead &&
  raidAlive().length > 1 &&
  R.gobs.some(g => g.aggro && !g.dead);
/** The Gather button: to me; or, tapped again, back to your own places. */
export function raidGather() {
  // (Not 0: the next step still has to let them go.)
  if (gathering()) R.gather = R.t;
  else if (canGather()) {
    R.gather = R.t + GATHER.time;
    for (const u of raidAlive())
      if (u !== R.lead) {
        u.order = null;
        u.retreat = false;
      }
    R.lead.tag = t('raid.gather.tag');
    R.lead.tagT = 1.2;
    R.fx.push({ k: 'ring', x: R.lead.x, y: R.lead.y, r: GATHER.near, t: 0.6, col: '#ffe08a' });
    emit('sound', 'gather');
  }
}
/** Once in every step of a battle. */
export function gatherStep() {
  if (gathering() && canGather()) return;
  if (R.gather) {
    R.gather = 0;
    for (const u of R.units)
      if (u.order?.gather) {
        u.order = null;
        u.home = null;
      }
  } else if (canGather()) {
    // Taught when it would first help: someone who fights from afar is chased, away from all others.
    const far = u => raidAlive().every(o => o === u || rdist(o, u) > GATHER.far * 1.5);
    if (
      raidAggro().some(
        g =>
          /healer|ranged/.test(g.tgt?.beh) &&
          !g.tgt.clone &&
          g.tgt !== R.lead &&
          rdist(g, g.tgt) < 60 &&
          far(g.tgt),
      )
    )
      teach('raid.teach.gather');
  }
}
/** Champion u's part of it: runs to the leader (true: that is all they do now), or is told what to
 * do close to them. Orders the player gives them meanwhile come first. */
export function gatherUnit(u, dt) {
  const L = R.lead;
  // (Who leads since the last leader fell gathers round nobody.)
  if (u === L && u.order?.gather) u.order = null;
  if (!gathering() || u === L || (u.order && !u.order.gather)) return false;
  if (rdist(u, L) > GATHER.far) {
    u.order = u.cast = null;
    u.state = 'gather';
    raidMoveTo(u, L.x, L.y, u.spd * GATHER.haste, dt);
    return true;
  }
  const foe =
    (u.beh === 'tank' || u.beh === 'melee') && raidNearestGob(L, raidAggro(), GATHER.near);
  if (foe) {
    if (u.order?.g !== foe) u.order = { k: 'attack', g: foe, gather: true };
    return false;
  }
  // Behind the leader, seen from the nearest foe, each on their own side.
  const g = raidNearestGob(L, raidAggro()),
    others = R.units.filter(o => o !== L),
    side = others.indexOf(u) - (others.length - 1) / 2,
    a = (g ? Math.atan2(L.y - g.y, L.x - g.x) : Math.PI / 2) + side * 1.1,
    at = { x: L.x + Math.cos(a) * GATHER.round, y: L.y + Math.sin(a) * GATHER.round };
  if (u.order?.k !== 'hold') u.order = { k: 'hold', gather: true };
  // (Only when it matters, so that nobody shuffles about under a leader who turns.)
  if (u.order.x == null || rdist(u.order, L) > GATHER.round + 12 || rdist(u.order, L) < 18)
    Object.assign(u.order, at);
  return false;
}
