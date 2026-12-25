// What a monster's trick looks like (js/raidcasts.js has the rules), shared by the flat map
// (js/raiddraw.js) and the 3D battle (js/delve3dframe.js, js/delve3dfig.js): the bar over one that
// is casting, the stars round a dazed one, the marks over goblins a chant works on, and the powder
// goblin's keg and its sparks. Only to be seen: nothing here changes a fight.
import { R } from './raid.js';
import { BREAK, RAID } from './dungeons.js';
import { kindOf } from './combat.js';
import { fxOn } from './fx.js';

/** @typedef {CanvasRenderingContext2D} Ctx */
const clock = () => (fxOn() ? R.t : 0);
const scatter = (/** @type {number} */ n) => {
  const v = Math.sin(n * 91.7 + 3.1) * 24634.63;
  return v - Math.floor(v);
};
/** So many monsters awake that what matters less steps back: their health bars and the numbers on
 * them (js/hitfx.js), so that a cast, a lit fuse and the boss are seen at once. */
export function crowded() {
  let n = 0;
  for (const g of R.gobs) if (g.aggro && !g.dead && R.t >= g.spawnAt && ++n > 5) return true;
  return false;
}
/** Whether monster g has a sign to answer: its mark goes over everything else. @param {any} g */
export const urgent = g => !!(g.cast || g.fuse || g.aim);
// One warning over the gate for the nearest breach. Several monsters can attack
// together, each with its own timer. Never add their progress to one another's.
/** @param {Ctx} x @param {(px:number, h:number, py:number)=>{x:number,y:number,ok?:boolean}} project */
export function gateWarning(x, project) {
  if (R.mode !== 'defense' || R.over) return;
  let time = 0;
  for (const g of R.gobs) if (!g.dead && !g.aggro && g.gateT > time) time = g.gateT;
  if (!time) return;
  const gate = R.map.gate,
    p = project(gate.x, 2.8, gate.y - gate.clearance);
  if (p.ok === false) return;
  const w = 48,
    q = Math.min(1, time / BREAK.atGate),
    left = Math.round(p.x) - 16,
    y = Math.round(p.y) - 3;
  x.save();
  x.fillStyle = '#160e0b';
  x.fillRect(left - 17, y - 4, w + 20, 14);
  x.fillStyle = '#553328';
  x.fillRect(left, y, w, 6);
  x.fillStyle = q >= 2 / 3 ? '#ff5236' : '#ffb32c';
  x.fillRect(left, y, w * q, 6);
  // A little gatehouse beside the bar distinguishes this from health or a spell.
  x.fillStyle = '#ffde92';
  x.fillRect(left - 15, y + 1, 11, 7);
  for (let i = 0; i < 3; i++) x.fillRect(left - 15 + i * 4, y - 2, 3, 3);
  x.fillStyle = '#160e0b';
  x.fillRect(left - 11, y + 4, 3, 4);
  for (let i = 1; i < BREAK.atGate; i++) x.fillRect(left + (w * i) / BREAK.atGate, y, 1, 6);
  x.restore();
}

/** The boss's health, wider than the others' and framed in gold.
 * @param {Ctx} x @param {any} g @param {{x: number, y: number}} p */
export function bossBar(x, g, p, size = 1) {
  const w = 58 * size,
    h = 7 * size;
  x.fillStyle = '#0b0605';
  x.fillRect(p.x - w / 2 - 2, p.y - 2, w + 4, h + 4);
  x.fillStyle = '#e2392f';
  x.fillRect(p.x - w / 2, p.y, w * Math.max(0, g.hp / g.max), h);
  x.strokeStyle = '#ffcf5a';
  x.lineWidth = 1.6;
  x.strokeRect(p.x - w / 2 - 2, p.y - 2, w + 4, h + 4);
}
/**
 * Over monster g: p is just above its head, keg where the powder goblin's keg stands on the screen.
 * @param {Ctx} x @param {any} g @param {{x: number, y: number}} p @param {{x: number, y: number}} keg
 */
