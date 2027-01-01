// How a blow reads: the glint where it lands, a slash, claws or a bolt, and dust where one falls.
// Shared by the flat map (js/raiddraw.js) and the 3D battle (js/delve3dframe.js), and only to be seen:
// nothing here changes a fight. With Animations off everything stands still or is left out. Beside it: what a blow leaves on the ground
// (js/groundmarks.js), what shows on the bleeding and the chilled (js/woundmarks.js) and the damage
// numbers (js/hitnumbers.js).
import { on } from './hooks.js';
import { R } from './raid.js';
import { fxOn } from './fx.js';
import { ctx2d } from './dom.js';
import { clamp, scatterBy } from './drawkit.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */

export const scatter = scatterBy(127.1, 11.7, 43758.5453);

// ---------- where a blow lands ----------
const GLINT = { time: 0.13, most: 16 };
/** @type {{ r: any, glints: any[], slams: any[] }} */
const marks = { r: null, glints: [], slams: [] };
// (A battle that is over is let go, with its map and all its monsters.)
on('raid:close', () => Object.assign(marks, { r: null, glints: [], slams: [] }));
// (A new battle starts with none of the last one's.)
export function mine() {
  if (marks.r !== R) Object.assign(marks, { r: R, glints: [], slams: [] });
  return marks;
}
on('fx', (/** @type {string} */ kind, /** @type {any[]} */ ...a) => {
  if (!fxOn()) return;
  const m = mine();
  if (kind === 'hit') {
    const [o, from, , big] = a;
    m.glints = m.glints.slice(1 - GLINT.most);
    m.glints.push({
      x: o.x,
      y: o.y,
      at: R.t,
      big,
      a: from && from.x != null ? Math.atan2(o.y - from.y, o.x - from.x) : 0.6,
    });
  } else if (kind === 'slam') m.slams.push({ x: a[0], y: a[1], r: a[2], at: R.t });
});
// A thin four-pointed glint: a short one for a hit, a long golden cross for a critical one.
/** @param {Ctx} x @param {Scr} scr */
export function hitGlints(x, scr) {
  if (!fxOn()) return;
  const m = mine();
  m.glints = m.glints.filter(g => R.t - g.at < GLINT.time);
  for (const g of m.glints) {
    const q = clamp((R.t - g.at) / GLINT.time),
      p = scr(g.x, 0.75, g.y),
      long = (g.big ? 25 : 12) * (0.55 + 0.45 * q),
      wide = (g.big ? 2.8 : 1.7) * (1 - q);
    x.globalAlpha = 1 - q * q;
    x.fillStyle = g.big ? '#ffd98a' : '#fff0d2';
    x.beginPath();
    spike(x, p, g.a + 0.75, long, wide);
    if (g.big) spike(x, p, g.a + 0.75 + Math.PI / 2, long * 0.6, wide);
    x.fill();
  }
  x.globalAlpha = 1;
}
// A long thin diamond lying along direction a.
function spike(
  /** @type {Ctx} */ x,
  /** @type {{x: number, y: number}} */ p,
  /** @type {number} */ a,
  /** @type {number} */ long,
  /** @type {number} */ wide,
) {
  const c = Math.cos(a),
    s = Math.sin(a);
  x.moveTo(p.x - c * long, p.y - s * long);
  x.lineTo(p.x + s * wide, p.y - c * wide);
  x.lineTo(p.x + c * long, p.y + s * long);
  x.lineTo(p.x - s * wide, p.y + c * wide);
}
// How strongly a figure lights up as it is struck, 0 to 1.
export const hitFlash = (/** @type {any} */ o) =>
  o.dead || !fxOn() ? 0 : clamp(((o.hitT || 0) - 0.04) * 6);
// A blade's crescent (left: 1 as it starts, 0 at its end), thick in the middle and sharp at both ends.
// cut: one of a tank's three swings (js/tankswings.js): from their right, back from their left, the
// flat of the shield, which goes straight on, or the heavy one from over the head, the largest.
/** @param {Ctx} x @param {number} px @param {number} py @param {number} a @param {number} left
 * @param {number} [size] @param {string} [cut] */
