// What the Granary Troll looks like at his moves (js/troll.js has the rules): how he rears up and
// bends in 3D, the sack in the air, and his name over his health. Only to be seen.
import { R } from './raid.js';
import { fxOn } from './fx.js';
import { clamp } from './drawkit.js';
import { isTroll } from './troll.js';
import { gobName } from './roadside.js';

/** @typedef {CanvasRenderingContext2D} Ctx */

// How far he leans, in radians: back as he gathers for a blow, forward with his fists in the ground
// (his stand-in body only: his own model has moves for these).
const LEAN = { back: -0.38, down: 0.62, run: 0.3, dazed: -0.16, pace: 9 };
// His own model's moves, each as [how much of the warning has passed, seconds into the clip]: the
// fists go up at once, wait there, and are down as the circle is full.
/** @type {Record<string, [number, number][]>} */
const MOVES = {
  slam: [[0, 0.1], [0.3, 0.8], [0.8, 1.35], [1, 2.05]], // prettier-ignore
  throw: [[0, 0.5], [0.25, 1.2], [0.6, 2.75], [1, 4]], // prettier-ignore
  roar: [[0, 0], [0.5, 0.65], [1, 1.05]], // prettier-ignore
};
// An ordinary blow: the swing alone, `from` seconds into its clip. PACE: how fast his feet go, so that
// they keep step with the ground.
const BLOW = { from: 0.9, pace: 1.7, time: 0.75 },
  PACE = { walk: 0.75, run: 2 };
const STUCK = { at: 2.2, up: 0.5 }; // his fists stay at `at`, and he rises in the last `up` seconds
/** Where in its clip a move is, `q` of the way through its warning.
 * @param {[number, number][]} keys @param {number} q */
export function along(keys, q) {
  const i = Math.max(1, keys.findIndex(k => k[0] >= q) || 1),
    [a, b] = [keys[i - 1], keys[i]];
  return a[1] + (b[1] - a[1]) * clamp((q - a[0]) / (b[0] - a[0]));
}
/** Which clip his own model plays now, set to the right moment of it. want: what a monster would.
 * @param {any} f @param {any} g @param {string} want */
export function trollMove(f, g, want) {
  if (!isTroll(g) || g.dead) return want;
  const z = g.windup,
    way = (/** @type {any} */ w) => clamp((R.t - w.from) / (w.end - w.from));
  let k = '',
    at = 0;
  if (z)
    [k, at] = g.act === 'sack' ? ['throw', along(MOVES.throw, way(z))] : ['slam', along(MOVES.slam, way(z))]; // prettier-ignore
  else if (g.charge) k = 'run';
  else if (g.aim) [k, at] = ['roar', along(MOVES.roar, way(g.aim))];
  else if (g.daze > 0 && g.act === 'slam')
    [k, at] = ['slam', STUCK.at + Math.max(0, STUCK.up - g.daze) * 1.5];
  else if (R.t - (g.lgAt ?? -9) < BLOW.time)
    [k, at] = ['attack', BLOW.from + (R.t - g.lgAt) * BLOW.pace];
  k ||= want;
  if (k === 'walk' || k === 'run') f.act[k].setEffectiveTimeScale(PACE[k]);
  if (k === want && k !== 'attack') return k;
  f.atkT = 0;
  if (k === 'run') return k;
  f.act[k].setEffectiveTimeScale(0);
  // (d3Play starts a clip from its beginning: the moment is set again with every picture.)
  if (f.cur === k) f.act[k].time = at;
  return k;
}
/** Each frame, after his figure f has moved: which way he faces and how he leans. @param {any} f
 * @param {any} g @param {number} dt */
export function trollPose(f, g, dt) {
  if (!isTroll(g)) return;
  let to = 0;
  if (!g.dead) {
    const z = g.windup;
    if (z || g.aim || g.daze > 0) f.yaw = Math.PI / 2 - g.heads;
    if (f.own) to = g.daze > 0 && g.act !== 'slam' ? LEAN.dazed : 0;
    else if (z) to = LEAN.back * Math.min(1, ((R.t - z.from) / (z.end - z.from)) * 1.6);
    else if (g.charge) to = LEAN.run;
    else if (g.aim) to = LEAN.back / 2;
    else if (g.daze > 0) to = g.act === 'slam' ? LEAN.down : LEAN.dazed;
  }
  f.lean = (f.lean || 0) + (to - (f.lean || 0)) * (fxOn() ? Math.min(1, dt * LEAN.pace) : 1);
  f.g.rotation.x = f.lean * Math.cos(f.yaw);
  f.g.rotation.z = -f.lean * Math.sin(f.yaw);
}
/** The sack he has thrown, on its way: a grain sack turning over in an arc, its shadow under it.
 * @param {Ctx} x @param {any} f @param {(x: number, h: number, y: number) => { x: number, y: number }} scr
 * @param {number} size */
export function sackMark(x, f, scr, size) {
  const q = clamp(1 - f.t / f.all),
    px = f.x + (f.x2 - f.x) * q,
    py = f.y + (f.y2 - f.y) * q,
    under = scr(px, 0, py),
    p = scr(px, 1.9 * (1 - q) + 0.3 + Math.sin(q * Math.PI) * 1.5, py);
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.beginPath();
  x.ellipse(under.x, under.y, 13 * size, 6 * size, 0, 0, Math.PI * 2);
  x.fill();
  x.save();
  x.translate(p.x, p.y);
  x.rotate(q * 7);
  x.scale(size, size);
  x.fillStyle = '#b08d57';
  x.strokeStyle = '#4a3418';
  x.lineWidth = 2;
  x.beginPath();
  x.ellipse(0, 2, 11, 13, 0, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  // Its neck, tied with a string.
  x.fillStyle = '#c9a76d';
  x.beginPath();
  x.moveTo(-6, -17);
  x.lineTo(6, -17);
  x.lineTo(3, -10);
  x.lineTo(-3, -10);
  x.closePath();
  x.fill();
  x.stroke();
  x.restore();
}
/** A mini boss's name, over its bar. @param {Ctx} x @param {any} g
 * @param {{ x: number, y: number }} p @param {number} size */
export function trollName(x, g, p, size) {
  const name = (g.mini || g.named) && gobName(g);
  if (!name) return;
  x.save();
  x.font = `700 ${Math.round(13 * size)}px "Nunito Sans", system-ui, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'alphabetic';
  x.lineJoin = 'round';
  x.strokeStyle = 'rgba(12,9,6,.9)';
  x.lineWidth = 3.2;
  x.fillStyle = g.daze > 0 ? '#ffde78' : '#f3dfae';
  x.strokeText(name, p.x, p.y - 6);
  x.fillText(name, p.x, p.y - 6);
  x.restore();
}
