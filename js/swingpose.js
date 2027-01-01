// How a tank's three swings look on the figure (js/tankswings.js says which it is): a cut from the
// right, a punch with the shield, and a heavy blow from over the head; without a shield the second is a
// cut back from the left. One combo: each starts where the one before it ended, for the figure stays in
// the end of a swing until the next comes, or they walk off, or a moment has gone by. Each is a stretch
// of a clip of the model's at a pace of its own, with the body turning into it. The blow lands as the
// swing starts (the rules), so the blade is quick to come. Only to be seen.
import { clamp } from './drawkit.js';

/**
 * A line through [seconds since the swing began, value], eased from point to point.
 * @typedef {[number, number][]} Line
 */
/** The clip's own time. By the clip's name: the usual body's, and those of the tank's own model.
 * @type {Record<string, Record<string, Line>>} */
const CLIP = {
  'q-attack': {
    right: [[0, 0.26], [0.05, 0.31], [0.17, 0.52], [1.2, 0.7]], // prettier-ignore
    shield: [[0, 0.74], [0.08, 0.8], [0.18, 0.91], [1.2, 0.93]], // prettier-ignore
    left: [[0, 0.74], [0.05, 0.81], [0.17, 0.96], [1.2, 1.12]], // prettier-ignore
    over: [[0, 0.2], [0.11, 0.31], [0.21, 0.5], [0.6, 0.56], [1.2, 0.72]], // prettier-ignore
  },
  Right_Hand_Sword_Slash: {
    right: [[0, 0.44], [0.05, 0.5], [0.17, 0.68], [1.2, 0.72]], // prettier-ignore
    left: [[0, 0.76], [0.05, 0.84], [0.17, 1.02], [1.2, 1.12]], // prettier-ignore
    over: [[0, 0.32], [0.11, 0.44], [0.21, 0.61], [0.5, 0.62], [1.2, 0.56]], // prettier-ignore
  },
  Shield_Push_Left: {
    shield: [[0, 0.98], [0.08, 1.08], [0.18, 1.23], [1.2, 1.28]], // prettier-ignore
  },
};
/** The body. turn: to their left (+) or right, in radians; lean: forward; rise: off the ground; arm and
 * push: the shield arm's (swingBody). Each turn starts where the last one is left.
 * @type {Record<string, { turn: Line, lean: Line, rise?: Line, arm?: Line, push?: Line }>} */
const BODY = {
  right: {
    turn: [[0, -0.45], [0.17, 0.5], [1.2, 0.4]], // prettier-ignore
    lean: [[0, 0], [0.17, 0.1], [0.5, 0.06]], // prettier-ignore
  },
  shield: {
    turn: [[0, 0.45], [0.18, -0.7], [0.4, -0.65], [1.2, -0.6]], // prettier-ignore
    lean: [[0, 0.06], [0.06, -0.08], [0.18, 0.2], [0.6, 0.12]], // prettier-ignore
    arm: [[0, 0], [0.06, 1], [1.2, 1]], // prettier-ignore
    push: [[0, 0], [0.07, 0], [0.17, 1], [0.6, 0.85], [1.2, 0.6]], // prettier-ignore
  },
  left: {
    turn: [[0, 0.45], [0.17, -0.5], [1.2, -0.4]], // prettier-ignore
    lean: [[0, 0.06], [0.17, 0.1], [0.5, 0.06]], // prettier-ignore
  },
  over: {
    turn: [[0, -0.7], [0.11, -0.45], [0.21, 0], [0.5, 0], [1.2, -0.25]], // prettier-ignore
    lean: [[0, 0.05], [0.1, -0.16], [0.21, 0.36], [0.4, 0.33], [0.9, 0.05]], // prettier-ignore
    rise: [[0, 0], [0.1, 0.12], [0.2, 0]], // prettier-ignore
  },
};
// (The usual body has no shield move: its sword arm reaches out by then, and is
// turned away behind it.)
const USUAL = { ...BODY.shield, turn: /** @type {Line} */ ([[0, 0.45], [0.18, -1.45], [1.2, -1.3]]) }; // prettier-ignore
const HOLD = 1.25, // seconds a figure stays in a swing: a little past the next blow, at their usual pace
  EASE = 11; // how fast (of what is left, a second) the body turns back from one
/** Where a line is `s` seconds in. @param {Line} line @param {number} s */
export function along(line, s) {
  let [t0, v0] = line[0];
  for (const [t1, v1] of line) {
    if (s <= t1) {
      const q = t1 > t0 ? clamp((s - t0) / (t1 - t0)) : 1;
      return v0 + (v1 - v0) * q * q * (3 - 2 * q);
    }
    [t0, v0] = [t1, v1];
  }
  return v0;
}
/** How long a swing of this kind shows (seconds), or 0 for a blow that is none of them.
 * @param {string | undefined} cut */
export const swingTime = cut => (cut && BODY[cut] ? HOLD : 0);
/** The clip a swing is a stretch of: the model's own shield move, where it has one. @param {any} f */
export const swingAct = f => (f.cut === 'shield' && f.act.shove ? 'shove' : 'attack');
/** The clip of figure f at this moment of its swing. (Again with every picture: a clip begins at its
 * start.) @param {any} f */
export function swingClip(f) {
  const a = f.act?.[f.cur],
    line = f.cut && f.atkT > 0 && a && CLIP[a.getClip?.().name]?.[f.cut];
  if (!line) return;
  a.setEffectiveTimeScale(0);
  a.time = along(line, f.swing - f.atkT);
}
/** How figure f's body goes with its swing, gdt seconds on, or null when none of it is left. arm: how
 * much of the shield arm's own move there is, 0 to 1; push: how far out it is.
 * @param {any} f @param {number} gdt @param {boolean} dead */
