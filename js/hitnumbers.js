// Damage numbers in a battle, which keep clear of each other: each is written once and then shown as
// a picture. Shared by the flat map (js/raiddraw.js) and the 3D battle (js/delve3dframe.js). The
// other marks of a blow are in js/hitfx.js.
import { R } from './raid.js';
import { fxOn } from './fx.js';
import { crowded } from './castmarks.js';
import { ctx2d } from './dom.js';

/** @typedef {CanvasRenderingContext2D} Ctx */

// ---------- damage numbers ----------
// Where a number may go when its place is taken: to either side, then in rows above.
const SPOTS = [0, 1, 2, 3].flatMap(row => [0, 1, -1, 2, -2].map(k => [k * 1.7, row * -1.1]));
/** The place each number took when it first showed, which it keeps. */
const spots = new WeakMap();
// A number is written once, outlined, and then shown as a picture: letters with an outline are slow
// to draw, and the same few numbers come again and again.
/** @type {Map<string, HTMLCanvasElement>} */
const written = new Map();
const PICTURES = 90;
/** @param {string} s @param {string} col @param {number} px @param {boolean} big */
function numberPic(s, col, px, big) {
  const key = `${s}|${col}|${px}|${big}`;
  let cv = written.get(key);
  if (cv) return cv;
  if (written.size >= PICTURES) written.delete([...written.keys()][0]);
  cv = document.createElement('canvas');
  const x = ctx2d(cv),
    font = `${big ? 900 : 800} ${px}px "Nunito Sans", system-ui, sans-serif`;
  x.font = font;
  cv.width = Math.ceil(x.measureText(s).width + px * 0.5);
  cv.height = Math.ceil(px * 1.5);
  x.font = font; // (a new size forgets it)
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.lineJoin = 'round';
  x.lineWidth = px * 0.24;
  x.strokeStyle = 'rgba(8,5,4,.9)';
  x.strokeText(s, cv.width / 2, cv.height / 2);
  x.fillStyle = col;
  x.fillText(s, cv.width / 2, cv.height / 2);
  written.set(key, cv);
  return cv;
}
/**
 * The numbers over the fight. place: where on the canvas a spot on the ground is; size: the
 * letters' height (a critical hit's are larger, and settle).
 * @param {Ctx} x @param {(t: {x: number, y: number}) => {x: number, y: number}} place
 * @param {number} size
 */
export function hitNumbers(x, place, size) {
  if (!R.txt.length) return;
  const moves = fxOn(),
    sharp = x.getTransform().a, // the screen's own dots to one of the canvas's units
    /** @type {{x: number, y: number, w: number, h: number}[]} */
    taken = [];
  // In a crowd the plain blows and the wounds are small and faint: what your champions lose and
  // gain, and the heavy blows, are what to look at.
  const crowd = crowded();
  for (const t of R.txt) {
    const wounds = t.col === '#ff4d5e', // (health lost every second: small, it comes often)
      minor = crowd && (wounds || t.col === '#fff'),
      px = size * (minor ? 0.8 : t.big ? (crowd ? 1.15 : 1.35) : wounds ? 0.88 : 1),
      // Crits pop in large, then settle.
      pop = t.big && moves ? 1 + Math.max(0, t.t - 0.62) * 2.2 : 1,
      pic = numberPic(t.s, t.col, Math.round(px * sharp * (t.big ? 1.2 : 1)), !!t.big),
      k = (px * pop) / Math.round(px * sharp * (t.big ? 1.2 : 1)),
      w = pic.width * k,
      h = pic.height * k;
    let own = spots.get(t);
    const p = place(moves || !own ? t : { x: t.x, y: own.y });
    if (!own) {
      const [a, b] =
        SPOTS.find(
          ([a, b]) =>
            !taken.some(
              o =>
                Math.abs(o.x - p.x - a * size) < (o.w + w) * 0.44 &&
                Math.abs(o.y - p.y - b * size) < (o.h + h) * 0.32,
            ),
        ) || SPOTS[taken.length % SPOTS.length];
      spots.set(t, (own = { dx: a * size, dy: b * size, y: t.y }));
    }
    const X = p.x + own.dx,
      Y = p.y + own.dy;
    taken.push({ x: X, y: Y, w, h });
    x.globalAlpha = Math.min(1, t.t * 2.5) * (minor ? 0.5 : 1);
    x.drawImage(pic, X - w / 2, Y - h / 2, w, h);
  }
  x.globalAlpha = 1;
}
