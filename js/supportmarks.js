// What the enhancers' and sabotagers' skills look like while they work (js/supportskills.js has the
// rules), shared by the flat map (js/raiddraw.js) and the 3D battle (js/delve3dframe.js): beside the
// health bar of everyone helped or hindered, the pictures of the skills that work on them; the War
// Banner where it stands and the Snare where it lies, and the ropes round whoever it holds. Only to be
// seen: nothing here changes a fight.
//
// The marks on the floor use only lines and arcs (see js/hitfx.js).
import { R } from './raid.js';
import { BANNER, SUPPORT } from './skills.js';
import { skillSrc } from './skillart.js';
import { bannerBy } from './supportskills.js';
import { fxOn } from './fx.js';
import { crowded } from './castmarks.js';
import { ctx2d } from './dom.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */
const clock = () => (fxOn() ? R.t : 0);

// ---------- who is helped or hindered ----------
const DOT = 48; // a picture's size, drawn once and then only copied
/** @type {Map<string, HTMLCanvasElement>} */
const dots = new Map();
// Skill k's own picture in a small round: gold where it helps, violet where it hinders.
function dotPic(/** @type {string} */ k, /** @type {boolean} */ foe) {
  let cv = dots.get(k);
  if (cv) return cv;
  dots.set(k, (cv = document.createElement('canvas')));
  cv.width = cv.height = DOT;
  const x = ctx2d(cv),
    c = DOT / 2;
  x.fillStyle = foe ? '#24123a' : '#2b2008';
  x.strokeStyle = foe ? '#c79bff' : '#ffd34d';
  x.lineWidth = 4;
  x.beginPath();
  x.arc(c, c, c - 3, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  const pic = new Image();
  pic.onload = () => x.drawImage(pic, c - 16, c - 16, 32, 32);
  pic.src = skillSrc('s:' + k);
  return cv;
}
/** The skills that work on o now, with the seconds each has left. @returns {[string, number][]} */
export function supportOn(/** @type {any} */ o) {
  /** @type {[string, number][]} */
  const out = [];
  const all = o.c ? R.buff : R.debuff;
  for (const k in all) if (all[k] > 0) out.push([k, all[k]]);
  if (o.c) {
    if (o.sh > 0) out.unshift(['Vigor', 9]);
    const by = bannerBy(o);
    if (by) out.push([BANNER, by.end - R.t]);
  } else if (o.snared > 0) out.unshift(['Snare', o.snared]);
  return out;
}
/** Beside o's health bar; right: the bar's right end. @param {Ctx} x @param {any} o @param {{x: number, y: number}} right */
export function supportMarks(x, o, right, size = 1) {
  if (o.dead || (!o.c && !o.aggro)) return;
  const d = 15 * size,
    // In a crowd, what hinders every monster alike shows on the boss and on the one the player is
    // after; the others show only what is theirs alone.
    all = o.c || o.boss || o === R.lead?.order?.g || !crowded();
  const on = all ? supportOn(o) : supportOn(o).filter(([k]) => k === 'Snare');
  on.forEach(([k, left], i) => {
    // (flickers in its last second)
    x.globalAlpha = left < 1 && fxOn() ? 0.55 + 0.45 * Math.sin(R.t * 18) : 1;
    x.drawImage(
      dotPic(k, !o.c),
      right.x + 2 * size + (i % 3) * d * 0.92,
      right.y + 2 * size - d / 2 - Math.floor(i / 3) * d * 0.92,
      d,
      d,
    );
  });
  x.globalAlpha = 1;
}

// ---------- on the ground ----------
/** The banner's and the snare's place, and the ropes round the held. @param {Ctx} x */
export function laidMarks(x) {
  for (const l of R.laid) {
    // Unrolls at first, fades at the last.
    const grow = fxOn() ? Math.min(1, (R.t - l.from) / 0.25) : 1;
    x.globalAlpha = Math.min(1, l.end - R.t);
    if (l.k === 'Snare') snareMark(x, l, l.r * grow);
    else bannerMark(x, l, l.r * grow);
    x.globalAlpha = 1;
  }
  for (const g of R.gobs) if (g.snared > 0 && !g.dead) ropes(x, g);
}
const ring = (
  /** @type {Ctx} */ x,
  /** @type {{x: number, y: number}} */ p,
  /** @type {number} */ r,
) => {
  x.beginPath();
  x.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
};
function bannerMark(/** @type {Ctx} */ x, /** @type {any} */ l, /** @type {number} */ r) {
  x.fillStyle = 'rgba(255,196,70,.13)';
  ring(x, l, r);
  x.fill();
  x.strokeStyle = 'rgba(255,211,77,.85)';
  x.lineWidth = 2.5;
  x.stroke();
  // Chevrons marching outward: go, faster.
  x.lineWidth = 2;
  const run = (clock() * 0.6) % 1;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      at = r * (0.45 + 0.4 * run),
      c = Math.cos(a),
      s = Math.sin(a);
    x.strokeStyle = `rgba(255,224,140,${0.75 * Math.sin(run * Math.PI) + (fxOn() ? 0 : 0.5)})`;
    x.beginPath();
    x.moveTo(l.x + c * (at - 7) - s * 8, l.y + s * (at - 7) + c * 8);
    x.lineTo(l.x + c * at, l.y + s * at);
    x.lineTo(l.x + c * (at - 7) + s * 8, l.y + s * (at - 7) - c * 8);
    x.stroke();
  }
}
function snareMark(/** @type {Ctx} */ x, /** @type {any} */ l, /** @type {number} */ r) {
  x.fillStyle = 'rgba(40,16,64,.38)';
  ring(x, l, r);
  x.fill();
  x.strokeStyle = 'rgba(18,8,28,.9)';
  x.lineWidth = 5;
  x.stroke();
  x.strokeStyle = '#c79bff';
  x.lineWidth = 2;
  x.stroke();
  // A web of cords, and a peg for each monster it can still hold.
  x.strokeStyle = 'rgba(214,184,255,.75)';
  x.lineWidth = 1.5;
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    x.moveTo(l.x, l.y);
    x.lineTo(l.x + Math.cos(a) * r, l.y + Math.sin(a) * r);
    for (const f of [0.4, 0.72]) {
      x.moveTo(l.x + Math.cos(a) * r * f, l.y + Math.sin(a) * r * f);
      x.lineTo(l.x + Math.cos(a + Math.PI / 4) * r * f, l.y + Math.sin(a + Math.PI / 4) * r * f);
    }
  }
  x.stroke();
  x.fillStyle = '#f0dcff';
  for (let i = 0; i < l.left; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    ring(x, { x: l.x + Math.cos(a) * r, y: l.y + Math.sin(a) * r }, 4);
    x.fill();
  }
}
// Two loops round the feet, drawn tight as the time runs out.
function ropes(/** @type {Ctx} */ x, /** @type {any} */ g) {
  const r = (g.boss ? 22 : 14) + 3 * Math.max(0, g.snared - SUPPORT.Snare + 0.4);
  for (const [col, wide] of /** @type {[string, number][]} */ ([
    ['rgba(18,8,28,.9)', 5],
    ['#d9b3ff', 2.5],
  ])) {
    x.strokeStyle = col;
    x.lineWidth = wide;
    ring(x, g, r);
    x.stroke();
    x.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      x.moveTo(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r);
      x.lineTo(g.x + Math.cos(a) * (r + 9), g.y + Math.sin(a) * (r + 9));
    }
    x.stroke();
  }
}
/** The banners themselves, standing up from the floor. @param {Ctx} x @param {Scr} scr */
export function bannersUp(x, scr) {
  for (const l of R.laid) {
    if (l.k !== BANNER) continue;
    const foot = scr(l.x, 0, l.y),
      top = scr(l.x, 1.9, l.y),
      high = foot.y - top.y,
      up = fxOn() ? Math.min(1, (R.t - l.from) / 0.2) : 1,
      y = foot.y - high * up,
      wide = high * 0.52,
      long = high * 0.55,
      wave = (/** @type {number} */ q) => Math.sin(clock() * 5 - q * 4) * high * 0.035 * q;
    // (In a crowd one sees through it: a red circle may be behind.)
    const thin = crowded() ? 0.5 : 1;
    x.globalAlpha = Math.min(1, l.end - R.t);
    x.lineCap = 'round';
    for (const [col, w] of /** @type {[string, number][]} */ ([
      ['#1a0f06', 0.075],
      ['#d9a55c', 0.045],
    ])) {
      x.strokeStyle = col;
      x.lineWidth = Math.max(1.5, high * w);
      x.beginPath();
      x.moveTo(foot.x, foot.y);
      x.lineTo(foot.x, y - high * 0.06);
      x.stroke();
    }
    // The cloth: red with a gold edge, cut to two points, lifting in the wind.
    x.beginPath();
    x.moveTo(foot.x, y);
    for (let i = 1; i <= 6; i++) x.lineTo(foot.x + (wide * i) / 6, y + wave(i / 6));
    x.lineTo(foot.x + wide * 0.74, y + long / 2 + wave(0.7));
    for (let i = 6; i >= 0; i--) x.lineTo(foot.x + (wide * i) / 6, y + long + wave(i / 6));
    x.closePath();
    x.globalAlpha *= thin;
    x.fillStyle = '#b3262e';
    x.fill();
    x.strokeStyle = '#ffd98a';
    x.lineWidth = Math.max(1.2, high * 0.028);
    x.lineJoin = 'round';
    x.stroke();
    x.fillStyle = '#ffe9a8';
    x.beginPath();
    x.arc(foot.x + wide * 0.36, y + long / 2 + wave(0.4), long * 0.17, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(foot.x, y - high * 0.07, Math.max(2, high * 0.045), 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
}
