// How each class's own skills look and sound (js/classskills.js has the rules), shared by the flat
// map and the 3D battle: marks on the floor, what stands or flies over them, and the signs on
// whoever is gritting their teeth or weakened. Only to be seen: nothing here changes a fight. With
// Animations off everything stands still.
//
// The marks on the floor use only lines and arcs, as those in js/hitfx.js must.
import { R } from './raid.js';
import { fxOn } from './fx.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
/** @typedef {(x: number, h: number, y: number) => {x: number, y: number}} Scr */
const TAU = Math.PI * 2;
const clamp = (/** @type {number} */ v) => Math.max(0, Math.min(1, v));
const scatter = (/** @type {number} */ n) => {
  const v = Math.sin(n * 53.3 + 7.9) * 31415.93;
  return v - Math.floor(v);
};
const clock = () => (fxOn() ? R.t : 0);
// How far a mark is through its time, 0 to 1 (Animations off: as it looks in the middle).
const through = (/** @type {any} */ f) => (fxOn() ? 1 - clamp(f.t / f.full) : 0.4);
// Strong at once, and gone softly in its last quarter second.
const fade = (/** @type {any} */ f) => Math.min(1, f.t * 4);
// Where the mark is: with whoever wears it.
const place = (/** @type {any} */ f) => (f.on ? { x: f.on.x, y: f.on.y } : { x: f.x, y: f.y });
function circle(
  /** @type {Ctx} */ x,
  /** @type {any} */ p,
  /** @type {number} */ r,
  from = 0,
  to = TAU,
) {
  x.beginPath();
  x.arc(p.x, p.y, Math.max(1, r), from, to);
}
// n points round p, each joined from the distance `a` to the distance `b`, turned by `lean`.
function spokes(
  /** @type {Ctx} */ x,
  /** @type {any} */ p,
  /** @type {number} */ n,
  /** @type {number} */ a,
  /** @type {number} */ b,
  turn = 0,
  lean = 0,
) {
  x.beginPath();
  for (let i = 0; i < n; i++) {
    const c = turn + (i / n) * TAU;
    x.moveTo(p.x + Math.cos(c) * a, p.y + Math.sin(c) * a);
    x.lineTo(p.x + Math.cos(c + lean) * b, p.y + Math.sin(c + lean) * b);
  }
  x.stroke();
}
// A long blade of light from one spot to another, `w` wide at its head.
function streak(
  /** @type {Ctx} */ x,
  /** @type {any} */ a,
  /** @type {any} */ b,
  /** @type {number} */ w,
) {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1,
    sx = (-(b.y - a.y) / d) * w,
    sy = ((b.x - a.x) / d) * w;
  x.beginPath();
  x.moveTo(a.x, a.y);
  x.lineTo(b.x + sx, b.y + sy);
  x.lineTo(b.x - sx, b.y - sy);
  x.fill();
}

