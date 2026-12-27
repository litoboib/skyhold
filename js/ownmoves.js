// How a monster with a model of its own moves (`pack` in its look, js/monsters.js): its feet keep
// step with the ground, its blow is the swing alone, and it falls at once. Only to be seen. The
// Granary Troll's moves are his own (js/trollview.js).
import { R } from './raid.js';
import { T3S } from './dom.js';
import { clamp } from './drawkit.js';
import { isTroll } from './troll.js';
import { trollMove } from './trollview.js';

/**
 * For each model: how far its feet go in a second of its walk and its run, its blow (`from` seconds
 * into the clip, `pace` times as fast, for `time` seconds) and its fall. bow: it carries one, and its
 * `shoot` clip is held at that moment while it aims and as it shoots.
 * @typedef {{ walk: number, run: number, blow: { from: number, pace: number, time: number },
 *   fall: { from: number, pace: number }, bow?: boolean }} Moves
 */
const STEPS = { walk: 0.8, run: 2.3 },
  FALL = { from: 1, pace: 1.6 };
/** @type {Record<string, Moves>} */
const MOVES = {
  goblin: { ...STEPS, blow: { from: 0.36, pace: 1.3, time: 0.5 }, fall: FALL },
  'goblin-archer': { ...STEPS, blow: { from: 0.45, pace: 0, time: 0.5 }, fall: FALL, bow: true },
};
const RUNS = 1.5; // from this many times its walk it runs
/** Which clip its model plays now. want: what any monster would; moved: how far it came, in level
 * units, in the last dt seconds. @param {any} f @param {any} g @param {string} want
 * @param {number} moved @param {number} dt */
export function ownMove(f, g, want, moved, dt) {
  if (isTroll(g)) return trollMove(f, g, want);
  const M = MOVES[f.t?.pack];
  if (!M) return want;
  if (g.dead) {
    const a = f.act.death;
    a.setEffectiveTimeScale(M.fall.pace);
    // (d3Play starts a clip from its beginning: it is moved on with the next picture.)
    if (f.cur === 'death' && !f.fell) {
      a.time = Math.max(a.time, M.fall.from);
      f.fell = true;
    }
    return want;
  }
  f.fell = false;
  const since = R.t - (g.lgAt ?? -9);
  // (An archer aiming along its red line looks down it, js/goblintricks.js.)
  if (M.bow && g.aim) f.yaw = Math.atan2(Math.cos(g.aim.a), Math.sin(g.aim.a));
  if (since < M.blow.time || (M.bow && g.aim)) {
    const k = M.bow ? 'shoot' : 'attack';
    f.atkT = 0;
    f.act[k].setEffectiveTimeScale(0);
    if (f.cur === k) f.act[k].time = M.blow.from + since * M.blow.pace;
    return k;
  }
  if (want !== 'walk') return want === 'attack' || want === 'shoot' ? 'idle' : want;
  if (dt > 0) {
    // (Put down somewhere else, it did not run there.)
    const v = Math.min((moved * T3S) / dt, M.run * 1.5);
    f.speed = f.speed ? f.speed + (v - f.speed) * clamp(dt / 0.12) : v;
  }
  const k = f.speed > M.walk * RUNS ? 'run' : 'walk';
  f.act[k].setEffectiveTimeScale(Math.max(0.6, Math.min(1.5, f.speed / M[k] || 1)));
  return k;
}
/** @type {import('three').BufferGeometry | null} */
let bowShape = null;
// A goblin's bow: a bent stick and its string, in the plane of a hand that holds it (along y the way
// the arm points, along z the thumb), one shape for all of them.
function bow() {
  if (bowShape) return bowShape;
  const wood = [0.3, 0.17, 0.08],
    string = [0.75, 0.7, 0.55],
    ends = [[-0.13, 0.4], [0, 0.22], [0.04, 0], [0, -0.22], [-0.13, -0.4]], // prettier-ignore
    at = /** @type {number[]} */ ([]),
    look = /** @type {number[]} */ ([]),
    col = /** @type {number[]} */ ([]),
    rod = (
      /** @type {number[]} */ p,
      /** @type {number[]} */ q,
      /** @type {number} */ r,
      /** @type {number[]} */ c,
    ) => {
      const from = new THREE.Vector3(0, p[0], p[1]),
        way = new THREE.Vector3(0, q[0], q[1]).sub(from),
        geo = new THREE.CylinderGeometry(r, r, way.length(), 5).toNonIndexed();
      geo.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          way.clone().normalize(),
        ),
      );
      geo.translate(0, from.y + way.y / 2, from.z + way.z / 2);
      const { position, normal } = geo.attributes;
      at.push(...position.array);
      look.push(...normal.array);
      for (let i = 0; i < position.count; i++) col.push(...c);
    };
  for (let i = 1; i < ends.length; i++) rod(ends[i - 1], ends[i], 0.022, wood);
  rod(ends[0], ends[4], 0.006, string);
  bowShape = new THREE.BufferGeometry();
  bowShape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  bowShape.setAttribute('normal', new THREE.Float32BufferAttribute(look, 3));
  bowShape.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return bowShape;
}
/** What a monster with its own model carries, put in its hand once. @param {any} f */
export function ownGear(f) {
  const hand = MOVES[f.t?.pack]?.bow && f.o.getObjectByName('mixamorigLeftHand');
  if (!hand) return;
  f.o.updateMatrixWorld(true);
  const m = new THREE.Mesh(bow(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.name = 'bow';
  m.castShadow = true;
  m.scale.setScalar(1 / hand.getWorldScale(new THREE.Vector3()).x);
  m.position.y = 0.07 * m.scale.x;
  hand.add(m);
  f.mats.push(m.material);
}
