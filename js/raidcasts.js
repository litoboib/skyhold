// Fights where watching pays, part of the game's rules (docs/PORTING.md): who the player leads
// and whose skills wait for them, and how the others step out of the red circles. Called by the
// battle step (js/raidfight.js). Numbers: RAID.circle in js/dungeons.js.
import { RAID } from './dungeons.js';
import { rand } from './core.js';
import { SET, saveSet } from './settings.js';
import { t } from './text.js';
import { R, rdist } from './raid.js';
import { dangerZones, raidMoveTo, raidToast } from './raidfight.js';
import { dClear, dWalk } from './delve.js';

// ---------- who the player leads ----------
/** Whether the player steers champion u: the one picked, else (exploring) the party's leader. Nobody,
 * in a battle on auto and on a trip whose party is left to itself. */
export const byHand = u =>
  !R.auto && !R.mist?.auto && (R.sel && !R.sel.dead ? u === R.sel : !!R.ex && u === R.lead);
/** Whether u casts by themselves. The one the player leads waits for a tap, unless Settings say
 * otherwise (SET.lead). */
export const castsAlone = u => !u.manual && (SET.lead === 'self' || !byHand(u));
/** Tells the player something new, once ever on this phone: id: its line in text.js. */
export function teach(id) {
  if (R.auto || R.mist?.auto || SET.taught?.[id]) return;
  SET.taught = { ...SET.taught, [id]: 1 };
  saveSet();
  raidToast(t(id));
  R.msgT = 6;
}
/** Once in every step of a battle. */
export function castsStep(fighting) {
  if (fighting && SET.lead !== 'self' && R.units.some(u => !u.dead && byHand(u)))
    teach('raid.teach.lead');
}

// ---------- stepping out of a red circle ----------
// Whoever the player does not lead sees a circle a little late, differently late each time, then
// steps out and waits there until the blow has landed. Returns true while that is all they do.
export function stepOut(u, dt) {
  const zones = dangerZones().map(g => g.windup);
  if (!zones.length || byHand(u) || u.order?.k === 'move') {
    u.wary = u.out = null;
    return false;
  }
  const z = zones.find(z => rdist(u, z) < z.radius);
  if (!z) return !!u.out && zones.includes(u.out);
  const C = RAID.circle;
  if (u.wary?.z !== z) u.wary = { z, at: R.t + C.late[0] + rand() * C.late[1] };
  if (R.t < u.wary.at) return false;
  const p = wayOut(u, z, zones);
  if (!p) return false;
  u.out = z;
  u.cast = null;
  raidMoveTo(u, p.x, p.y, u.spd, dt);
  u.state = 'move';
  return true;
}
// The nearest spot just outside circle z that is in no other circle and can be walked to.
function wayOut(u, z, zones) {
  const a = rdist(u, z) > 1 ? Math.atan2(u.y - z.y, u.x - z.x) : u.face + Math.PI,
    far = z.radius + 6;
  for (const turn of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1, Math.PI]) {
    const p = { x: z.x + Math.cos(a + turn) * far, y: z.y + Math.sin(a + turn) * far };
    if (
      p.x > 18 &&
      p.x < R.map.w - 18 &&
      p.y > 18 &&
      p.y < R.map.h - 18 &&
      dWalk(p.x, p.y, true) &&
      dClear(u, p) &&
      !zones.some(o => rdist(p, o) < o.radius)
    )
      return p;
  }
  return null;
}
