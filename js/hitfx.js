// How a blow reads: the glint where it lands, blood and frost on whoever is bleeding or chilled,
// dust where one falls, the ground's warning before a heavy blow and its cracks after, a shape of
// its own for each skill, and damage numbers that keep clear of each other. Shared by the flat map
// (js/raiddraw.js) and the 3D battle (js/delve3dframe.js), and only to be seen: nothing here
// changes a fight. With Animations off everything stands still or is left out.
//
// The marks on the floor use only lines and arcs: the 3D view works out from them how large a
// canvas it needs (`extent` in js/delve3dframe.js), and anything else would count as the whole floor.
import { on } from './hooks.js';
import { RAID } from './dungeons.js';
import { R } from './raid.js';
import { classBody, classFall, classMark } from './classskillsfx.js';
import { DPS_SKILLS } from './skills.js';
import { fxOn } from './fx.js';
import { crowded } from './castmarks.js';
import { ctx2d } from './dom.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */

// The same scatter every time for the same number, so nothing jumps about between frames.
const scatter = (/** @type {number} */ n) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));

// ---------- where a blow lands ----------
const GLINT = { time: 0.13, most: 16 },
  SLAM = 0.9;
/** @type {{ r: any, glints: any[], slams: any[] }} */
const marks = { r: null, glints: [], slams: [] };
// (A battle that is over is let go, with its map and all its monsters.)
on('raid:close', () => Object.assign(marks, { r: null, glints: [], slams: [] }));
// (A new battle starts with none of the last one's.)
function mine() {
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

// ---------- on the ground ----------
// Cracks running out from the middle: n of them, as far as r, each narrowing to a point.
function cracks(
  /** @type {Ctx} */ x,
  /** @type {any} */ f,
  /** @type {number} */ n,
  /** @type {number} */ r,
  /** @type {number} */ wide,
) {
  x.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + scatter(i + f.x) * 0.45,
      long = r * (0.55 + scatter(i * 3 + f.y) * 0.45),
      cos = Math.cos(a),
      sin = Math.sin(a),
      // How far each joint is thrown to the side, and half the crack's width there.
      side = [0, 1, 2, 3].map(k => (k ? (scatter(i * 5 + k) - 0.5) * r * 0.2 : 0)),
      to = (/** @type {number} */ k, /** @type {number} */ edge) => {
        const d = long * [0.12, 0.42, 0.7, 1][k],
          off = side[k] + (edge * wide * (3 - k)) / 3;
        x.lineTo(f.x + cos * d - sin * off, f.y + sin * d + cos * off);
      };
    x.moveTo(f.x + cos * long * 0.12, f.y + sin * long * 0.12);
    for (const k of [0, 1, 2, 3]) to(k, 1);
    for (const k of [2, 1, 0]) to(k, -1);
  }
  x.fill();
}
// The warning before a heavy blow: scorched ground that fills from the middle and is full as the
// blow lands. (With Animations off: filled from the start, a rim that closes tells the time.)
/** @param {Ctx} x @param {{x: number, y: number, radius: number, end: number}} z */
export function dangerMark(x, z) {
  const left = Math.max(0, z.end - R.t),
    q = clamp(1 - left / RAID.circle.time),
    moves = fxOn(),
    disc = (/** @type {number} */ r) => {
      x.beginPath();
      x.arc(z.x, z.y, r, 0, Math.PI * 2);
    };
  x.fillStyle = 'rgba(58,6,6,.62)';
  disc(z.radius);
  x.fill();
  x.fillStyle = 'rgba(176,36,16,.52)';
  disc(moves ? z.radius * q : z.radius - 5);
  x.fill();
  x.strokeStyle = 'rgba(16,3,3,.75)';
  x.lineWidth = 6;
  disc(z.radius);
  x.stroke();
  const last = moves && left < 0.3;
  x.strokeStyle = last ? '#ffc27a' : '#f0502e';
  x.lineWidth = last ? 3.5 : 2.5;
  disc(z.radius);
  x.stroke();
  if (moves) return;
  x.strokeStyle = '#ffdf9e';
  x.beginPath();
  x.arc(z.x, z.y, z.radius - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q);
  x.stroke();
}
// Where heavy blows have just landed: the broken ground, and a wave running out from it.
/** @param {Ctx} x */
export function slamMarks(x) {
  if (!fxOn()) return;
  const m = mine();
  if (!m.slams.length) return;
  m.slams = m.slams.filter(s => R.t - s.at < SLAM);
  for (const s of m.slams) {
    const age = R.t - s.at,
      q = clamp(age / 0.28);
    x.globalAlpha = 1 - clamp(age / SLAM) ** 2;
    x.fillStyle = 'rgba(12,6,5,.88)';
    cracks(x, s, 11, s.r * (0.7 + 0.5 * q), 3.4);
    x.fillStyle = '#ff8a3a';
    x.globalAlpha = 1 - clamp(age / 0.45);
    cracks(x, s, 11, s.r * (0.7 + 0.5 * q), 1.3);
    if (q < 1) {
      x.globalAlpha = 1 - q;
      x.strokeStyle = '#f7c48a';
      x.lineWidth = 5 * (1 - q) + 1;
      x.beginPath();
      x.arc(s.x, s.y, s.r * (0.5 + 0.75 * q), 0, 7);
      x.stroke();
    }
  }
  x.globalAlpha = 1;
}
// Each skill's mark on the floor (f.as says which; a plain ring for all others), f.t seconds before
// it is gone.
const LAST = { cleave: 0.3, volley: 0.4, rend: 0.4, spell: 0.45 };
// The colour of each skill an enhancer or sabotager casts, so that they can be told apart.
const CAST = {
  Vigor: '#9fc4ff',
  Fury: '#e8553a',
  Haste: '#e9f0a0',
  Ward: '#7fb2d8',
  Focus: '#ffd34d',
  Edge: '#f2efe6',
  Pierce: '#e39a4a',
  'War Banner': '#ffb03a',
  Snare: '#c79bff',
  Slow: '#8fd0f0',
  Hex: '#b06be0',
  Silence: '#8b93b8',
  Wither: '#9aa84a',
};
/** @param {Ctx} x @param {any} f */
export function ringMark(x, f) {
  if (classMark(x, f)) return;
  const moves = fxOn(),
    q = moves ? 1 - clamp(f.t / (LAST[f.as] || 0.6)) : 0.4,
    grow = 1 - (1 - q) ** 3,
    col = CAST[f.as] || f.col,
    circle = (/** @type {number} */ r) => {
      x.beginPath();
      x.arc(f.x, f.y, Math.max(1, r), 0, 7);
      x.stroke();
    };
  x.strokeStyle = col;
  x.globalAlpha = Math.min(1, (1 - q) * 1.6);
  x.lineWidth = 3;
  if (f.as === 'cleave') {
    // Two blades going round, each trailing away to nothing.
    for (let k = 0; k < 2; k++) {
      const a = q * 5 + k * Math.PI;
      for (const [col, wide] of /** @type {[string, number][]} */ ([
        ['#b8402e', 0.26],
        ['#ffe2c4', 0.1],
      ])) {
        x.fillStyle = col;
        x.beginPath();
        x.arc(f.x, f.y, f.r, a - 1.7, a);
        for (let i = 0; i <= 8; i++) {
          const b = a - (1.7 * i) / 8,
            r = f.r * (1 - wide * Math.sin(Math.PI * (0.12 + 0.88 * (1 - i / 8)) ** 2));
          x.lineTo(f.x + Math.cos(b) * r, f.y + Math.sin(b) * r);
        }
        x.fill();
      }
    }
  } else if (f.as === 'volley') {
    // (the arrows themselves: fallMarks)
    x.lineWidth = 2;
    circle(f.r);
  } else if (f.as === 'taunt') {
    // A shout: broken waves, one behind the other.
    for (let i = 0; i < 3; i++) {
      const r = f.r * (grow - i * 0.13);
      if (r < 12) continue;
      x.lineWidth = 4 - i;
      for (let s = 0; s < 6; s++) {
        x.beginPath();
        x.arc(f.x, f.y, r, s * 1.047 + i * 0.2, s * 1.047 + i * 0.2 + 0.62);
        x.stroke();
      }
    }
  } else if (f.as === 'spell') spellMark(x, f, q, grow, circle);
  else if (f.as && f.foe) {
    // A curse closes in, thorns pointing inward.
    const r = f.r * (1 - 0.45 * grow);
    x.lineWidth = 2.5;
    circle(r);
    x.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - q * 0.6;
      x.moveTo(f.x + Math.cos(a - 0.07) * r, f.y + Math.sin(a - 0.07) * r);
      x.lineTo(f.x + Math.cos(a) * r * 0.8, f.y + Math.sin(a) * r * 0.8);
      x.lineTo(f.x + Math.cos(a + 0.07) * r, f.y + Math.sin(a + 0.07) * r);
    }
    x.stroke();
  } else if (f.as && CAST[f.as]) {
    // A blessing opens out, with small stones of light set round it.
    const r = f.r * (0.35 + 0.65 * grow);
    x.lineWidth = 2;
    circle(r);
    x.fillStyle = col;
    x.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + q * 0.4;
      for (const [d, at] of [
        [0, 1.07],
        [0.045, 1],
        [0, 0.86],
        [-0.045, 1],
      ])
        x[at > 1 ? 'moveTo' : 'lineTo'](
          f.x + Math.cos(a + d) * r * at,
          f.y + Math.sin(a + d) * r * at,
        );
    }
    x.fill();
  } else if (f.as !== 'rend') circle(f.r * (moves ? 1.2 - f.t : 1));
  x.globalAlpha = 1;
}
// Where a mage's spell strikes, by element (its colour: RELEM in js/raid.js).
/**
 * @param {Ctx} x @param {any} f @param {number} q @param {number} grow
 * @param {(r: number) => void} circle
 */
