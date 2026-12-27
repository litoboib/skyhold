// Loot on the ground in a battle: crystals, a glittering heap where the monster that carried them
// fell, or by an opened chest, with how many there are over it; and gear a monster left, with its
// name. A champion who comes near gathers them.
// Only to be seen: they are the party's from the moment they fall (js/raidfight.js), so a heap
// nobody walks over is not lost.
import { t } from './text.js';
import { on } from './hooks.js';
import { SET } from './settings.js';
import { R, rdist } from './raid.js';
import { delveShown } from './delve.js';
import { gradeName } from './inventory.js';
import { itemSrc } from './itemart.js';

const LOOT = {
  near: 48, // a champion this close gathers them...
  lie: 0.9, // ...once they have lain this many seconds
  stay: 25, // nobody came: they fade after this long
  fly: 0.4, // seconds on the way to whoever gathers them
  most: 24,
};
// Where the crystals of a heap lie, how tall each is and how it leans.
const HEAP = [
  [-0.3, -0.02, 0.3, -0.35],
  [0.28, -0.04, 0.34, 0.3],
  [0, 0, 0.5, 0.05],
  [-0.14, 0.1, 0.26, -0.7],
  [0.2, 0.11, 0.24, 0.75],
];

/** @param {{x: number, y: number}} at @param {{ n: number } | { gear: any }} what */
function lay(at, what) {
  const screen = document.getElementById('raid');
  if (!R || R.auto || !screen || screen.hidden) return;
  R.loot = (R.loot || []).slice(1 - LOOT.most);
  R.loot.push({ x: at.x, y: at.y, at: R.t, by: null, gone: 0, ...what });
}
on('loot', (/** @type {Spot} */ at, /** @type {number} */ n) => void (n && lay(at, { n })));
on('gear', (/** @type {Spot} */ at, /** @type {any} */ gear) =>
  // (A little to the side, so that its crystals lie beside it.)
  lay({ x: at.x + 16, y: at.y + 8 }, { gear }),
);
/** The pictures of gear on the ground, by address. @type {Map<string, HTMLImageElement>} */
const pics = new Map();
function lying(
  /** @type {CanvasRenderingContext2D} */ x,
  /** @type {any} */ gear,
  /** @type {number} */ px,
  /** @type {number} */ py,
  /** @type {number} */ size,
) {
  const src = itemSrc(gear);
  let pic = pics.get(src);
  if (!pic) {
    pic = new Image();
    pic.src = src;
    pics.set(src, pic);
  }
  if (!pic.complete || !pic.naturalWidth) return;
  // Flat on the ground, a little turned.
  const h = size * 1.9,
    w = (h * pic.naturalWidth) / pic.naturalHeight;
  x.save();
  x.translate(px, py - size * 0.15);
  x.scale(1, 0.72);
  x.rotate(-0.35);
  x.drawImage(pic, -w / 2, -h / 2, w, h);
  x.restore();
}

/** @typedef {{x: number, y: number, ok?: boolean}} Spot */
/**
 * Draws the heaps in sight. up: a spot of the level (and a height above it, in the size of the 3D
 * models) on the canvas; text: how large the writing is.
 * @param {CanvasRenderingContext2D} x @param {(px: number, h: number, py: number) => Spot} up
 */
