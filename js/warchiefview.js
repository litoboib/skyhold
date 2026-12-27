// What the goblin warchief looks like at his moves (js/warchief.js has the rules): his own model's
// chop, sweep and war horn, each at the right moment of its clip, and what he then holds in which
// hand (js/ownarms.js makes it). Only to be seen.
import { R } from './raid.js';
import { angle } from './fightkit.js';
import { hold } from './ownmoves.js';
import { along } from './trollview.js';

// Each as [how much of the warning has passed, seconds into the clip]: the blow lands as the mark is
// full. GO: how fast the clip then goes on, and for how long.
/** @type {Record<string, [number, number][]>} */
const MOVES = {
  attack: [[0, 0.1], [0.4, 0.6], [0.85, 0.78], [1, 1.1]], // prettier-ignore
  sweep: [[0, 0.05], [0.5, 0.45], [0.85, 0.62], [1, 0.95]], // prettier-ignore
  horn: [[0, 0.6], [0.2, 1.5], [1, 2.2]], // prettier-ignore
};
const GO = { pace: 1, time: 0.55 };
/** Which clip he plays now, set to the right moment of it ('': none of these).
 * @param {any} f @param {any} g */
export function chiefMove(f, g) {
  const z = g.windup || g.cast;
  if (f.horn) for (const m of f.horn) m.visible = !!g.cast === !!m.userData.horn;
  if (!z) {
    // (The blow goes through before he stands up again.)
    const since = R.t - (f.blowEnd ?? -9);
    if (since < 0 || since > GO.time || !f.blowOf) return '';
    f.yaw = Math.PI / 2 - f.heads;
    return hold(f, f.blowOf, (MOVES[f.blowOf].at(-1)?.[1] ?? 0) + since * GO.pace);
  }
  const k = g.cast ? 'horn' : z.half == null ? 'attack' : 'sweep';
  f.blowOf = g.cast ? '' : k;
  f.blowEnd = z.end;
  f.heads = g.cast ? (g.tgt ? angle(g, g.tgt) : (g.face ?? 0)) : (z.half ?? angle(g, z));
  f.yaw = Math.PI / 2 - f.heads;
  return hold(f, k, along(MOVES[k], (R.t - z.from) / (z.end - z.from)));
}