function spellMark(x, f, q, grow, circle) {
  const el = f.el,
    r = f.r * (0.45 + 0.55 * grow);
  if (el === 'earth') {
    x.fillStyle = 'rgba(16,10,7,.9)';
    cracks(x, f, 11, r * 1.15, 4.5);
    x.fillStyle = f.col;
    cracks(x, f, 11, r * 1.05, 1.8);
  } else if (el === 'water') {
    // Shards of ice standing out from the middle.
    x.fillStyle = 'rgba(190,232,255,.55)';
    x.lineWidth = 1.5;
    x.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + scatter(i) * 0.4,
        to = r * (0.8 + scatter(i + 4) * 0.35);
      x.moveTo(f.x + Math.cos(a - 0.16) * r * 0.42, f.y + Math.sin(a - 0.16) * r * 0.42);
      x.lineTo(f.x + Math.cos(a) * to, f.y + Math.sin(a) * to);
      x.lineTo(f.x + Math.cos(a + 0.16) * r * 0.42, f.y + Math.sin(a + 0.16) * r * 0.42);
    }
    x.fill();
    x.stroke();
  } else if (el === 'wind') {
    for (let i = 0; i < 6; i++) {
      const a = q * 4 + i * 2.1;
      x.lineWidth = 3 - i * 0.35;
      x.beginPath();
      x.arc(f.x, f.y, r * (1 - i * 0.14), a, a + 1.7);
      x.stroke();
    }
  } else if (el === 'lightning') {
    x.lineWidth = 2;
    const n = fxOn() ? Math.floor(R.t * 20) : 0;
    x.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + scatter(n + i);
      x.moveTo(f.x, f.y);
      x.lineTo(f.x + Math.cos(a + 0.35) * r * 0.5, f.y + Math.sin(a + 0.35) * r * 0.5);
      x.lineTo(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r);
    }
    x.stroke();
  } else {
    // Fire (the flames themselves: fallMarks): scorched ground with a glowing edge.
    x.fillStyle = 'rgba(30,8,4,.5)';
    x.beginPath();
    x.arc(f.x, f.y, r, 0, 7);
    x.fill();
    circle(r);
  }
}
// What stands or falls over a skill's mark: a volley's arrows, flames, the gashes of a deep wound.
/** @param {Ctx} x @param {any} f @param {Scr} scr */
export function fallMarks(x, f, scr) {
  if (classFall(x, f, scr)) return;
  const moves = fxOn(),
    q = moves ? 1 - clamp(f.t / (LAST[f.as] || 0.6)) : 0.5;
  if (f.as === 'rend') {
    const p = scr(f.x, 0.7, f.y);
    clawMark(x, p.x, p.y, 1 - q, 1.25, '#8f1420');
  } else if (f.as === 'volley') {
    x.strokeStyle = '#e8dcc0';
    x.lineCap = 'round';
    x.lineWidth = 2;
    const n = Math.min(16, Math.round(f.r / 5.5));
    for (let i = 0; i < n; i++) {
      // Each falls in its own moment, then stands in the ground.
      const fall = clamp((q - scatter(i) * 0.45) / 0.3),
        a = i * 2.4,
        r = f.r * 0.9 * Math.sqrt((i + 0.5) / n),
        gx = f.x + Math.cos(a) * r,
        gy = f.y + Math.sin(a) * r,
        h = (1 - fall) * 3,
        tip = scr(gx - h * 5, h, gy),
        end = scr(gx - h * 5 - 5, h + 0.6, gy);
      if (!fall) continue;
      x.globalAlpha = Math.min(1, (1 - q) * 3);
      x.beginPath();
      x.moveTo(tip.x, tip.y);
      x.lineTo(end.x, end.y);
      x.stroke();
    }
    x.globalAlpha = 1;
  } else if (f.as === 'spell' && f.el === 'fire') {
    const n = Math.min(14, Math.round(f.r / 6));
    for (let k = 0; k < 2; k++) {
      x.fillStyle = k ? '#ffc25a' : '#d9481a';
      x.globalAlpha = Math.min(1, (1 - q) * 1.4) * 0.85;
      x.beginPath();
      for (let i = 0; i < n; i++) {
        const a = i * 2.4,
          r = f.r * Math.sqrt((i + 0.5) / n) * (0.6 + 0.4 * q),
          gx = f.x + Math.cos(a) * r,
          gy = f.y + Math.sin(a) * r,
          high = (0.5 + scatter(i) * 0.7) * Math.sin(Math.min(1, q * 1.3 + 0.15) * Math.PI),
          foot = scr(gx, 0, gy),
          top = scr(gx + 3, Math.max(0.05, high) * (k ? 0.55 : 1), gy),
          w = k ? 3.5 : 7,
          up = foot.y - top.y;
        // A tongue of fire: round at the foot, licking to one side.
        x.moveTo(foot.x, foot.y + w * 0.4);
        x.quadraticCurveTo(foot.x - w * 1.5, foot.y - up * 0.3, top.x, top.y);
        x.quadraticCurveTo(foot.x + w * 1.7, foot.y - up * 0.35, foot.x, foot.y + w * 0.4);
      }
      x.fill();
    }
    x.globalAlpha = 1;
  }
}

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
