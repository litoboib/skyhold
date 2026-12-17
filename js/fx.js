// Battle polish: how hits, steps and swings feel. Lunges, knockback, sparks and blood, a little
// screen shake, dust in the torchlight. Purely visual: nothing here changes a fight's outcome,
// and none of it runs when the game plays itself (balance sweeps) or with Animations turned off.
// Hit-spark colour by monster family (fx in FAMILY, js/monsters.js).
import { FAMILY } from './monsters.js';
import { R } from './raid.js';
import { SET } from './audio.js';

export const FXCOL = Object.fromEntries(Object.entries(FAMILY).map(([k, f]) => [k, f.fx]));
const STILL = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
const fxOn = () => !!R && !R.auto && SET.anim !== false && !(STILL && STILL.matches);

// A swing or shot: the attacker leans into it.
export function fxLunge(o, t) {
  if (!fxOn() || !t) return;
  o.lgAt = R.t;
  o.lgA = Math.atan2(t.y - o.y, t.x - o.x);
}
// A hit lands: the target is knocked back a touch, and sparks fly.
export function fxHit(o, from, col, big) {
  if (!fxOn()) return;
  o.kbAt = R.t;
  o.kbA = from && from.x != null ? Math.atan2(o.y - from.y, o.x - from.x) : Math.random() * 7;
  fxBurst(o.x, o.y - 6, col, big ? 10 : 5, big ? 110 : 70, o.kbA);
  if (big) fxShake(3);
}
// A spray of particles, mostly away from the blow when a direction is given.
export function fxBurst(x, y, col, n, spd, dir) {
  if (!fxOn()) return;
  R.parts = R.parts || [];
  for (let i = 0; i < n; i++) {
    const a = dir == null ? Math.random() * 7 : dir + (Math.random() - 0.5) * 1.8,
      v = spd * (0.4 + Math.random() * 0.8);
    R.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 20,
      t: 0,
      life: 0.35 + Math.random() * 0.35,
      c: col,
      s: 2 + Math.random() * 2.5,
    });
  }
  if (R.parts.length > 240) R.parts.splice(0, R.parts.length - 240);
}
export function fxShake(v) {
  if (fxOn()) R.shake = Math.max(R.shake || 0, v);
}
// The camera's shake this frame.
export function fxJolt() {
  const s = R.shake || 0;
  if (s < 0.2) return { x: 0, y: 0 };
  return { x: (Math.random() - 0.5) * s * 2, y: (Math.random() - 0.5) * s * 2 };
}
// Where to draw o this frame, relative to where it stands: lunge, knockback and a walking bob.
export function fxOffset(o, walk) {
  let x = 0,
    y = 0;
  if (!fxOn()) return { x, y };
  const p = (R.t - (o.lgAt ?? -9)) / 0.2;
  if (p >= 0 && p < 1) {
    const k = Math.sin(p * Math.PI) * 6;
    x += Math.cos(o.lgA) * k;
    y += Math.sin(o.lgA) * k;
  }
  const q = (R.t - (o.kbAt ?? -9)) / 0.15;
  if (q >= 0 && q < 1) {
    const k = (1 - q) * 3.5;
    x += Math.cos(o.kbA) * k;
    y += Math.sin(o.kbA) * k;
  }
  if (walk) {
    const d = Math.hypot(o.x - (o.fxX ?? o.x), o.y - (o.fxY ?? o.y));
    o.fxX = o.x;
    o.fxY = o.y;
    if (d > 0.15 && d < 30) o.fxW = (o.fxW || 0) + d * 0.32;
    else o.fxW = 0;
    y -= Math.abs(Math.sin(o.fxW || 0)) * 2.6;
  }
  return { x, y };
}
// Once a frame, in real time (so particles settle even while paused).
export function fxTick(dt) {
  if (!R) return;
  R.shake = (R.shake || 0) * Math.pow(0.02, dt);
  (R.parts || []).forEach(p => {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.05, dt);
    p.vy = p.vy * Math.pow(0.05, dt) + 160 * dt;
  });
  if (R.parts) R.parts = R.parts.filter(p => p.t < p.life);
}
export function fxDraw(x) {
  (R.parts || []).forEach(p => {
    x.globalAlpha = Math.max(0, 1 - p.t / p.life);
    x.fillStyle = p.c;
    x.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
  });
  x.globalAlpha = 1;
}
// Dust hanging in the air of the halls, seen only where light falls.
export function fxMotes(x, ox, oy, vw, vh) {
  if (!fxOn() || !R.map.grid) return;
  if (!R.motes)
    R.motes = Array.from({ length: 46 }, () => ({
      x: Math.random(),
      y: Math.random(),
      p: Math.random() * 7,
      s: 0.6 + Math.random() * 1.2,
    }));
  x.fillStyle = 'rgba(255,236,190,.35)';
  R.motes.forEach(m => {
    const mx = ox + ((m.x * vw + Math.sin(R.t * 0.3 + m.p) * 14 + R.t * 3) % vw),
      my = oy + ((m.y * vh + Math.cos(R.t * 0.25 + m.p) * 10 + R.t * 1.5) % vh);
    x.globalAlpha = 0.4 + Math.sin(R.t + m.p) * 0.3;
    x.fillRect(mx, my, m.s, m.s);
  });
  x.globalAlpha = 1;
}
// Cracks, moss, puddles and old bones on the dungeon floors (made with the layout).
export function fxDeco(rooms, rnd) {
  const out = [];
  rooms.forEach(r => {
    const n = Math.round((r.w * r.h) / 14000) + 1;
    for (let i = 0; i < n; i++) {
      const x = r.x + 12 + rnd() * (r.w - 24),
        y = r.y + 16 + rnd() * (r.h - 28),
        k = rnd();
      if (k < 0.4) {
        const pts = [[x, y]];
        let a = rnd() * 7;
        for (let j = 0; j < 3 + Math.floor(rnd() * 3); j++) {
          a += (rnd() - 0.5) * 1.4;
          const [px, py] = pts[pts.length - 1];
          pts.push([px + Math.cos(a) * (6 + rnd() * 9), py + Math.sin(a) * (6 + rnd() * 9)]);
        }
        out.push({ k: 'crack', x, y, pts });
      } else if (k < 0.65) out.push({ k: 'moss', x, y, r: 6 + rnd() * 10 });
      else if (k < 0.82) out.push({ k: 'puddle', x, y, r: 7 + rnd() * 9 });
      else out.push({ k: 'bones', x, y, a: rnd() * 7 });
    }
  });
  return out;
}
export function fxDrawDeco(x, deco, ox, oy, vw, vh) {
  (deco || []).forEach(d => {
    if (d.x < ox - 40 || d.x > ox + vw + 40 || d.y < oy - 40 || d.y > oy + vh + 40) return;
    if (d.k === 'crack') {
      x.strokeStyle = 'rgba(10,8,6,.55)';
      x.lineWidth = 1.1;
      x.beginPath();
      d.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py)));
      x.stroke();
    } else if (d.k === 'moss') {
      x.fillStyle = 'rgba(70,96,46,.32)';
      x.beginPath();
      x.ellipse(d.x, d.y, d.r, d.r * 0.6, 0, 0, 7);
      x.fill();
      x.fillStyle = 'rgba(96,128,60,.28)';
      x.beginPath();
      x.ellipse(d.x - d.r * 0.3, d.y - 1, d.r * 0.5, d.r * 0.3, 0, 0, 7);
      x.fill();
    } else if (d.k === 'puddle') {
      x.fillStyle = 'rgba(20,28,40,.45)';
      x.beginPath();
      x.ellipse(d.x, d.y, d.r, d.r * 0.5, 0, 0, 7);
      x.fill();
      x.strokeStyle = `rgba(160,190,220,${0.12 + Math.sin(R.t * 1.5 + d.x) * 0.06})`;
      x.lineWidth = 1;
      x.beginPath();
      x.ellipse(d.x - d.r * 0.2, d.y - 1, d.r * 0.5, d.r * 0.22, 0, 3.4, 5.8);
      x.stroke();
    } else {
      x.save();
      x.translate(d.x, d.y);
      x.rotate(d.a);
      x.strokeStyle = 'rgba(214,206,186,.55)';
      x.lineWidth = 2;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(-7, 0);
      x.lineTo(7, 0);
      x.moveTo(-3, -5);
      x.lineTo(2, 5);
      x.stroke();
      x.fillStyle = 'rgba(214,206,186,.6)';
      x.beginPath();
      x.arc(10, -3, 3, 0, 7);
      x.fill();
      x.restore();
    }
  });
}
