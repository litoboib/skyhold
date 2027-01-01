// Battle polish: how hits, steps and swings feel. Lunges, knockback, sparks and blood, a little
// screen shake, dust in the torchlight. Purely visual: nothing here changes a fight's outcome,
// and none of it runs when the game plays itself (balance sweeps) or with Animations turned off.
// The battle's rules ask for these with the 'fx' signal (js/hooks.js).
import { R } from './raid.js';
import { SET } from './settings.js';
import { on } from './hooks.js';

on('fx', (/** @type {string} */ k, /** @type {any[]} */ ...a) => {
  if (k === 'hit') fxHit(a[0], a[1], a[2], a[3]);
  else if (k === 'lunge') fxLunge(a[0], a[1], a[2]);
  else if (k === 'burst') fxBurst(a[0], a[1], a[2], a[3], a[4], a[5]);
  else if (k === 'shake') fxShake(a[0]);
  else if (k === 'freeze') fxFreeze(a[0]);
  else if (k === 'slam') {
    fxBurst(a[0], a[1], '#6d5a48', 14, 120);
    fxShake(4);
  }
});
const STILL = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether a battle's flourishes play: watched, and with Animations on. */
export const fxOn = () => !!R && !R.auto && SET.anim !== false && !STILL.matches;

// A swing or shot: the attacker leans into it. cut: which of a tank's three swings it is, if one is.
export function fxLunge(o, t, cut) {
  if (!fxOn() || !t) return;
  o.lgK = cut;
  o.lgAt = R.t;
  o.lgA = Math.atan2(t.y - o.y, t.x - o.x);
}
// The last blow each one took: whether it was a big one, and when it killed. (Kept here and not on
// them: a trip into the Mist is saved with everything on them.)
/** @type {WeakMap<any, { big: boolean, fell: number | null }>} */
const blows = new WeakMap();
// The camera's nudge: which way, and for how long it has swung.
const nudge = { a: 0, t: 0 };
// A hit lands: the target is knocked back a touch, and sparks fly.
export function fxHit(o, from, col, big) {
  if (!fxOn()) return;
  o.kbAt = R.t;
  o.kbA = from && from.x != null ? Math.atan2(o.y - from.y, o.x - from.x) : Math.random() * 7;
  // The killing blow throws the body back (fxOffset).
  blows.set(o, { big, fell: o.hp <= 0 ? R.t : null });
  // Steel strikes a few hot sparks, and blood follows.
  fxBurst(o.x, o.y - 6, '#ffd9a0', big ? 4 : 2, big ? 170 : 120, o.kbA);
  fxBurst(o.x, o.y - 6, col, big ? 6 : 3, big ? 110 : 70, o.kbA);
  // The camera feels only a heavy blow to one of the party, or a deep one to a boss.
  if (big && (o.c || o.boss)) fxShake(2.5);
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
      life: 0.2 + Math.random() * 0.3,
      c: col,
      s: 2 + Math.random() * 2.5,
    });
  }
  if (R.parts.length > 240) R.parts.splice(0, R.parts.length - 240);
}
export function fxShake(v) {
  if (!fxOn() || v <= (R.shake || 0)) return;
  R.shake = v;
  nudge.t = 0;
  nudge.a = Math.random() * 7;
}
// A heavy blow lands: the fight stands still for a few hundredths of a second (the picture goes on).
let hold = 0;
export function fxFreeze(secs) {
  if (fxOn()) hold = Math.max(hold, Math.min(0.08, secs));
}
/** Whether the fight stands still this frame, dt seconds long (js/raidloop.js asks once a frame). */
export function fxHeld(dt) {
  if (hold <= 0 || !fxOn()) {
    hold = 0;
    return false;
  }
  hold -= dt;
  return true;
}
// The camera's nudge this frame: one push that swings back and settles, never a rattle.
export function fxJolt() {
  const s = R.shake || 0;
  if (s < 0.1 || !fxOn()) return { x: 0, y: 0 };
  const k = s * Math.cos(nudge.t * 34);
  return { x: Math.cos(nudge.a) * k, y: Math.sin(nudge.a) * k };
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
  if (o.dead) {
    // Thrown back by the blow that killed it, and there it lies.
    const at = blows.get(o)?.fell ?? null,
      f = at === null ? 0 : Math.max(0, Math.min(1, (R.t - at) / 0.35)),
      k = 11 * (1 - (1 - f) ** 3);
    return { x: Math.cos(o.kbA || 0) * k, y: Math.sin(o.kbA || 0) * k };
  }
  const big = blows.get(o)?.big,
    q = (R.t - (o.kbAt ?? -9)) / (big ? 0.2 : 0.15);
  if (q >= 0 && q < 1) {
    const k = (1 - q) * (big ? 6 : 3.5);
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
  if (R && R.speed) FALL.t += dt;
  if (!R) return;
  R.shake = (R.shake || 0) * Math.pow(0.0004, dt);
  nudge.t += dt;
  (R.parts || []).forEach(p => {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.05, dt);
    p.vy = p.vy * Math.pow(0.05, dt) + 160 * dt;
  });
  if (R.parts) R.parts = R.parts.filter(p => p.t < p.life);
}
// Each is a streak along its flight, then a speck. at: where a spot of the level is on the
// canvas (3D); size: its scale there.
/** @param {CanvasRenderingContext2D} x @param {(q: any) => {x: number, y: number}} [at] */
export function fxDraw(x, at = q => q, size = 1) {
  if (!R.parts || !R.parts.length) return;
  const base = x.getTransform();
  let col = '',
    turned = false;
  for (const p of R.parts) {
    const left = 1 - p.t / p.life;
    if (left <= 0) continue;
    const q = at(p);
    x.globalAlpha = Math.min(1, left * 1.6);
    if (col !== p.c) x.fillStyle = col = p.c;
    if (left < 0.55) {
      // Slowed down, it is only a speck.
      if (turned) x.setTransform(base);
      turned = false;
      const s = p.s * 0.8 * size;
      x.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      continue;
    }
    const v = Math.hypot(p.vx, p.vy) || 1,
      long = p.s * (0.6 + v * 0.013) * size,
      wide = p.s * 0.7 * size,
      c = (base.a * p.vx) / v,
      s = (base.a * p.vy) / v;
    turned = true;
    x.setTransform(c, s, -s, c, base.a * q.x + base.e, base.a * q.y + base.f);
    x.fillRect(-long, -wide / 2, long, wide);
  }
  x.setTransform(base);
  x.globalAlpha = 1;
}
// Dust hanging in the air of the halls, seen only where light falls.
export function fxMotes(x, ox, oy, vw, vh) {
  if (!fxOn() || !R.map.rooms) return;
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
// Snow falling in the Frozen Reach, drawn flat (in 3D: d3Snow in js/delve3dpaint.js). Every flake
// has a size, speed and sway of its own, and keeps its place as the camera moves over the ground.
/** Seconds the snow has fallen: it stops while the battle is paused, and no speed hurries it. */
export const FALL = { t: 0 };
const flakes = Array.from({ length: 80 }, () => ({
  x: Math.random(),
  y: Math.random(),
  p: Math.random() * 7,
  r: 0.5 + Math.random() ** 2 * 1.1,
  v: 16 + Math.random() * 20,
}));
export function fxSnow(x, ox, oy, vw, vh) {
  const left = R.map.divide || 0;
  if (!fxOn() || ox + vw < left || (!R.map.divide && R.mist.region !== 'frost')) return;
  const w = vw + 20,
    h = vh + 20,
    wrap = (/** @type {number} */ v, /** @type {number} */ n) => ((v % n) + n) % n;
  x.fillStyle = 'rgba(244,251,255,.6)';
  x.beginPath();
  for (const f of flakes) {
    const mx = ox - 10 + wrap(f.x * w + FALL.t * 7 + Math.sin(FALL.t * 0.8 + f.p) * 9 - ox, w),
      my = oy - 10 + wrap(f.y * h + FALL.t * f.v - oy, h);
    if (mx < left) continue;
    x.moveTo(mx + f.r, my);
    x.arc(mx, my, f.r, 0, 7);
  }
  x.fill();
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

// One district standard for the flat map and the 3D camera's overlay.
// The red fork and the blue star are distinguishable without colour.
export function districtBanner(ctx, camp, x, y, scale) {
  const motion = fxOn(),
    free = camp.freed;
  const age = free && motion ? 4 - camp.cheer : 4;
  const wave = motion ? R.t * 4 + camp.i : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.fillStyle = '#0c1019aa';
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 3, 0, 0, 7);
  ctx.fill();
  if (age < 1.5) {
    const p = age / 1.5;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = '#ffdf88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 + 50 * p, 4 + 20 * p, 0, 0, 7);
    ctx.stroke();
    ctx.fillStyle = '#fff3b2';
    for (let i = 0; i < 14; i++) {
      const t = Math.max(0, p - (i % 4) * 0.06);
      const dx = Math.sin(i * 2.4) * 34 * Math.sqrt(t);
      ctx.fillRect(dx, -10 - t * (60 + (i % 5) * 12), 2, 4);
    }
    ctx.restore();
  }
  ctx.fillStyle = '#251923';
  ctx.fillRect(-2.5, -65, 5, 65);
  ctx.fillStyle = '#dfae61';
  ctx.fillRect(-1, -65, 2, 64);
  ctx.save();
  ctx.translate(0, -67);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffdd85';
  ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
  ctx.translate(1, -62 + 32 * Math.pow(1 - Math.min(1, age / 0.65), 3));
  const bend = i => Math.sin(i * 0.16 - wave) * i * 0.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let i = 4; i <= 40; i += 4) ctx.lineTo(i, bend(i));
  ctx.lineTo(free ? 34 : 26, 12 + bend(30));
  for (let i = 40; i >= 0; i -= 4) ctx.lineTo(i, 24 + bend(i));
  ctx.closePath();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#191625';
  ctx.stroke();
  const silk = ctx.createLinearGradient(0, 0, 40, 0);
  silk.addColorStop(0, free ? '#152e67' : '#641126');
  silk.addColorStop(0.48, free ? '#2979bc' : '#ce3938');
  silk.addColorStop(1, free ? '#132d6e' : '#6b0c23');
  ctx.fillStyle = silk;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = free ? '#ffdc79' : '#ed9462';
  ctx.stroke();
  ctx.translate(15, 12 + bend(15));
  ctx.fillStyle = '#fff3bc';
  ctx.beginPath();
  if (free) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        r = i % 2 ? 3 : 9;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  } else {
    ctx.moveTo(-9, -6);
    ctx.lineTo(0, 1);
    ctx.lineTo(9, -6);
    ctx.lineTo(6, 3);
    ctx.lineTo(0, 7);
    ctx.lineTo(-6, 3);
  }
  ctx.fill();
  ctx.restore();
}