export function trickMarks(x, g, p, keg, size = 1) {
  if (g.cast) {
    // Fills from the left; full, the spell is done.
    const w = 46 * size,
      h = 8 * size,
      q = Math.max(0, Math.min(1, (R.t - g.cast.from) / (g.cast.end - g.cast.from))),
      y = p.y - 15 * size;
    x.fillStyle = 'rgba(10,4,18,.9)';
    x.fillRect(p.x - w / 2 - 2, y - 2, w + 4, h + 4);
    x.fillStyle = '#4b2a72';
    x.fillRect(p.x - w / 2, y, w, h);
    x.fillStyle = q > 0.7 ? '#ff9ae0' : '#c07bff';
    x.fillRect(p.x - w / 2, y, w * q, h);
    x.strokeStyle = '#f0dcff';
    x.lineWidth = 1.5;
    x.strokeRect(p.x - w / 2 - 1, y - 1, w + 2, h + 2);
  }
  if (g.fuse) {
    // A dark ball with a rim that burns away: at nothing, it bursts.
    const all = RAID.fuse.run + RAID.circle.time,
      q = Math.max(0, Math.min(1, (g.fuse.stop + RAID.circle.time - R.t) / all)),
      y = p.y - 10 * size;
    x.fillStyle = '#1a0d08';
    x.beginPath();
    x.arc(p.x, y, 9 * size, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#ff9a2e';
    x.lineWidth = 3.5 * size;
    x.beginPath();
    x.arc(p.x, y, 9 * size, -Math.PI / 2, -Math.PI / 2 + q * Math.PI * 2);
    x.stroke();
    x.fillStyle = '#fff2b0';
    star(x, p.x, y, 5 * size);
  }
  if (g.daze > 0) {
    x.fillStyle = '#ffe27a';
    for (let i = 0; i < 3; i++) {
      const a = clock() * 5 + (i * Math.PI * 2) / 3;
      star(x, p.x + Math.cos(a) * 13 * size, p.y - (4 - Math.sin(a) * 4) * size, 4 * size);
    }
  }
  if (g.fury > 0) {
    x.strokeStyle = '#ff5a3c';
    x.lineWidth = 2.5 * size;
    x.lineJoin = 'round';
    for (const up of [0, 5]) {
      const y = p.y - (8 + up + Math.sin(clock() * 6)) * size;
      x.beginPath();
      x.moveTo(p.x - 6 * size, y + 4 * size);
      x.lineTo(p.x, y);
      x.lineTo(p.x + 6 * size, y + 4 * size);
      x.stroke();
    }
  }
  if (kindOf(g).trick === 'fuse') sparks(x, g, keg, size);
}
function star(
  /** @type {Ctx} */ x,
  /** @type {number} */ px,
  /** @type {number} */ py,
  /** @type {number} */ r,
) {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      d = i % 2 ? r * 0.45 : r;
    x.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d);
  }
  x.fill();
}
// A few lazy sparks before the fuse is lit, a shower of them after.
function sparks(
  /** @type {Ctx} */ x,
  /** @type {any} */ g,
  /** @type {{x: number, y: number}} */ at,
  /** @type {number} */ size,
) {
  const lit = !!g.fuse,
    n = lit ? 9 : 2,
    now = clock() * (lit ? 3.2 : 1.1);
  for (let i = 0; i < n; i++) {
    const turn = now + i / n,
      age = turn % 1,
      k = Math.floor(turn) * 13 + i,
      a = -Math.PI / 2 + (scatter(k) - 0.5) * 2.6,
      d = age * (lit ? 20 : 9) * size;
    x.globalAlpha = 1 - age;
    x.fillStyle = i % 2 ? '#fff2b0' : '#ffa030';
    x.fillRect(
      at.x + Math.cos(a) * d - size,
      at.y + Math.sin(a) * d + age * age * 9 * size - size,
      2.4 * size,
      2.4 * size,
    );
  }
  x.globalAlpha = 1;
}
/** The keg on a powder goblin's back, on the flat map. @param {Ctx} x @param {any} g */
export function kegMark(x, g, r = 10) {
  if (kindOf(g).trick !== 'fuse') return;
  x.fillStyle = '#6b4424';
  x.strokeStyle = '#2a1608';
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(g.x, g.y - r * 0.2, r * 0.62, 0, Math.PI * 2);
  x.fill();
  x.stroke();
}
/** On the ground: how wide a running powder goblin will burst. @param {Ctx} x @param {any} g */
export function fuseRing(x, g) {
  if (!g.fuse || g.windup) return;
  x.strokeStyle = 'rgba(255,140,60,.8)';
  x.lineWidth = 2;
  x.setLineDash([7, 6]);
  x.beginPath();
  x.arc(g.x, g.y, RAID.fuse.r, 0, Math.PI * 2);
  x.stroke();
  x.setLineDash([]);
}
/** The light on a figure in 3D: violet while it casts, red under a chant, orange with its fuse lit. */
export function trickGlow(/** @type {any} */ g) {
  if (g.dead) return null;
  const beat = 0.75 + 0.25 * Math.sin(clock() * 9);
  if (g.cast) return [0.3 * beat, 0.1 * beat, 0.5 * beat];
  if (g.fuse) return [0.45 * beat, 0.14 * beat, 0];
  if (g.aim) return [0.34 * beat, 0.05 * beat, 0.02];
  return g.fury > 0 ? [0.2, 0.02, 0.01] : null;
}