// ---------- on the floor ----------
/** @type {Record<string, (x: Ctx, f: any, p: {x: number, y: number}, q: number) => void>} */
const FLOOR = {
  // Whirlwind: three blades of fire-lit steel, round and round with the Brawler.
  spin(x, f, p) {
    for (let k = 0; k < 3; k++) {
      const a = clock() * 11 + (k * TAU) / 3;
      for (const [col, wide, long] of /** @type {[string, number, number][]} */ ([
        ['rgba(214,92,40,.75)', 9, 1.5],
        ['#ffe6bd', 3.5, 0.9],
      ])) {
        x.strokeStyle = col;
        x.lineWidth = wide;
        circle(x, p, f.r - 5, a - long, a);
        x.stroke();
      }
    }
  },
  // Shoulder Charge: the ground torn up behind them, and the blow's star.
  rush(x, f, p, q) {
    x.fillStyle = 'rgba(60,38,22,.7)';
    streak(x, { x: f.x2, y: f.y2 }, p, 13);
    x.fillStyle = 'rgba(255,196,120,.75)';
    streak(x, { x: f.x2, y: f.y2 }, p, 5);
    x.strokeStyle = '#ffd9a0';
    x.lineWidth = 4;
    spokes(x, p, 9, f.r * (0.5 + q), f.r * (0.9 + 1.1 * q), 0.2);
  },
  // Grit: heavy plates closing round their feet.
  grit(x, f, p, q) {
    x.strokeStyle = '#ffb45a';
    x.lineWidth = 6;
    for (let k = 0; k < 4; k++) {
      circle(x, p, f.r * (1.7 - 0.8 * Math.min(1, q * 2)), k * 1.571 + 0.25, k * 1.571 + 1.32);
      x.stroke();
    }
  },
  finish(x, f, p, q) {
    if (!f.sure) return;
    x.strokeStyle = 'rgba(190,20,30,.85)';
    x.lineWidth = 4;
    circle(x, p, f.r * (0.7 + q));
    x.stroke();
  },
  // Pinning Arrow: cracks round the nailed foot, and a rim that empties as it comes loose.
  pin(x, f, p) {
    x.strokeStyle = 'rgba(20,12,8,.8)';
    x.lineWidth = 3;
    spokes(x, p, 7, 6, f.r, 0.3, 0.25);
    x.strokeStyle = '#ffe9a8';
    circle(x, p, f.r, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(f.t / f.full));
    x.stroke();
  },
  // Long Shot: the lane the arrow cuts.
  line(x, f, p, q) {
    const to = { x: f.x2, y: f.y2 };
    x.fillStyle = `rgba(255,214,130,${0.42 * (1 - q)})`;
    streak(x, to, p, f.r);
    streak(x, p, to, f.r);
    x.strokeStyle = '#fff3cf';
    x.lineWidth = 3 * (1 - q) + 0.5;
    x.beginPath();
    x.moveTo(p.x, p.y);
    x.lineTo(to.x, to.y);
    x.stroke();
  },
  // Barrage: the ground it falls on.
  rain(x, f, p) {
    x.fillStyle = 'rgba(40,28,14,.38)';
    circle(x, p, f.r);
    x.fill();
    x.strokeStyle = '#e8c884';
    x.lineWidth = 2.5;
    x.setLineDash([10, 7]);
    circle(x, p, f.r);
    x.stroke();
    x.setLineDash([]);
  },
  // Fireball's ground, burning on.
  burn(x, f, p) {
    x.fillStyle = 'rgba(34,10,4,.6)';
    circle(x, p, f.r);
    x.fill();
    x.fillStyle = `rgba(232,84,22,${0.24 + 0.08 * Math.sin(clock() * 9)})`;
    circle(x, p, f.r * 0.86);
    x.fill();
    x.strokeStyle = '#ff8a2c';
    x.lineWidth = 2.5;
    circle(x, p, f.r);
    x.stroke();
  },
  // Grave Hands: turned earth, with a sick green light in it.
  hands(x, f, p) {
    x.fillStyle = 'rgba(16,22,12,.66)';
    circle(x, p, f.r);
    x.fill();
    x.strokeStyle = '#86b85c';
    x.lineWidth = 2.5;
    circle(x, p, f.r);
    x.stroke();
    x.strokeStyle = 'rgba(134,184,92,.4)';
    spokes(x, p, 11, f.r * 0.3, f.r * 0.9, 0.4, 0.3);
  },
  // Blink: a ring that shuts where they were, one that opens where they are.
  blink(x, f, p, q) {
    x.strokeStyle = '#cfd8ff';
    x.lineWidth = 3;
    circle(x, p, f.r * (1 - q));
    x.stroke();
    circle(x, { x: f.x2, y: f.y2 }, f.r * (0.3 + q));
    x.stroke();
    x.lineWidth = 2;
    spokes(x, { x: f.x2, y: f.y2 }, 8, f.r * (0.6 + q * 0.6), f.r * (0.8 + q));
  },
  // Repel: a wave running outward, arrowheads on its front.
  repel(x, f, p, q) {
    const r = f.r * (0.25 + 0.85 * (1 - (1 - q) ** 2));
    x.strokeStyle = f.col;
    x.lineWidth = 6 * (1 - q) + 2;
    circle(x, p, r);
    x.stroke();
    x.lineWidth = 3;
    x.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      x.moveTo(p.x + Math.cos(a - 0.13) * r * 0.86, p.y + Math.sin(a - 0.13) * r * 0.86);
      x.lineTo(p.x + Math.cos(a) * r * 1.1, p.y + Math.sin(a) * r * 1.1);
      x.lineTo(p.x + Math.cos(a + 0.13) * r * 0.86, p.y + Math.sin(a + 0.13) * r * 0.86);
    }
    x.stroke();
  },
  // Raise: a green seal over the grave.
  raise(x, f, p, q) {
    x.strokeStyle = '#8dff8a';
    x.lineWidth = 3;
    circle(x, p, f.r);
    x.stroke();
    x.lineWidth = 2;
    spokes(x, p, 5, f.r, f.r, q * 2, TAU * 0.4);
  },
  // Bone Burst: a pale shock running out.
  bones(x, f, p, q) {
    const r = f.r * (0.2 + 0.8 * (1 - (1 - q) ** 3));
    x.fillStyle = `rgba(222,232,190,${0.35 * (1 - q)})`;
    circle(x, p, r);
    x.fill();
    x.strokeStyle = '#e9e2c0';
    x.lineWidth = 5 * (1 - q) + 1;
    circle(x, p, r);
    x.stroke();
  },
  // Wither Touch: thorns closing on one monster.
  touch(x, f, p, q) {
    x.strokeStyle = f.col;
    x.lineWidth = 3;
    const r = f.r * (1.5 - 0.6 * q);
    circle(x, p, r);
    x.stroke();
    spokes(x, p, 9, r, r * 0.6, -q, 0.2);
  },
  // Cleanse: clean water running off them.
  cleanse(x, f, p, q) {
    x.strokeStyle = f.col;
    for (const [k, w] of [
      [0.5, 3],
      [0.9, 1.5],
    ]) {
      x.lineWidth = w;
      circle(x, p, f.r * (k + q * 0.6));
      x.stroke();
    }
  },
};
/** Whether mark f is ground a champion's skill lies on for a while: it goes under what warns of a blow
 * (js/raidcontrol.js). @param {any} f */
