// How each class's own skills look, the part that stands or flies over the floor (blades, arrows,
// bones, hands): drawn over the marks of js/classskillsfx.js, on the flat map and in the 3D battle.
// Only to be seen: nothing here changes a fight.
import { fxOn } from './fx.js';
import { FLOOR } from './classskillsfx.js';
import { TAU, circle, clamp, line } from './drawkit.js';
import { clock, fade, inked, place, scatter, through } from './classskillskit.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */
// The i-th of n spots spread evenly inside a mark.
const spot = (
  /** @type {any} */ f,
  /** @type {number} */ i,
  /** @type {number} */ n,
  part = 0.88,
) => {
  const r = f.r * part * Math.sqrt((i + 0.5) / n);
  return { x: f.x + Math.cos(i * 2.4) * r, y: f.y + Math.sin(i * 2.4) * r };
};
/** @type {Record<string, (x: Ctx, f: any, scr: Scr, q: number) => void>} */
const OVER = {
  // The blade itself, at the height of the arm that swings it.
  spin(x, f, scr) {
    const p = place(f);
    for (const [col, wide, h] of /** @type {[string, number, number][]} */ ([
      ['rgba(255,150,70,.6)', 7, 0.62],
      ['#fff4dc', 2.5, 0.72],
    ])) {
      x.strokeStyle = col;
      x.lineWidth = wide;
      for (const half of [0, Math.PI]) {
        x.beginPath();
        for (let i = 0; i <= 9; i++) {
          const a = clock() * 11 + half - i * 0.17,
            s = scr(p.x + Math.cos(a) * 34, h, p.y + Math.sin(a) * 34);
          x.lineTo(s.x, s.y);
        }
        x.stroke();
      }
    }
  },
  // Two cuts crossing: long and red when it was the end.
  finish(x, f, scr, q) {
    const p = scr(f.x, 0.75, f.y),
      long = (f.sure ? 34 : 17) * (0.6 + 0.4 * Math.min(1, q * 3));
    for (const [k, col] of /** @type {[number, string][]} */ ([
      [1, f.sure ? '#d8202c' : '#c9c2b4'],
      [0.6, '#fff2e0'],
    ])) {
      x.fillStyle = col;
      for (const a of [-0.75, 0.75 + Math.PI / 2 + 0.8]) {
        const c = Math.cos(a) * long,
          s = Math.sin(a) * long,
          w = (f.sure ? 6 : 3) * k * (1 - q * 0.6);
        x.beginPath();
        x.moveTo(p.x - c, p.y - s);
        x.lineTo(p.x + (s / long) * w, p.y - (c / long) * w);
        x.lineTo(p.x + c, p.y + s);
        x.lineTo(p.x - (s / long) * w, p.y + (c / long) * w);
        x.fill();
      }
    }
  },
  // The arrow through its foot.
  pin(x, f, scr) {
    const p = place(f),
      tip = scr(p.x + 5, 0, p.y + 3),
      top = scr(p.x + 17, 1.25, p.y + 3),
      dx = top.x - tip.x,
      dy = top.y - tip.y,
      at = (/** @type {number} */ k, off = 0) => ({
        x: tip.x + dx * k - dy * off,
        y: tip.y + dy * k + dx * off,
      });
    inked(x, '#c89a5a', 3, () => line(x, tip, top));
    inked(x, '#f4ead0', 2.5, () => {
      for (const k of [0.78, 0.9, 1.02]) line(x, at(k, 0.13), at(k - 0.1), at(k, -0.13));
    });
  },
  // The arrow on its way through them all.
  line(x, f, scr, q) {
    const go = Math.min(1, q * 1.7),
      on = (/** @type {number} */ k) =>
        scr(f.x + (f.x2 - f.x) * clamp(k), 0.75, f.y + (f.y2 - f.y) * clamp(k));
    x.strokeStyle = 'rgba(255,208,120,.55)';
    x.lineWidth = 9;
    line(x, on(go - 0.45), on(go));
    inked(x, '#fff6dd', 3.5, () => line(x, on(go - 0.2), on(go)));
  },
  // Arrows coming down all the while; those that have fallen stand in the ground.
  rain(x, f, scr) {
    const n = 22,
      now = fxOn() ? (f.full - f.t) * 1.6 : 1;
    x.strokeStyle = '#f0e2bf';
    x.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const at = now + scatter(i),
        k = at % 1,
        fall = clamp(k / 0.3),
        h = (1 - fall) * 3.2,
        g = spot(f, (i + Math.floor(at) * 7) % n, n);
      if (at < 1 && fxOn() && now < scatter(i)) continue;
      x.globalAlpha = fade(f) * (1 - clamp((k - 0.7) / 0.3));
      line(x, scr(g.x - h * 5, h, g.y), scr(g.x - h * 5 - 6, h + 0.75, g.y));
    }
  },
  burn(x, f, scr) {
    const n = Math.min(16, Math.round(f.r / 4.5));
    for (const [col, size] of /** @type {[string, number][]} */ ([
      ['#d9481a', 1],
      ['#ffc25a', 0.55],
    ])) {
      x.fillStyle = col;
      x.globalAlpha = fade(f) * 0.85;
      x.beginPath();
      for (let i = 0; i < n; i++) {
        const g = spot(f, i, n),
          high = (0.35 + 0.4 * scatter(i)) * (0.75 + 0.25 * Math.sin(clock() * 11 + i * 2)),
          foot = scr(g.x, 0, g.y),
          top = scr(g.x + 3 * Math.sin(clock() * 7 + i), high * size, g.y),
          w = 6 * size,
          up = foot.y - top.y;
        x.moveTo(foot.x, foot.y + w * 0.4);
        x.quadraticCurveTo(foot.x - w * 1.5, foot.y - up * 0.3, top.x, top.y);
        x.quadraticCurveTo(foot.x + w * 1.6, foot.y - up * 0.35, foot.x, foot.y + w * 0.4);
      }
      x.fill();
    }
  },
  // Dead arms out of the ground, clutching.
  hands(x, f, scr) {
    const n = 9,
      up = fxOn() ? Math.min(1, (f.full - f.t) * 3, f.t * 3) : 1;
    inked(x, '#c9d6a2', 2.6, () => {
      for (let i = 0; i < n; i++) {
        const g = spot(f, i, n, 0.86),
          lean = Math.sin(clock() * 3 + i * 1.7) * 5,
          h = (0.5 + 0.25 * scatter(i)) * up,
          wrist = scr(g.x + lean, h, g.y);
        line(x, scr(g.x, 0, g.y), wrist);
        for (const k of [-1, 0, 1])
          line(
            x,
            wrist,
            scr(g.x + lean + k * 5, h + 0.2 * up, g.y),
            scr(g.x + lean + k * 4 + 2.5, h + 0.33 * up, g.y),
          );
      }
    });
  },
  // What is seen of them on the way.
  blink(x, f, scr, q) {
    x.fillStyle = '#e4e9ff';
    for (let i = 0; i < 7; i++) {
      const k = (i + 0.5) / 7,
        p = scr(f.x + (f.x2 - f.x) * k, 0.5 + 0.5 * scatter(i), f.y + (f.y2 - f.y) * k),
        r = 5 * clamp(1.3 - Math.abs(q * 1.4 - k) * 2);
      x.beginPath();
      x.moveTo(p.x, p.y - r * 2);
      x.lineTo(p.x + r * 0.6, p.y);
      x.lineTo(p.x, p.y + r * 2);
      x.lineTo(p.x - r * 0.6, p.y);
      x.fill();
    }
  },
  // Green light standing over the grave, thinning as they get up.
  raise(x, f, scr, q) {
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU,
        gx = f.x + Math.cos(a) * f.r * 0.7,
        gy = f.y + Math.sin(a) * f.r * 0.7;
      x.strokeStyle = i % 2 ? '#d6ffc9' : '#6fe06a';
      x.lineWidth = 3 * (1 - q) + 1;
      line(x, scr(gx, q * 0.8, gy), scr(gx, 0.3 + 1.6 * Math.min(1, q * 2), gy));
    }
  },
  // Bones flung out in an arc.
  bones(x, f, scr, q) {
    inked(x, '#f2ead0', 3.5, () => {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * TAU + scatter(i),
          d = f.r * (0.15 + 0.9 * q) * (0.7 + 0.4 * scatter(i + 9)),
          h = 0.4 + Math.sin(Math.min(1, q * 1.1) * Math.PI) * (0.7 + scatter(i + 3)),
          c = scr(f.x + Math.cos(a) * d, h, f.y + Math.sin(a) * d),
          turn = q * 9 + i;
        line(
          x,
          { x: c.x - Math.cos(turn) * 5, y: c.y - Math.sin(turn) * 5 },
          { x: c.x + Math.cos(turn) * 5, y: c.y + Math.sin(turn) * 5 },
        );
      }
    });
  },
  cleanse(x, f, scr, q) {
    const at = place(f);
    x.fillStyle = f.col;
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4,
        p = scr(at.x + Math.cos(a) * 14, 0.2 + (0.4 + scatter(i)) * 1.5 * q + 0.3, at.y);
      circle(x, p, 3 * (1 - q) + 0.8);
      x.fill();
    }
  },
};
/** The same over the floor; false if this is not one. @param {Ctx} x @param {any} f @param {Scr} scr */
export function classFall(x, f, scr) {
  if (!f.full || !FLOOR[f.as]) return false;
  if (!OVER[f.as] || f.on?.dead) return true;
  x.globalAlpha = fade(f);
  x.lineCap = 'round';
  x.lineJoin = 'round';
  OVER[f.as](x, f, scr, through(f));
  x.globalAlpha = 1;
  return true;
}
