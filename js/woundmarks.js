// What shows on someone in a battle while something works on them: blood, fire or poison on whoever
// loses health every second, frost on the chilled, gold sparks under an enhancer's skill and green ones
// while a champion's own skill or gear heals them. Shared by the flat map (js/raiddraw.js) and the 3D
// battle (js/delve3dframe.js, js/delve3dfig.js), and only to be seen.
import { R } from './raid.js';
import { classBody } from './classskillsfx.js';
import { DPS_SKILLS } from './skills.js';
import { fxOn } from './fx.js';
import { crowded } from './castmarks.js';
import { scatter } from './hitfx.js';

/** @typedef {CanvasRenderingContext2D} Ctx */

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
