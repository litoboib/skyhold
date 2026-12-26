// What every drawing file needs, once: a number held between 0 and 1, a scatter that is the same every
// time, a circle and a line. Imports nothing, so any file may use it, even while it loads.

/** @typedef {CanvasRenderingContext2D} Ctx */
export const TAU = Math.PI * 2;
export const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
/**
 * A scatter: for each number n always the same number from 0 to 1, so that nothing jumps about
 * between frames. Each file that scatters has three numbers of its own: with others its marks
 * would lie elsewhere.
 * @param {number} times @param {number} plus @param {number} spread
 */
export const scatterBy = (times, plus, spread) => (/** @type {number} */ n) => {
  const v = Math.sin(n * times + plus) * spread;
  return v - Math.floor(v);
};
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
export const line = (/** @type {Ctx} */ x, /** @type {{x: number, y: number}[]} */ ...pts) => {
  x.beginPath();
  for (const p of pts) x.lineTo(p.x, p.y);
  x.stroke();
};