export function lootDraw(x, up, text = 12) {
  if (!R.loot?.length) return;
  R.loot = R.loot.filter(
    (/** @type {any} */ l) =>
      (l.by ? R.t - l.gone < LOOT.fly : R.t - l.at < LOOT.stay) && l.at <= R.t,
  );
  const still = SET.anim === false,
    /** @type {{x: number, y: number}[]} */
    names = [];
  for (const l of R.loot) {
    if (!l.by && R.t - l.at > LOOT.lie) {
      l.by = R.units.find((/** @type {any} */ u) => !u.dead && rdist(u, l) < LOOT.near) || null;
      l.gone = R.t;
      if (l.by)
        R.txt.push({
          x: l.by.x,
          y: l.by.y - 20,
          s: l.gear ? '+ ' + gradeName(l.gear) : `+${l.n} ◆`,
          col: l.gear ? '#ffd98a' : '#9fe9ff',
          t: 1,
        });
    }
    if (!delveShown(l)) continue;
    const foot = up(l.x, 0, l.y),
      tall = foot.y - up(l.x, 1, l.y).y;
    if (foot.ok === false || tall <= 0) continue;
    let px = foot.x,
      py = foot.y,
      size = tall * 0.62,
      shown = Math.min(1, (LOOT.stay - (R.t - l.at)) / 2);
    if (l.by) {
      // Up from the ground and into their hands.
      const k = Math.min(1, (R.t - l.gone) / LOOT.fly),
        to = up(l.by.x, 0.8, l.by.y);
      px += (to.x - px) * k;
      py += (to.y - py) * k - Math.sin(k * Math.PI) * tall * 0.5;
      size *= 1 - 0.6 * k;
    } else if (!still) {
      // They drop with a small bounce.
      const k = Math.min(1, (R.t - l.at) / 0.35);
      py -= Math.abs(Math.cos(k * Math.PI * 1.5)) * (1 - k) * tall * 0.9;
    }
    x.save();
    x.globalAlpha = Math.max(0, shown);
    const glow = x.createRadialGradient(px, py, 0, px, py, size * 1.15);
    glow.addColorStop(0, l.gear ? 'rgba(255,196,90,0.55)' : 'rgba(90,205,255,0.5)');
    glow.addColorStop(1, l.gear ? 'rgba(255,196,90,0)' : 'rgba(90,205,255,0)');
    x.fillStyle = glow;
    x.beginPath();
    x.ellipse(px, py, size * 1.15, size * 0.65, 0, 0, Math.PI * 2);
    x.fill();
    if (l.gear) lying(x, l.gear, px, py, size);
    else
      HEAP.forEach(([dx, dy, h, lean], i) => {
        if (l.n < 60 && i > 2) return; // (a few crystals: a small heap)
        crystal(x, px + dx * size, py + dy * size, h * size * (l.n >= 200 ? 1.5 : 1.15), lean);
      });
    if (!still) twinkle(x, px, py - size * 0.4, size * 0.2, (R.t - l.at) * 0.8);
    x.restore();
    if (!l.by) label(x, l, px, py - size * 0.85 - text, text, names, shown);
  }
}
// One crystal standing on (x0, y0): two faces, the left one in the light.
function crystal(
  /** @type {CanvasRenderingContext2D} */ x,
  /** @type {number} */ x0,
  /** @type {number} */ y0,
  /** @type {number} */ h,
  /** @type {number} */ lean,
) {
  const w = h * 0.24;
  x.save();
  x.translate(x0, y0);
  x.rotate(lean);
  const face = (/** @type {number} */ side, /** @type {string} */ colour) => {
    x.fillStyle = colour;
    x.beginPath();
    x.moveTo(0, 0.12 * h);
    x.lineTo(side * w, -0.08 * h);
    x.lineTo(side * w * 0.9, -0.68 * h);
    x.lineTo(0, -h);
    x.closePath();
    x.fill();
  };
  face(1, '#2f7fd0');
  face(-1, '#a9ecff');
  x.strokeStyle = 'rgba(12,38,74,0.75)';
  x.lineWidth = Math.max(0.6, h * 0.045);
  x.beginPath();
  x.moveTo(0, 0.12 * h);
  x.lineTo(w, -0.08 * h);
  x.lineTo(w * 0.9, -0.68 * h);
  x.lineTo(0, -h);
  x.lineTo(-w * 0.9, -0.68 * h);
  x.lineTo(-w, -0.08 * h);
  x.closePath();
  x.stroke();
  x.restore();
}
function twinkle(
  /** @type {CanvasRenderingContext2D} */ x,
  /** @type {number} */ x0,
  /** @type {number} */ y0,
  /** @type {number} */ r,
  /** @type {number} */ time,
) {
  const k = Math.max(0, Math.sin(time * Math.PI * 2));
  if (k < 0.05) return;
  const side = Math.floor(time) % 2 ? 1 : -1;
  x.strokeStyle = `rgba(255,255,255,${k})`;
  x.lineWidth = Math.max(1, r * 0.16);
  x.beginPath();
  x.moveTo(x0 + side * r - r * k, y0);
  x.lineTo(x0 + side * r + r * k, y0);
  x.moveTo(x0 + side * r, y0 - r * k);
  x.lineTo(x0 + side * r, y0 + r * k);
  x.stroke();
}
// How many, on a small dark plate; heaps close together stack theirs.
function label(
  /** @type {CanvasRenderingContext2D} */ x,
  /** @type {{n: number, gear?: any}} */ l,
  /** @type {number} */ px,
  /** @type {number} */ py,
  /** @type {number} */ text,
  /** @type {{x: number, y: number}[]} */ names,
  /** @type {number} */ shown,
) {
  const words = l.gear ? gradeName(l.gear) : t('raid.crystals', { n: l.n }),
    h = text * 1.55;
  x.font = `600 ${text}px Nunito, system-ui, sans-serif`;
  const w = x.measureText(words).width + text;
  while (names.some(o => Math.abs(o.x - px) < w && Math.abs(o.y - py) < h)) py -= h + 1;
  names.push({ x: px, y: py });
  x.globalAlpha = Math.max(0, shown);
  x.fillStyle = 'rgba(8,8,10,0.72)';
  x.fillRect(px - w / 2, py - h / 2, w, h);
  x.fillStyle = l.gear ? '#ffd98a' : '#c9f3ff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(words, px, py + 0.5);
  x.globalAlpha = 1;
}
