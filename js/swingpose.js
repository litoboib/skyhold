// How a tank's three swings look on the figure (js/tankswings.js says which it is): a cut from the
// right, one back from the left, and a heavy one from over the head. The models have a single sword
// clip, which goes out and comes back: each swing is a stretch of it at a pace of its own, with the
// body turning into it. The blow lands as the swing starts (the rules), so the blade is quick to come.
// Only to be seen.
import { clamp } from './drawkit.js';

/**
 * A line through [seconds since the swing began, value], eased from point to point.
 * @typedef {[number, number][]} Line
 */
/** The clip's own time. By the clip's name: the usual body's, and the tank's own model's.
 * @type {Record<string, Record<string, Line>>} */
const CLIP = {
  'q-attack': {
    right: [[0, 0.26], [0.05, 0.31], [0.17, 0.52], [0.42, 0.68]], // prettier-ignore
    left: [[0, 0.74], [0.05, 0.81], [0.17, 0.96], [0.42, 1.12]], // prettier-ignore
    over: [[0, 0.2], [0.11, 0.31], [0.21, 0.5], [0.56, 0.7]], // prettier-ignore
  },
  Right_Hand_Sword_Slash: {
    right: [[0, 0.44], [0.05, 0.5], [0.17, 0.68], [0.42, 0.74]], // prettier-ignore
    left: [[0, 0.76], [0.05, 0.84], [0.17, 1.02], [0.42, 1.12]], // prettier-ignore
    over: [[0, 0.32], [0.11, 0.44], [0.21, 0.61], [0.36, 0.62], [0.56, 0.66]], // prettier-ignore
  },
};
/** The body. turn: to their left (+) or right, in radians; lean: forward; rise: off the ground.
 * @type {Record<string, { time: number, turn: Line, lean: Line, rise?: Line }>} */
const BODY = {
  right: {
    time: 0.42,
    turn: [[0, -0.45], [0.17, 0.5], [0.26, 0.5], [0.42, 0]], // prettier-ignore
    lean: [[0, 0], [0.17, 0.1], [0.42, 0]], // prettier-ignore
  },
  left: {
    time: 0.42,
    turn: [[0, 0.5], [0.17, -0.5], [0.26, -0.5], [0.42, 0]], // prettier-ignore
    lean: [[0, 0], [0.17, 0.1], [0.42, 0]], // prettier-ignore
  },
  over: {
    time: 0.56,
    turn: [[0, -0.1], [0.11, -0.35], [0.21, 0], [0.56, 0]], // prettier-ignore
    lean: [[0, 0], [0.1, -0.16], [0.21, 0.36], [0.34, 0.34], [0.56, 0]], // prettier-ignore
    rise: [[0, 0], [0.1, 0.12], [0.2, 0], [0.56, 0]], // prettier-ignore
  },
};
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
/** How long a swing of this kind shows (seconds), or 0 for a blow that is none of the three.
 * @param {string | undefined} cut */
export const swingTime = cut => (cut && BODY[cut]?.time) || 0;
/** The clip of figure f at this moment of its swing. (Again with every picture: a clip begins at its
 * start.) @param {any} f */
export function swingClip(f) {
  const a = f.act?.attack,
    line = f.cut && f.atkT > 0 && f.cur === 'attack' && CLIP[a.getClip?.().name]?.[f.cut];
  if (!line) return;
  a.setEffectiveTimeScale(0);
  a.time = along(line, f.swing - f.atkT);
}
/** How figure f's body goes with its swing, or null when it makes none of the three. @param {any} f */
export function swingBody(f) {
  const B = f.cut && f.atkT > 0 && BODY[f.cut];
  if (!B) return null;
  const s = f.swing - f.atkT;
  return { turn: along(B.turn, s), lean: along(B.lean, s), rise: B.rise ? along(B.rise, s) : 0 };
}
