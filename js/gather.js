// "Stay close", part of the game's rules (docs/PORTING.md): a switch. While it is on, everyone runs to
// the leader when a fight starts and fights close to them; it stays on from fight to fight, until
// tapped again or the level or trip ends. (It was a call that lasted 5 seconds: tapped in need it
// helped nobody, but a party that stayed close lost fewer: docs/proposals/FIGHTS_NEXT.md, section F.)
// R.close: switched on. R.closing: at work now. R.closeRest: until when they take a breath. The button: js/gatherview.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { R, rdist } from './raid.js';
import { raidAggro, raidAlive } from './raidfight.js';
import { raidMoveTo, raidNearestGob } from './raidmove.js';
import { teach } from './raidcasts.js';

export const GATHER = {
  every: 5, // seconds they keep close before a breath...
  breath: 0.25, // ...of this long, in which each does as they would alone
  far: 62, // further than this from the leader, they only run...
  haste: 1.3, // ...this much faster than usual
  near: 80, // tank and melee go for monsters this close to the leader
  round: 32, // where the others stand, from the leader
};
/** Whether the switch is on and has something to do: for the button and the ring on the ground. */
export const closeOn = () => !!R.close && canGather();
/** Whether everyone keeps to the leader at this moment (not during a breath: GATHER.every). */
export const gathering = () => closeOn() && R.t >= (R.closeRest || 0);
/** Whether there is anyone to keep close: exploring, with something awake and somebody to call. */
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
// Everyone is called: what they were doing is dropped, and whoever had fallen back comes too.
function call() {
  R.closing = true;
  R.closeAt = R.t;
  for (const u of raidAlive())
    if (u !== R.lead) {
      u.order = null;
      u.retreat = false;
    }
}
// Nobody is left standing where it put them.
function letGo() {
  R.closing = false;
  for (const u of R.units)
    if (u.order?.gather) {
      u.order = null;
      u.home = null;
    }
}
/** The Stay close button: to me, and stay; or, tapped again, back to your own places. */
export function raidGather() {
  if (!canGather()) return;
  R.close = !R.close;
  R.closeRest = 0;
  if (!R.close) return; // (the next step lets them go)
  call();
  R.lead.tag = t('raid.gather.tag');
  R.lead.tagT = 1.2;
  R.fx.push({ k: 'ring', x: R.lead.x, y: R.lead.y, r: GATHER.near, t: 0.6, col: '#ffe08a' });
  emit('sound', 'gather');
}
/** Once in every step of a battle. */
export function gatherStep() {
  if (closeOn()) {
    // Held to their places without a break they did worse than left alone (measured): every few
    // seconds they are let go for a moment, to step away or fall back, and called again.
    if (R.closing && R.t - R.closeAt >= GATHER.every) {
      letGo();
      R.closeRest = R.t + GATHER.breath;
    } else if (!R.closing && gathering()) call();
    return;
  }
  if (R.closing) letGo();
  else if (canGather()) {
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
