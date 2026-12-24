// Dashing out of harm's way: how far and which way the champion you play can go. Sliding down on the big
// attack button starts it (js/slidedash.js), the way the player pushes the stick. raidDash
// (js/raidfight.js) carries it out: while it lasts no blow lands on them, and a red circle that goes off
// meanwhile counts only if it holds the spot they are dashing to.
import { R, rdist } from './raid.js';
import { dClear, dWalk } from './delve.js';
import { dangerZones, raidAggro, raidDash, raidNearestGob } from './raidfight.js';

export const DASH = {
  far: 65, // how far, in level units
  time: 0.23, // seconds it takes at most
  speed: 390, // level units a second
  wait: 4, // seconds from one dash to the next
  least: 12, // with less free ground than this there is no room
};
/** Whether champions can dash at all now: exploring, awake, and the battle running. */
export function canDash() {
  return !!R && !R.over && R.ex && !R.auto && !!R.speed && !R.packing && !R.mist?.sleepUntil;
}
/** How long until champion u can dash again (seconds, 0 when they can). @param {any} u */
export const dashWait = u => Math.max(0, (u?.readyStep || 0) - R.t);

const spot = (u, a, d) => ({ x: u.x + d * Math.cos(a), y: u.y + d * Math.sin(a) });
/** Whether a champion may dash to p: on the map, on open floor, with nothing in the way.
 * @param {any} u @param {{ x: number, y: number }} p */
export const dashFree = (u, p) =>
  p.x >= 18 &&
  p.x <= R.map.w - 18 &&
  p.y >= 18 &&
  p.y <= R.map.h - 18 &&
  dWalk(p.x, p.y, true) &&
  dClear(u, p);

/** Whether champion u stands in a red circle. @param {any} u */
export const inDanger = u => dangerZones().some(g => rdist(u, g.windup) < g.windup.radius);
/** The angle away from what threatens champion u: the red circle they stand in, else the nearest
 * monster awake (null: nothing does). @param {any} u @returns {number | null} */
export function awayFrom(u) {
  const source =
    dangerZones().find(g => rdist(u, g.windup) < g.windup.radius) || raidNearestGob(u, raidAggro());
  return source ? Math.atan2(u.y - source.y, u.x - source.x) : null;
}
/** Where a champion may get away to, the best first: a full dash that way or, failing that, any other
 * way, but never into a red circle. @param {any} u @param {number} a */
export function awaySpots(u, a) {
  const zones = dangerZones();
  return [0, 1, -1, 1.57, -1.57, 2, -2, Math.PI]
    .map(turn => spot(u, a + turn, DASH.far))
    .filter(p => !zones.some(g => rdist(p, g.windup) < g.windup.radius));
}
// How much of a full dash is free at angle a, looking every 5 units (closed doors are in the way).
function freeWay(u, a) {
  let d = 0;
  while (d < DASH.far) {
    const p = spot(u, a, d + 5);
    if (!dWalk(p.x, p.y) || !dashFree(u, p)) break;
    d += 5;
  }
  return d;
}
/** Where a dash the player steers at angle a ends: as far as is free that way or, where slipping
 * along a wall gets them clearly further that way, there (null: no room).
 * @param {any} u @param {number} a */
export function steerSpot(u, a) {
  let best = { a, d: freeWay(u, a) },
    gain = best.d;
  if (gain < DASH.far)
    for (let turn = 0.2; turn < 1.3; turn += 0.2)
      for (const side of [a + turn, a - turn]) {
        const d = freeWay(u, side),
          on = d * Math.cos(turn);
        if (on > gain + 5) {
          best = { a: side, d };
          gain = on;
        }
      }
  return best.d < DASH.least ? null : spot(u, best.a, best.d);
}
/** Champion u dashes the way the player steers (dir: a direction one long). Steered by nobody (null),
 * they get away from the nearest threat, or go the way they face. Says what
 * came of it: 'dash', 'wait' (too soon after the last), 'room' (there is none) or 'no' (not now).
 * @param {any} u @param {number[] | null} dir */
export function steerDash(u, dir) {
  if (!u || u.dead || !canDash()) return 'no';
  if (dashWait(u) > 0) return 'wait';
  const away = dir ? null : awayFrom(u),
    a = dir ? Math.atan2(dir[1], dir[0]) : (away ?? u.face ?? 0),
    spots = away === null ? [] : awaySpots(u, away),
    on = steerSpot(u, a);
  if (on) spots.push(on);
  raidDash(u, spots, !!dir);
  return u.dash ? 'dash' : 'room';
}