export const underfoot = f =>
  f.k === 'ring' && !!f.full && ['rain', 'burn', 'hands'].includes(f.as);
/** Draws a class skill's mark on the floor; false if this is not one. @param {Ctx} x @param {any} f */
export function classMark(x, f) {
  const draw = f.full && FLOOR[f.as];
  if (!draw) return false;
  if (f.on?.dead) return true;
  x.globalAlpha = fade(f);
  x.lineCap = 'round';
  draw(x, f, place(f), through(f));
  x.lineCap = 'butt';
  x.globalAlpha = 1;
  return true;
}

// ---------- standing or flying over it ----------
const line = (/** @type {Ctx} */ x, /** @type {{x: number, y: number}[]} */ ...pts) => {
  x.beginPath();
  for (const p of pts) x.lineTo(p.x, p.y);
  x.stroke();
};
// Lines drawn twice: a dark edge first, so that they show on any ground.
function inked(
  /** @type {Ctx} */ x,
  /** @type {string} */ col,
  /** @type {number} */ wide,
  /** @type {() => void} */ draw,
) {
  x.strokeStyle = 'rgba(12,8,6,.8)';
  x.lineWidth = wide + 2.5;
  draw();
  x.strokeStyle = col;
  x.lineWidth = wide;
  draw();
}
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

// ---------- on the body ----------
/**
 * Plates of amber round a champion under Grit, and arrows sinking over a monster made weaker.
 * bar: the health bar's left end (null: none shows); mid: the middle of the body.
 * @param {Ctx} x @param {any} o @param {{x: number, y: number} | null} bar @param {{x: number, y: number}} mid
 */
