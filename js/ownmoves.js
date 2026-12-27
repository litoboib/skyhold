// How a monster with a model of its own moves (`pack` in its look, js/monsters.js): its feet keep
// step with the ground, its blow is the swing alone, and it falls at once. Only to be seen. The
// Granary Troll's moves are his own (js/trollview.js).
import { R } from './raid.js';
import { T3S } from './dom.js';
import { clamp } from './drawkit.js';
import { isTroll } from './troll.js';
import { trollMove } from './trollview.js';

/** For each model: how far its feet go in a second of its walk and its run, its swing (`from` seconds
 * into the clip, `pace` times as fast, for `time` seconds) and its fall.
 * @type {Record<string, { walk: number, run: number, blow: { from: number, pace: number, time: number }, fall: { from: number, pace: number } }>} */
const MOVES = {
  goblin: {
    ...{ walk: 0.8, run: 2.3 },
    blow: { from: 0.36, pace: 1.3, time: 0.5 },
    fall: { from: 1, pace: 1.6 },
  },
};
const RUNS = 1.5; // from this many times its walk it runs
/** Which clip its model plays now. want: what any monster would; moved: how far it came, in level
 * units, in the last dt seconds. @param {any} f @param {any} g @param {string} want
 * @param {number} moved @param {number} dt */
export function ownMove(f, g, want, moved, dt) {
  if (isTroll(g)) return trollMove(f, g, want);
  const M = MOVES[f.t?.pack];
  if (!M) return want;
  if (g.dead) {
    const a = f.act.death;
    a.setEffectiveTimeScale(M.fall.pace);
    // (d3Play starts a clip from its beginning: it is moved on with the next picture.)
    if (f.cur === 'death' && !f.fell) {
      a.time = Math.max(a.time, M.fall.from);
      f.fell = true;
    }
    return want;
  }
  f.fell = false;
  const since = R.t - (g.lgAt ?? -9);
  if (since < M.blow.time) {
    f.atkT = 0;
    f.act.attack.setEffectiveTimeScale(0);
    if (f.cur === 'attack') f.act.attack.time = M.blow.from + since * M.blow.pace;
    return 'attack';
  }
  if (want !== 'walk') return want === 'attack' ? 'idle' : want;
  if (dt > 0) {
    // (Put down somewhere else, it did not run there.)
    const v = Math.min((moved * T3S) / dt, M.run * 1.5);
    f.speed = f.speed ? f.speed + (v - f.speed) * clamp(dt / 0.12) : v;
  }
  const k = f.speed > M.walk * RUNS ? 'run' : 'walk';
  f.act[k].setEffectiveTimeScale(Math.max(0.6, Math.min(1.5, f.speed / M[k] || 1)));
  return k;
}