export function swingBody(f, gdt, dead) {
  const B =
    f.cut &&
    f.atkT > 0 &&
    !dead &&
    (f.cut === 'shield' && swingAct(f) === 'attack' ? USUAL : BODY[f.cut]);
  if (B) {
    const s = f.swing - f.atkT,
      at = (/** @type {Line | undefined} */ l) => (l ? along(l, s) : 0);
    // (However the last swing left them, they go on from there.)
    if (f.bodyOf !== f.lg) Object.assign(f, { bodyOf: f.lg, from: f.body });
    /** @type {Record<string, number>} */
    const now = {
        ...{ turn: at(B.turn), lean: at(B.lean), rise: at(B.rise) },
        ...{ arm: at(B.arm), push: at(B.push) },
      },
      k = f.from ? clamp(s / 0.08) : 1;
    if (k < 1)
      for (const n of ['turn', 'lean', 'rise', 'arm'])
        now[n] = f.from[n] + (now[n] - f.from[n]) * k;
    f.body = now;
    return f.body;
  }
  if (!f.body) return null;
  const k = dead ? 0 : Math.exp(-EASE * gdt),
    b = { ...f.body };
  for (const n of ['turn', 'lean', 'rise', 'arm']) b[n] *= k;
  f.body = Math.abs(b.turn) + Math.abs(b.lean) + b.arm > 0.02 ? b : null;
  return b;
}

// The shield arm: the clips have no punch in them, so its bones are turned here, after the clip has
// set them, and put back before it does so again.
const ARM = [
  ['upperarm_l', 'lowerarm_l', 'hand_l'],
  ['mixamorigLeftArm', 'mixamorigLeftForeArm', 'mixamorigLeftHand'],
];
/** @type {any} */
let tools = null;
// The bones of f's shield arm and the way its shield looks (in the shield's own space), or null.
function armOf(/** @type {any} */ f) {
  if (f.shieldArm !== undefined) return f.shieldArm;
  f.shieldArm = null;
  const bones = ARM.map(l => l.map(n => f.o.getObjectByName(n))).find(l => l.every(Boolean)),
    held = bones && f.held?.find((/** @type {any} */ h) => h.parent === bones[2]);
  if (!held) return null;
  // (A shield is flat: it looks the way it is thinnest, away from the arm.)
  f.g.updateMatrixWorld(true);
  const box = new THREE.Box3(),
    back = new THREE.Matrix4().copy(held.matrixWorld).invert(),
    to = new THREE.Matrix4();
  held.traverse((/** @type {any} */ m) => {
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    box.union(
      m.geometry.boundingBox.clone().applyMatrix4(to.multiplyMatrices(back, m.matrixWorld)),
    );
  });
  const size = box.getSize(new THREE.Vector3()).toArray(),
    thin = size.indexOf(Math.min(...size)),
    face = new THREE.Vector3().setComponent(thin, 1),
    wrist = held.worldToLocal(bones[2].getWorldPosition(new THREE.Vector3()));
  if (box.getCenter(new THREE.Vector3()).sub(wrist).dot(face) < 0) face.negate();
  return (f.shieldArm = { bones, held, face });
}
// Turns bone so that what points along `from` (in the world) points along `to`, or part of the way.
function aim(/** @type {any} */ bone, /** @type {any} */ from, /** @type {any} */ to, part = 1) {
  const { turn, up, none } = tools;
  turn.setFromUnitVectors(from.normalize(), to.normalize());
  if (part < 1) turn.slerp(none, 1 - part);
  bone.parent.getWorldQuaternion(up);
  // (A turn in the world, as the bone's parent sees it.)
  bone.quaternion.premultiply(up.clone().invert().multiply(turn).multiply(up));
  bone.updateWorldMatrix(false, true);
}
/** Puts the bones back as the clip left them: before it moves them again. @param {any} f */
export function swingArmBack(f) {
  f.armWas?.forEach((/** @type {any} */ q, /** @type {number} */ i) =>
    f.shieldArm.bones[i].quaternion.copy(q),
  );
  f.armWas = null;
}
/** Figure f's shield arm in its swing: drawn in to the chest, then out at what they face, the flat of
 * the shield first. b: swingBody's. @param {any} f @param {any} b */
export function swingArm(f, b) {
  const A = b?.arm > 0.01 && armOf(f);
  if (!A) return;
  const V = () => new THREE.Vector3();
  tools ||= {
    turn: new THREE.Quaternion(),
    up: new THREE.Quaternion(),
    none: new THREE.Quaternion(),
  };
  const [upper, fore, hand] = A.bones,
    // Their own ahead, left and up, in the world.
    way = (/** @type {number} */ ahead, /** @type {number} */ left, /** @type {number} */ high) => {
      const c = Math.cos(f.yaw),
        s = Math.sin(f.yaw);
      return new THREE.Vector3(s * ahead + c * left, high, c * ahead - s * left);
    },
    mix = (/** @type {number} */ a, /** @type {number} */ z) => a + (z - a) * b.push,
    line = (/** @type {any} */ p, /** @type {any} */ q) =>
      q.getWorldPosition(V()).sub(p.getWorldPosition(V()));
  f.armWas = A.bones.map((/** @type {any} */ x) => x.quaternion.clone());
  f.g.updateMatrixWorld(true);
  aim(upper, line(upper, fore), way(mix(-0.5, 1), mix(0.5, 0.1), mix(-0.8, -0.12)), b.arm);
  aim(fore, line(fore, hand), way(mix(0.5, 0.75), mix(-0.8, -0.6), mix(0.25, 0.12)), b.arm);
  aim(
    hand,
    A.face.clone().transformDirection(A.held.matrixWorld),
    way(1, mix(-0.2, 0), mix(0.1, 0)),
    b.arm,
  );
}
