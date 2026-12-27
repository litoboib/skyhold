// How a monster with a model of its own moves (`pack` in its look, js/monsters.js): its feet keep
// step with the ground, its blow is the swing alone, and it falls at once. Only to be seen. The
// Granary Troll's moves are his own (js/trollview.js).
import { R } from './raid.js';
import { T3S } from './dom.js';
import { clamp } from './drawkit.js';
import { isTroll } from './troll.js';
import { trollMove } from './trollview.js';
import { ownGear } from './ownarms.js';
import { isChief } from './warchief.js';
import { chiefMove } from './warchiefview.js';

/**
 * For each model: how far its feet go in a second of its walk and its run, its blow (`from` seconds
 * into the clip, `pace` times as fast, for `time` seconds) and its fall. bow: it carries one, and its
 * `shoot` clip is held at that moment while it aims and as it shoots. chant: where its `chant` clip is
 * as a chant begins, once its hands are up, and as it ends. crouch: how far into its `crouch` clip the
 * powder goblin curls up on its circle, its keg on top.
 * @typedef {{ walk: number, run: number, blow: { from: number, pace: number, time: number },
 *   fall: { from: number, pace: number }, bow?: boolean, chant?: number[], crouch?: number }} Moves
 */
const STEPS = { walk: 0.8, run: 2.3 },
  FALL = { from: 1, pace: 1.6 };
/** @type {Record<string, Moves>} */
const MOVES = {
  goblin: { ...STEPS, blow: { from: 0.36, pace: 1.3, time: 0.5 }, fall: FALL },
  'goblin-archer': { ...STEPS, blow: { from: 0.45, pace: 0, time: 0.5 }, fall: FALL, bow: true },
  'goblin-powder': {
    ...{ ...STEPS, blow: { from: 0.36, pace: 1.3, time: 0.5 }, fall: FALL },
    crouch: 1.3,
  },
  'goblin-shaman': {
    ...{ ...STEPS, blow: { from: 1.05, pace: 1.3, time: 0.5 }, fall: FALL },
    chant: [0.4, 1.3, 2.4],
  },
  'goblin-knight': {
    ...{ walk: 0.9, run: 2.6, blow: { from: 0.45, pace: 1.2, time: 0.5 } },
    fall: FALL,
  },
  // (The same steps on longer legs.)
  'goblin-warchief': {
    ...{ walk: 1.3, run: 3.7, blow: { from: 0.7, pace: 1.6, time: 0.6 } },
    fall: FALL,
  },
};
/** Clip k of figure f, held at this moment of it. (d3Play starts a clip from its beginning: the moment
 * is set again with every picture.) @param {any} f @param {string} k @param {number} at */
export function hold(f, k, at) {
  f.atkT = 0;
  f.act[k].setEffectiveTimeScale(0);
  if (f.cur === k) f.act[k].time = Math.max(0, at);
  return k;
}
const RUNS = 1.5; // from this many times its walk it runs
/** Which clip its model plays now. want: what any monster would; moved: how far it came, in level
 * units, in the last dt seconds. @param {any} f @param {any} g @param {string} want
 * @param {number} moved @param {number} dt */
export function ownMove(f, g, want, moved, dt) {
  if (isTroll(g)) return trollMove(f, g, want);
  const M = MOVES[f.t?.pack];
  if (!M) return want;
  if (f.awaits) ownGear(f);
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
  if (isChief(g)) {
    const k = chiefMove(f, g);
    if (k) return k;
  }
  if (M.crouch && g.fuse && g.windup)
    return hold(f, 'crouch', M.crouch * clamp((R.t - g.windup.from) / 0.5));
  if (M.chant && g.cast) {
    const q = (R.t - g.cast.from) / (g.cast.end - g.cast.from),
      [a, b, c] = M.chant;
    if (g.tgt) f.yaw = Math.atan2(g.tgt.x - g.x, g.tgt.y - g.y);
    return hold(f, 'chant', q < 0.2 ? a + ((b - a) * q) / 0.2 : b + ((c - b) * (q - 0.2)) / 0.8);
  }
  const since = R.t - (g.lgAt ?? -9);
  // (An archer aiming along its red line looks down it, js/goblintricks.js.)
  if (M.bow && g.aim) f.yaw = Math.atan2(Math.cos(g.aim.a), Math.sin(g.aim.a));
  if (since < M.blow.time || (M.bow && g.aim)) {
    return hold(f, g.rng ? 'shoot' : 'attack', M.blow.from + since * M.blow.pace);
  }
  if (want !== 'walk') return want === 'attack' || want === 'shoot' ? 'idle' : want;
  if (dt > 0) {
    // (Put down somewhere else, it did not run there.)
    const v = Math.min((moved * T3S) / dt, M.run * 1.5);
    f.speed = f.speed ? f.speed + (v - f.speed) * clamp(dt / 0.12) : v;
  }
  const k = f.speed > M.walk * RUNS ? 'run' : 'walk';
  f.act[k].setEffectiveTimeScale(Math.max(0.6, Math.min(1.5, f.speed / M[k] || 1)));
  return k;
}
