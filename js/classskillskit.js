// The pen that draws each class's own skills (js/classskillsfx.js on the floor and on the body,
// js/classskillsover.js over the floor): the battle's clock, how far a mark is through its time, and
// circles, spokes, streaks and inked lines.
import { R } from './raid.js';
import { fxOn } from './fx.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
export const TAU = Math.PI * 2;
export const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
export const scatter = (/** @type {number} */ n) => {
  const v = Math.sin(n * 53.3 + 7.9) * 31415.93;
  return v - Math.floor(v);
};
export const clock = () => (fxOn() ? R.t : 0);
// How far a mark is through its time, 0 to 1 (Animations off: as it looks in the middle).
export const through = (/** @type {any} */ f) => (fxOn() ? 1 - clamp(f.t / f.full) : 0.4);
// Strong at once, and gone softly in its last quarter second.
export const fade = (/** @type {any} */ f) => Math.min(1, f.t * 4);
// Where the mark is: with whoever wears it.
export const place = (/** @type {any} */ f) =>
  f.on ? { x: f.on.x, y: f.on.y } : { x: f.x, y: f.y };
export function circle(
  /** @type {Ctx} */ x,
  /** @type {any} */ p,
  /** @type {number} */ r,
  from = 0,
  to = TAU,
) {
  x.beginPath();
  x.arc(p.x, p.y, Math.max(1, r), from, to);
}
// n points round p, each joined from the distance `a` to the distance `b`, turned by `lean`.
export function spokes(
  /** @type {Ctx} */ x,
  /** @type {any} */ p,
  /** @type {number} */ n,
  /** @type {number} */ a,
  /** @type {number} */ b,
  turn = 0,
  lean = 0,
) {
  x.beginPath();
  for (let i = 0; i < n; i++) {
    const c = turn + (i / n) * TAU;
    x.moveTo(p.x + Math.cos(c) * a, p.y + Math.sin(c) * a);
    x.lineTo(p.x + Math.cos(c + lean) * b, p.y + Math.sin(c + lean) * b);
  }
  x.stroke();
}
// A long blade of light from one spot to another, `w` wide at its head.
export function streak(
  /** @type {Ctx} */ x,
  /** @type {any} */ a,
  /** @type {any} */ b,
  /** @type {number} */ w,
) {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1,
    sx = (-(b.y - a.y) / d) * w,
    sy = ((b.x - a.x) / d) * w;
  x.beginPath();
  x.moveTo(a.x, a.y);
  x.lineTo(b.x + sx, b.y + sy);
  x.lineTo(b.x - sx, b.y - sy);
  x.fill();
}

export const line = (/** @type {Ctx} */ x, /** @type {{x: number, y: number}[]} */ ...pts) => {
  x.beginPath();
  for (const p of pts) x.lineTo(p.x, p.y);
  x.stroke();
};
// Lines drawn twice: a dark edge first, so that they show on any ground.
export function inked(
  /** @type {Ctx} */ x,
  /** @type {string} */ col,
  /** @type {number} */ wide,
  /** @type {() => void} */ draw,
) {
  x.strokeStyle = 'rgba(12,8,6,.8)';
  x.lineWidth = wide + 2.5;
  draw();
  x.strokeStyle = col;
  x.lineWidth = wide;
  draw();
}