export function slashMark(x, px, py, a, left, size = 1, cut) {
  const q = fxOn() ? 1 - clamp(left) : 0.5;
  x.save();
  x.translate(px, py);
  x.scale(size, size * 0.7);
  if (cut === 'over') {
    x.rotate(a);
    x.translate(-16 + q * 20, 0);
    x.scale(1.5, 1.15);
  } else if (cut === 'shield') {
    x.rotate(a);
    x.translate(-8 + q * 14, 0);
    x.scale(0.7, 1.3);
  } else x.rotate(cut === 'right' ? a + 0.6 - q * 1.2 : a - 0.5 + q * 0.9);
  x.globalAlpha = 1 - q * 0.8;
  x.fillStyle = '#f3ead8';
  x.beginPath();
  x.arc(0, 0, 21, -1.15, 1.15);
  x.arc(-7, 0, 21.5, 0.96, -0.96, true);
  x.fill();
  x.restore();
}
// Three ragged gashes: a monster's claws, or a wound that will bleed.
/** @param {Ctx} x @param {number} px @param {number} py @param {number} left */
export function clawMark(x, px, py, left, size = 1, col = '#d8382b') {
  const q = fxOn() ? 1 - clamp(left) : 0.5;
  x.save();
  x.translate(px, py);
  x.rotate(0.95);
  x.scale(size, size);
  x.globalAlpha = 1 - q * 0.75;
  x.fillStyle = col;
  x.beginPath();
  for (let i = -1; i <= 1; i++) {
    const y = i * 5.5,
      from = -12 + Math.abs(i) * 3;
    x.moveTo(from, y);
    x.lineTo(from + 10, y - 1.7);
    x.lineTo(from + 22 * Math.min(1, 0.55 + q), y + 1);
    x.lineTo(from + 10, y + 1.7);
  }
  x.fill();
  x.restore();
}
// Dust where someone falls or vanishes: low, soft clouds that roll apart. (left: seconds still to go)
/** @param {Ctx} x @param {number} px @param {number} py @param {number} left */
export function dustPuff(x, px, py, left, size = 1) {
  const moves = fxOn(),
    q = moves ? 1 - clamp(left / 0.6) : 0.4;
  if (q >= 1) return;
  const pic = (cloud ||= cloudPic());
  x.globalAlpha = 1 - q;
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.5,
      r = (7 + 8 * q + scatter(i) * 4) * size,
      cx = px + Math.cos(a) * (4 + 15 * q) * size,
      cy = py + (Math.sin(a) * (2 + 6 * q) - 5 * q) * size;
    x.drawImage(pic, cx - r, cy - r, r * 2, r * 2);
  }
  x.globalAlpha = 1;
}
/** @type {HTMLCanvasElement | undefined} */
let cloud;
function cloudPic() {
  const cv = document.createElement('canvas'),
    x = ctx2d(cv);
  cv.width = cv.height = 48;
  const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, 'rgba(122,108,94,.42)');
  g.addColorStop(1, 'rgba(92,80,70,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return cv;
}
// A spell in flight: a soft glow round a bright core; lightning is jagged.
// (Two strokes, not a blurred shadow: that is one of the slowest things a phone can draw.)
/**
 * @param {Ctx} x @param {{x: number, y: number}} a @param {{x: number, y: number}} b
 * @param {string} col
 */
export function boltMark(x, a, b, col, size = 1) {
  x.save();
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(a.x, a.y);
  if (col === '#ffe14d') {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      n = fxOn() ? Math.floor(R.t * 24) : 0;
    for (let i = 1; i < 4; i++) {
      const off = (scatter(n + i * 7) - 0.5) * 0.7;
      x.lineTo(a.x + (dx * i) / 4 - dy * off, a.y + (dy * i) / 4 + dx * off);
    }
  }
  x.lineTo(b.x, b.y);
  x.strokeStyle = col;
  x.globalAlpha = 0.6;
  x.lineWidth = 7 * size;
  x.stroke();
  x.globalAlpha = 1;
  x.strokeStyle = '#fff6e2';
  x.lineWidth = 2 * size;
  x.stroke();
  x.restore();
}