export function classBody(x, o, bar, mid, size = 1) {
  if (o.grit > 0) {
    x.globalAlpha = Math.min(1, o.grit * 3);
    for (const [col, wide] of /** @type {[string, number][]} */ ([
      ['rgba(30,14,4,.8)', 7],
      ['#ffb45a', 4],
    ])) {
      x.strokeStyle = col;
      x.lineWidth = wide * size;
      for (let k = 0; k < 4; k++) {
        const a = clock() * 1.2 + (k * TAU) / 4;
        circle(x, mid, 23 * size, a, a + 1.05);
        x.stroke();
      }
    }
    x.globalAlpha = 1;
  }
  if (o.feeble > 0) {
    const at = { x: (bar ? bar.x : mid.x - 14 * size) - 10 * size, y: bar ? bar.y : mid.y - 18 };
    x.lineJoin = 'round';
    inked(x, '#c3d06a', 2.4 * size, () => {
      for (const k of [0, 6]) {
        const y = at.y + (k - 4 + Math.sin(clock() * 5) * 1.5) * size;
        line(x, { x: at.x - 5 * size, y }, { x: at.x, y: y + 5 * size }, { x: at.x + 5 * size, y });
      }
    });
  }
}

// ---------- heard ----------
/** Two or three short sweeps each, as in BLOWS (js/audio.js): from, to, seconds, level, delay, wave.
 * @type {Record<string, [number, number, number, number, number?, OscillatorType?][]>} */
export const CLASS_SOUNDS = {
  spin: [0, 0.32, 0.64].flatMap(at => [
    /** @type {[number, number, number, number, number, OscillatorType]} */ ([
      240,
      620,
      0.26,
      0.055,
      at,
      'triangle',
    ]),
  ]),
  rush: [
    [90, 240, 0.32, 0.1, 0, 'sawtooth'],
    [320, 700, 0.26, 0.03, 0.04, 'triangle'],
  ],
  crash: [
    [150, 40, 0.3, 0.24, 0, 'triangle'],
    [700, 190, 0.12, 0.06, 0, 'square'],
  ],
  grit: [
    [98, 92, 0.42, 0.13, 0, 'sawtooth'],
    [660, 640, 0.2, 0.04, 0.05, 'triangle'],
  ],
  finish: [
    [1900, 500, 0.12, 0.06, 0, 'triangle'],
    [210, 44, 0.32, 0.2, 0.06, 'triangle'],
  ],
  pin: [
    [1300, 300, 0.08, 0.06, 0, 'triangle'],
    [240, 90, 0.12, 0.15, 0.09, 'square'],
  ],
  line: [
    [380, 1900, 0.16, 0.05, 0, 'triangle'],
    [1700, 260, 0.34, 0.07, 0.08, 'triangle'],
  ],
  rain: [0, 0.12, 0.26, 0.38, 0.55].map(at => [1500 - at * 700, 380, 0.13, 0.035, at, 'triangle']),
  blink: [
    [420, 1680, 0.13, 0.06],
    [1680, 840, 0.2, 0.045, 0.12],
  ],
  repel: [
    [130, 420, 0.12, 0.14, 0, 'triangle'],
    [420, 70, 0.4, 0.13, 0.08, 'triangle'],
  ],
  raise: [
    [55, 165, 0.8, 0.13, 0, 'triangle'],
    [220, 311, 0.7, 0.045, 0.15, 'sawtooth'],
  ],
  bones: [
    [900, 180, 0.1, 0.09, 0, 'square'],
    [1250, 420, 0.09, 0.05, 0.07, 'square'],
    [130, 40, 0.35, 0.2, 0, 'triangle'],
  ],
  hands: [
    [70, 46, 0.7, 0.15, 0, 'sawtooth'],
    [180, 120, 0.5, 0.05, 0.12, 'triangle'],
  ],
  touch: [
    [520, 196, 0.5, 0.07, 0, 'sawtooth'],
    [260, 98, 0.55, 0.06, 0.05],
  ],
  cleanse: [
    [880, 1320, 0.2, 0.05],
    [1320, 1760, 0.3, 0.04, 0.12],
  ],
};
