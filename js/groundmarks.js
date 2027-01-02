// What a blow leaves on the ground of a battle: the warning before a heavy blow and its cracks after,
// and each skill's own mark, with what falls on it. Shared by the flat map (js/raiddraw.js) and the 3D
// battle (js/delve3dframe.js), and only to be seen. The other marks of a blow are in js/hitfx.js.
//
// The marks on the floor use only lines and arcs: the 3D view works out from them how large a
// canvas it needs (`extent` in js/delve3dframe.js), and anything else would count as the whole floor.
import { RAID } from './dungeons.js';
import { R } from './raid.js';
import { classMark } from './classskillsfx.js';
import { classFall } from './classskillsover.js';
import { fxOn } from './fx.js';
import { clamp } from './drawkit.js';
import { clawMark, mine, scatter } from './hitfx.js';

const SLAM = 0.9;

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */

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
/** @param {Ctx} x @param {{x: number, y: number, radius: number, end: number, half?: number}} z */
export function dangerMark(x, z) {
  const left = Math.max(0, z.end - R.t),
    q = clamp(1 - left / RAID.circle.time),
    moves = fxOn(),
    disc = (/** @type {number} */ r) => {
      x.beginPath();
      // (A half circle, the warchief's sweep: closed along its straight side.)
      if (z.half == null) x.arc(z.x, z.y, r, 0, Math.PI * 2);
      else {
        x.arc(z.x, z.y, r, z.half - Math.PI / 2, z.half + Math.PI / 2);
        x.closePath();
      }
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
  const start = (z.half ?? 0) - Math.PI / 2;
  x.arc(z.x, z.y, z.radius - 5, start, start + Math.PI * (z.half == null ? 2 : 1) * q);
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
// Where an Archer's arrows are about to fall (js/rains.js): the circle, and a ring in it that closes on
// the middle and thins as the time runs out.
/** @param {Ctx} x */
export function rainMarks(x) {
  for (const s of R.strikes || []) {
    if (s.rain == null || s.one || s.u.dead) continue;
    const left = clamp((s.at - R.t) / (s.at - s.rain));
    for (const [r, wide, col] of /** @type {[number, number, string][]} */ ([
      [s.r, 5, 'rgba(14,20,8,.6)'],
      [s.r, 2, s.col],
      [s.r * left, 1.5 + 4 * left, s.col],
    ])) {
      x.strokeStyle = col;
      x.lineWidth = wide;
      x.beginPath();
      x.arc(s.x, s.y, Math.max(1, r), 0, 7);
      x.stroke();
    }
  }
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
