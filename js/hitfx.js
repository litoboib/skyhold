// How a blow reads: the glint where it lands, blood and frost on whoever is bleeding or chilled, and
// dust where one falls. Shared by the flat map (js/raiddraw.js) and the 3D battle
// (js/delve3dframe.js), and only to be seen: nothing here changes a fight. With Animations off
// everything stands still or is left out. Beside it: what a blow leaves on the ground
// (js/groundmarks.js) and the damage numbers (js/hitnumbers.js).
import { on } from './hooks.js';
import { R } from './raid.js';
import { classBody } from './classskillsfx.js';
import { DPS_SKILLS } from './skills.js';
import { fxOn } from './fx.js';
import { crowded } from './castmarks.js';
import { ctx2d } from './dom.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */

// The same scatter every time for the same number, so nothing jumps about between frames.
export const scatter = (/** @type {number} */ n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
export const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));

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
/** @param {Ctx} x @param {number} px @param {number} py @param {number} a @param {number} left */
export function slashMark(x, px, py, a, left, size = 1) {
  const q = fxOn() ? 1 - clamp(left) : 0.5;
  x.save();
  x.translate(px, py);
  x.scale(size, size * 0.7);
  x.rotate(a - 0.5 + q * 0.9);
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

// ---------- bleeding, burning, chilled ----------
const slowed = (/** @type {any} */ o) =>
  o.slow > 0 || (o.c ? (o.ails || []).some(a => a.id === 'chill') : R.debuff.Slow > 0);
/** The cold blue on a chilled figure, 0 or 1. */
export const chillOf = (/** @type {any} */ o) => (!o.dead && slowed(o) ? 1 : 0);
// 'blood', 'fire' (a mage's burn) or 'poison', for whoever loses health every second; else ''.
function wearing(/** @type {any} */ o) {
  if (o.dots?.length) {
    const d = o.dots[o.dots.length - 1];
    return DPS_SKILLS[d.id] || d.from?.c?.el !== 'fire' ? 'blood' : 'fire';
  }
  const a = (o.ails || []).find(a => a.id === 'bleed' || a.id === 'poison');
  return a ? (a.id === 'bleed' ? 'blood' : 'poison') : '';
}
const DRIP = { blood: '#c0202a', fire: '#ff8a2c', poison: '#7fc23c' };
function drop(
  /** @type {Ctx} */ x,
  /** @type {number} */ px,
  /** @type {number} */ py,
  /** @type {number} */ r,
) {
  x.moveTo(px, py - r * 2.2);
  x.lineTo(px + r, py);
  x.arc(px, py, r, 0, Math.PI);
  x.lineTo(px, py - r * 2.2);
}
function flake(
  /** @type {Ctx} */ x,
  /** @type {number} */ px,
  /** @type {number} */ py,
  /** @type {number} */ r,
) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    x.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r);
    x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
  }
}
/**
 * Over a figure: a drop or a flake beside the health bar, and the drops and frost themselves.
 * bar: the health bar's left end (null: none shows); mid: the middle of the body.
 * @param {Ctx} x @param {any} o @param {{x: number, y: number} | null} bar @param {{x: number, y: number}} mid
 */
