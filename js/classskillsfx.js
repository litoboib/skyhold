// How each class's own skills look (js/classskills.js has the rules), shared by the flat map and the
// 3D battle: the marks on the floor, and the signs on whoever is gritting their teeth or weakened.
// What stands or flies over the marks is js/classskillsover.js, the pen js/classskillskit.js, the
// sounds js/classskillsound.js. Only to be seen: nothing here changes a fight. With
// Animations off everything stands still.
//
// The marks on the floor use only lines and arcs, as those in js/hitfx.js must.
import { TAU, circle, clamp, line } from './drawkit.js';
import { clock, fade, inked, place, spokes, streak, through } from './classskillskit.js';

/** @typedef {CanvasRenderingContext2D} Ctx */

// ---------- on the floor ----------
/** @type {Record<string, (x: Ctx, f: any, p: {x: number, y: number}, q: number) => void>} */
export const FLOOR = {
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
