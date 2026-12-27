// What the tricks of three goblins look like (js/goblintricks.js has the rules), shared by the flat
// map (js/raiddraw.js) and the 3D battle (js/delve3dframe.js, js/delve3dfig.js): the knight's shield
// and the side it covers, the kobold's snare and the archers' red line. Only to be seen. The marks on
// the ground use only lines and arcs (see js/hitfx.js).
import { R } from './raid.js';
import { kindOf } from './combat.js';
import { delveShown } from './delve.js';
import { fxOn } from './fx.js';
import { clamp } from './drawkit.js';
import { TRICK, onLine } from './goblintricks.js';

/** @typedef {CanvasRenderingContext2D} Ctx */

/** On the ground, under everyone. @param {Ctx} x */
export function drawTricks(x) {
  for (const s of R.snares || []) snareMark(x, s);
  for (const g of R.gobs) {
    if (g.dead || !delveShown(g)) continue;
    if (g.lay) layMark(x, g);
    if (g.aim) lineMark(x, g.aim);
    if (g.guard != null && g.aggro) guardMark(x, g);
  }
}
// The covered side: a steel arc before the knight, gone while it is dazed; it lights as it is struck.
function guardMark(/** @type {Ctx} */ x, /** @type {any} */ g) {
  if (g.daze > 0) return;
  const half = TRICK.shield.arc / 2,
    rang = R.t - (g.rangAt ?? -9) < 0.25;
  x.lineCap = 'butt';
  for (const [col, wide] of /** @type {[string, number][]} */ ([
    ['rgba(6,12,20,.75)', 8],
    [rang ? '#ffffff' : '#9cc4e4', rang ? 6 : 4],
  ])) {
    x.strokeStyle = col;
    x.lineWidth = wide;
    x.beginPath();
    x.arc(g.x, g.y, 21, g.guard - half, g.guard + half);
    x.stroke();
  }
}
// While a kobold lays one: the ring closes round its feet.
function layMark(/** @type {Ctx} */ x, /** @type {any} */ g) {
  const q = clamp((R.t - g.lay.from) / TRICK.snare.lay);
  x.strokeStyle = '#ffb45a';
  x.lineWidth = 2.5;
  x.beginPath();
  x.arc(g.x, g.y, TRICK.snare.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q);
  x.stroke();
}
// A round iron jaw: a dark ring edged in orange, with teeth pointing in.
function snareMark(/** @type {Ctx} */ x, /** @type {any} */ s) {
  const left = s.end - R.t,
    set = R.t >= s.arm,
    n = 12;
  // (In its last seconds it blinks: nearly gone.)
  if (fxOn() && left < 1.5 && Math.floor(left * 6) % 2) return;
  x.fillStyle = 'rgba(48,24,6,.55)';
  x.strokeStyle = 'rgba(14,6,2,.85)';
  x.lineWidth = 7;
  x.beginPath();
  x.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.strokeStyle = set ? '#ffb45a' : '#8d7456';
  x.lineWidth = 3;
  x.beginPath();
  x.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  x.stroke();
  x.fillStyle = set ? '#ffe2b0' : '#b39c7c';
  x.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      at = (/** @type {number} */ r, /** @type {number} */ turn) =>
        /** @type {[number, number]} */ ([
          s.x + Math.cos(a + turn) * r,
          s.y + Math.sin(a + turn) * r,
        ]);
    x.moveTo(...at(s.r - 1, -0.13));
    x.lineTo(...at(s.r - 1, 0.13));
    x.lineTo(...at(s.r * 0.55, 0));
  }
  x.fill();
}
// The strip the shot will come down, filling from the archer's end.
function lineMark(/** @type {Ctx} */ x, /** @type {any} */ l) {
  const w = l.wide,
    c = Math.cos(l.a),
    s = Math.sin(l.a),
    moves = fxOn(),
    q = clamp((R.t - l.from) / (l.end - l.from)),
    last = moves && l.end - R.t < 0.25,
    strip = (/** @type {number} */ far, /** @type {number} */ half) => {
      x.beginPath();
      x.moveTo(l.x - s * half, l.y + c * half);
      x.lineTo(l.x + c * far - s * half, l.y + s * far + c * half);
      x.lineTo(l.x + c * far + s * half, l.y + s * far - c * half);
      x.lineTo(l.x + s * half, l.y - c * half);
      x.closePath();
    };
  x.fillStyle = 'rgba(58,6,6,.5)';
  strip(l.far, w);
  x.fill();
  x.fillStyle = 'rgba(200,40,18,.55)';
  strip(l.far * (moves ? q : 1), w);
  x.fill();
  x.strokeStyle = last ? '#ffc27a' : '#f0502e';
  x.lineWidth = last ? 3.5 : 2.5;
  strip(l.far, w);
  x.stroke();
  // Whoever stands on it.
  x.strokeStyle = '#ffdf9e';
  x.lineWidth = 2;
  for (const u of R.units)
    if (!u.dead && onLine(l, u)) {
      x.beginPath();
      x.arc(u.x, u.y, 15, 0, Math.PI * 2);
      x.stroke();
    }
}
/** The knight's shield on the flat map, before it. @param {Ctx} x @param {any} g */
export function shieldMark(x, g, r = 10) {
  if (kindOf(g).trick !== 'shield') return;
  const a = g.guard ?? g.face ?? Math.PI / 2,
    low = g.daze > 0 ? 1.4 : 0;
  x.fillStyle = '#7d8c9c';
  x.strokeStyle = '#26303a';
  x.lineWidth = 2;
  x.beginPath();
  x.arc(g.x + Math.cos(a + low) * r, g.y + Math.sin(a + low) * r, r * 0.6, 0, Math.PI * 2);
  x.fill();
  x.stroke();
}
/** The knight's shield in 3D, held before it: a big round one of boards with an iron rim and boss.
 * (size: undoes the figure's own scale.) @param {number} size */