export function woundMarks(x, o, bar, mid, size = 1) {
  classBody(x, o, bar, mid, size);
  const w = wearing(o),
    // (In a crowd that is slowed all at once, their blue cast says it.)
    cold = chillOf(o) && (o.c || o.slow > 0 || !crowded());
  if (!w && !cold) return;
  const moves = fxOn();
  let px = bar ? bar.x - 6 * size : 0;
  if (w) {
    x.fillStyle = DRIP[w];
    x.strokeStyle = 'rgba(10,6,6,.85)';
    x.lineWidth = 1.5;
    if (bar) {
      x.beginPath();
      drop(x, px, bar.y + 3 * size, 2.8 * size);
      x.stroke();
      x.fill();
      px -= 9 * size;
    }
    if (moves) {
      const up = w === 'fire' ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const age = (R.t * 1.25 + i / 3 + (o.x % 1)) % 1,
          n = Math.floor(R.t * 1.25 + i / 3 + (o.x % 1)) * 3 + i;
        x.globalAlpha = 1 - age * age;
        x.beginPath();
        drop(
          x,
          mid.x + (scatter(n) - 0.5) * 20 * size,
          mid.y + up * (age * age * 24 - 4) * size,
          (2.1 - age * 0.7) * size,
        );
        x.fill();
      }
      x.globalAlpha = 1;
    }
  }
  if (!cold) return;
  x.lineCap = 'round';
  for (const [col, wide] of /** @type {[string, number][]} */ ([
    ['rgba(8,20,40,.85)', 3.6],
    ['#bfe9ff', 1.5],
  ])) {
    x.strokeStyle = col;
    x.lineWidth = wide * size;
    if (!bar) continue;
    x.beginPath();
    flake(x, px, bar.y + 1.5 * size, 4.2 * size);
    x.stroke();
  }
  if (!moves) return;
  x.lineWidth = size;
  for (let i = 0; i < 3; i++) {
    const age = (R.t * 0.6 + i / 3) % 1,
      a = i * 2.1 + R.t * 0.5;
    x.globalAlpha = Math.sin(age * Math.PI) * 0.85;
    x.beginPath();
    flake(x, mid.x + Math.cos(a) * 14 * size, mid.y + (12 - age * 22) * size, 2.6 * size);
    x.stroke();
  }
  x.globalAlpha = 1;
}
// While an enhancer's skill works on the party: a few sparks of gold rising round each champion.
/** @param {Ctx} x @param {any} u @param {{x: number, y: number}} mid */
export function buffMotes(x, u, mid, size = 1) {
  if (!fxOn() || !Object.values(R.buff).some(v => v > 0)) return;
  x.fillStyle = '#ffd98a';
  for (let i = 0; i < 4; i++) {
    const at = R.t * 0.8 + i / 4 + (u.x % 1),
      age = at % 1;
    x.globalAlpha = Math.sin(age * Math.PI) * 0.7;
    x.fillRect(
      mid.x + (scatter(Math.floor(at) * 4 + i) - 0.5) * 30 * size,
      mid.y + (18 - age * 34) * size,
      1.8 * size,
      3 * size,
    );
  }
  x.globalAlpha = 1;
}

// While a skill of their own brings health back (js/selfheal.js): a soft glow, green, or red for
// stolen life, with small crosses rising through it. A gear's few points show only as a number.
/** @param {Ctx} x @param {any} u @param {{x: number, y: number}} mid */
export function selfHealGlow(x, u, mid, size = 1) {
  if (u.dead || !(u.wind || u.leech)) return;
  const [glow, mote] = u.wind ? ['90,240,150', '#a8ffc4'] : ['255,70,90', '#ff9aa4'],
    still = !fxOn(),
    r = (still ? 24 : 24 + 3 * Math.sin(R.t * 5)) * size,
    left = (u.wind || u.leech).left,
    soft = x.createRadialGradient(mid.x, mid.y, 0, mid.x, mid.y, r);
  x.globalAlpha = Math.min(1, left / 0.5);
  soft.addColorStop(0, `rgba(${glow},.34)`);
  soft.addColorStop(0.6, `rgba(${glow},.16)`);
  soft.addColorStop(1, `rgba(${glow},0)`);
  x.fillStyle = soft;
  x.fillRect(mid.x - r, mid.y - r, r * 2, r * 2);
  if (!still) {
    x.fillStyle = mote;
    for (let i = 0; i < 3; i++) {
      const at = R.t * 0.9 + i / 3,
        age = at % 1,
        px = mid.x + (scatter(Math.floor(at) * 3 + i) - 0.5) * 32 * size,
        py = mid.y + (16 - age * 34) * size,
        w = 1.6 * size;
      x.globalAlpha = Math.sin(age * Math.PI) * 0.85;
      x.fillRect(px - w * 1.5, py - w / 2, w * 3, w);
      x.fillRect(px - w / 2, py - w * 1.5, w, w * 3);
    }
  }
  x.globalAlpha = 1;
}
