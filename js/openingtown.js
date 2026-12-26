// The arrival in the town (js/openingview.js): you stand in front of the portal on the Great
// Square, townspeople cheer round you, and one of them brings a weapon. The town itself is the one
// you walk in afterwards (js/square3d.js); here are only the people of that moment and the camera's
// place. Without 3D there is a drawn picture instead (crowdOver is false).
import { S, allC } from './core.js';
import { SET } from './settings.js';
import { shadeBody } from './shade3d.js';
import { SQ, SQV, sqStand } from './square3d.js';
import { lens } from './square3dview.js';
import { heightAt } from './stonebridgeground.js';
import { placeDoor, placeSpots } from './stonebridgespots.js';
import { t3Free } from './town3dfree.js';
import { GROWN } from './stonebridge.js';
import { t3Man, t3Pace, t3Stale, townTall } from './town3dfig.js';
import { townView } from './townwalk.js';
import { cheer, uncheer } from './openingstage.js';

// Where they stand: how far to the side of the way out of the portal (radians) and how far off.
// (On the screen the way out is down and to the right, and the words lie over what is further down:
// so most of them stand to the right and behind.)
const ROUND = [
  [0.8, 1.75],
  [-0.2, 1.9],
  [1.35, 1.9],
  [0.35, 1.75],
  [1.1, 2.6],
  [-1.85, 1.6],
  [0.62, 2.7],
  [1.6, 2.75],
];
const COLOURS = ['#a8743a', '#5d6b78', '#7a8c4a', '#a65a48', '#c2b490', '#6d5a8c', '#4f7f86'];
/** @type {Champion[]} */
const people = [];
/** One of the townspeople, as a champion's shape, for the figures. Number 1 brings the weapon. */
export function townsman(/** @type {number} */ i) {
  return (people[i] ||= /** @type {any} */ ({
    ...{ name: 'Townsperson ' + i, role: 'damage', star: 1, tier: 0, hero: true, plain: true },
    col: COLOURS[i % COLOURS.length],
    look: { frame: 1 + ((i + 1) % 2), cut: (i * 3) % 6, hair: 1 + ((i * 3) % 6), skin: i % 4 },
    ...{ eq: {}, inv: [] },
  }));
}

/** @type {{ figs: any[], raf: number, last: number, t: number, mode: string, near: number,
 *   lens: number, door: any, since: number } | null} */
let on = null;
/** Whether the town is there to be seen (3D runs); else the picture is drawn. */
export const crowdOver = () => townView() === 'walk';
let since = 0;
/** Whether the town is still on its way: the portal's light hides that, though not for ever. */
export function crowdLoading() {
  if (!crowdOver()) return false;
  if (SQ.scene && SQ.nearLoaded >= SQ.near) {
    since = 0;
    return false;
  }
  since ||= performance.now();
  return performance.now() - since < SQV.wait + 5000;
}
/** mode: 'cheer', 'gift' (one steps up with the weapon), or 'none' (only you, by the portal). */
export function crowdShow(/** @type {string} */ mode) {
  if (!crowdOver()) return crowdEnd();
  if (!on) {
    const door = placeDoor(placeSpots(S.plots).portal);
    on = {
      ...{ figs: [], raf: requestAnimationFrame(frame), last: 0, t: 0, mode, near: 0 },
      ...{ lens: lens.distance, door, since: 0 },
    };
    sqStand(door.x, door.z);
    SQ.yaw = Math.atan2(door.fx, door.fz);
    if (SQ.look) SQ.look.set(door.x, heightAt(door.x, door.z), door.z);
    lens.distance = 0.8 * GROWN; // (as near to them as when they were smaller)
    lens.angle = 0;
  }
  on.mode = mode;
}
export function crowdEnd() {
  if (!on) return;
  cancelAnimationFrame(on.raf);
  lens.distance = on.lens;
  for (const f of on.figs) {
    f.g.removeFromParent();
    t3Free(f.g);
  }
  on = null;
}
/** How many of them stand there: tests look here. */
export const crowdSize = () => on?.figs.length || 0;

function frame(/** @type {number} */ now) {
  const s = on;
  if (!s) return;
  s.raf = requestAnimationFrame(frame);
  SQ.dir = null; // (nobody walks off in the middle of it)
  if (!SQ.scene || document.hidden) return;
  const dt = Math.min(0.05, s.last ? (now - s.last) / 1000 : 0),
    calm = SET.anim === false,
    { door } = s,
    out = Math.atan2(door.fx, door.fz);
  s.last = now;
  s.t += dt;
  if (s.mode === 'none') return;
  // One a frame, so that the light does not stutter.
  if (s.figs.length < ROUND.length) {
    const f = t3Man({ c: townsman(s.figs.length), x: 0, y: 0 }, SQ.scene);
    f.ring.visible = false;
    townTall(f);
    shadeBody(f.g);
    s.figs.push(f);
  }
  // The weapon is in the smith's hands until it is in yours.
  const smith = townsman(1),
    gift = S.opening?.gift || null;
  if ((smith.eq || {}).main !== gift) {
    smith.eq = { main: gift };
    const f = s.figs[1];
    if (f && t3Stale(f, smith)) {
      f.g.removeFromParent();
      t3Free(f.g);
      s.figs[1] = t3Man({ c: smith, x: 0, y: 0 }, SQ.scene);
      s.figs[1].ring.visible = false;
      townTall(s.figs[1]);
      shadeBody(s.figs[1].g);
    }
  }
  const nearer = s.mode === 'gift' && gift ? 1 : 0;
  s.near += (nearer - s.near) * (calm ? 1 : Math.min(1, dt * 2.5));
  s.figs.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const [a, r] = ROUND[i],
      gives = i === 1,
      far = gives ? r - (r - 0.85) * s.near : r,
      way = out + a * (gives ? 1 - s.near : 1),
      x = door.x + Math.sin(way) * far,
      z = door.z + Math.cos(way) * far;
    f.g.position.set(x, heightAt(x, z), z);
    f.o.rotation.y = Math.atan2(door.x - x, door.z - z);
    uncheer(f);
    t3Pace(f, gives && Math.abs(nearer - s.near) > 0.08 ? 'walk' : 'idle');
    f.mixer.update(calm ? 0 : dt);
    if (calm || (gives && gift)) return;
    // Loud at first, then a hand up here and there.
    const loud = s.mode === 'cheer' ? 1 : 0.25 + 0.25 * Math.sin(s.t * 0.7 + i * 2),
      own = 0.5 + 0.5 * Math.sin(s.t * (0.9 + i * 0.13) + i * 1.7);
    if (loud * own > 0.12) cheer(f, s.t + i * 0.37, Math.min(1, loud * own * 1.6));
  });
}
/** The faces of those who cheer, for the drawn picture. */
export const crowdFaces = () => [2, 3, 0, 4, 5].map(townsman);
/** The one who has just arrived. */
export const arrived = () => allC().find(c => c.hero);