export function shield3d(size) {
  const o = new THREE.Group(),
    disc = (
      /** @type {number} */ r,
      /** @type {number} */ deep,
      /** @type {number} */ color,
      /** @type {number} */ z,
    ) => {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, deep, 14),
        new THREE.MeshLambertMaterial({ color }),
      );
      m.rotation.x = Math.PI / 2;
      m.position.z = z;
      m.castShadow = true;
      o.add(m);
    };
  disc(0.47, 0.06, 0x616c77, 0);
  disc(0.39, 0.05, 0x5c4026, 0.02);
  disc(0.13, 0.1, 0x8f9aa5, 0.05);
  o.position.set(0, 0.62 * size, 0.44 * size);
  o.scale.setScalar(size);
  return o;
}
/** Each frame, for a figure f with a shield, of monster g: it faces the side it covers, and hangs
 * down while its bearer is dazed. @param {any} f @param {any} g */
export function carryShield(f, g) {
  if (!f.shield) return;
  // (It is not in a hand: it goes when its bearer falls.)
  f.shield.visible = !g.dead;
  if (g.guard != null && !g.dead) f.yaw = Math.PI / 2 - g.guard;
  f.shield.rotation.x = g.daze > 0 ? 1.2 : 0;
}
/** After its bones have moved: one with a model of its own holds the shield in its left hand (the
 * owner, 27 December 2026), its face still to the side it covers. @param {any} f */
export function shieldInHand(f) {
  if (!f.shield?.visible || !f.own) return;
  const hand = (f.shieldHand ||= f.o.getObjectByName('mixamorigLeftHand'));
  if (!hand) return;
  hand.updateWorldMatrix(true, false);
  const at = f.shield.position.setFromMatrixPosition(hand.matrixWorld);
  f.o.worldToLocal(at);
  at.z += 0.1 * f.shield.scale.x; // (the hand is behind the boards)
  f.shield.rotation.y = 0.3; // a little to his left, where the arm is
}
