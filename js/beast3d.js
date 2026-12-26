// Dungeons in 3D, the four-legged beasts: wolves, hounds, hyenas and the hart. The art packs have no
// animals, so their bones and shape are made from numbers (js/beast3dshape.js). Here: one beast made
// of that shape, and how it moves. It must be known at a glance from high above, so the back is
// dark, the belly and muzzle pale, the chest deep, the waist narrow and the tail bushy. Each kind
// differs by the numbers in its look (`beast` in js/monsters.js, BeastLook in types/data.d.ts). All
// of a kind and colour share one shape, and each is drawn as one thing.
import { have } from './core.js';
import { R } from './raid.js';
import { hitFlash } from './hitfx.js';
import { clamp } from './drawkit.js';
import { T3 } from './town3d.js';
import { d3Paint } from './delve3dpaint.js';
import { BODY, BONES, HEAD, JAW, LEG, LEGS, NECK, SHIN, TAIL, beastGeo } from './beast3dshape.js';

/** @typedef {[number, number, number]} Spot3 */

// ---------- one beast ----------
/**
 * A beast of the kind that look tells of, in a coat of colour c (its kind's col, else wolf grey).
 * It shares its shape with all like it; the bones, and the material that flashes when it is hit,
 * are its own.
 * @param {BeastLook} look @param {string | undefined} c @param {boolean} boss
 */
export function d3Beast(look, c, boss) {
  have(T3);
  T3.cgeo = T3.cgeo || {};
  const coat = new THREE.Color(look.coat || c || '#8b8d96').multiplyScalar(boss ? 0.62 : 1),
    key = 'beast' + coat.getHexString() + JSON.stringify(look),
    geo = (T3.cgeo[key] ||= beastGeo(look, coat)),
    mat = new THREE.MeshLambertMaterial({ map: d3Paint() }),
    g = new THREE.SkinnedMesh(geo, mat),
    /** @type {Spot3[]} */
    joints = geo.userData.joints,
    bones = joints.map(() => new THREE.Bone());
  joints.forEach((p, i) => {
    const on = BONES[i].on,
      from = on === undefined ? [0, 0, 0] : joints[on];
    bones[i].position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]);
    (on === undefined ? g : bones[on]).add(bones[i]);
  });
  g.bind(new THREE.Skeleton(bones));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 1.15);
  g.castShadow = true;
  g.userData.mats = [mat];
  // (was: how it was last drawn; the rest moves on from one frame to the next)
  g.userData.beast = {
    was: [],
    trot: 0,
    run: 0,
    low: 0,
    fall: 0,
    side: 1,
    glow: null,
    horned: !!look.antlers,
  };
  // Embers glow in its coat for as long as it lives.
  if (look.ember) g.userData.beast.glow = new THREE.Color(look.ember).multiplyScalar(0.012);
  return g;
}

// ---------- how it moves ----------
const MOVE = {
  stride: 6.8, // how far a trot goes on, in radians, for each 3D unit walked, so that no paw slides
  swiftest: 20, // and at most in a second
  swing: 0.52, // how far the legs swing
  bite: 0.34, // seconds
  drop: 0.42, // to fall over
};
const toward = (/** @type {number} */ v, /** @type {number} */ to, /** @type {number} */ step) =>
  v + Math.max(-step, Math.min(step, to - v));

/**
 * Moves a beast's limbs to match monster o: a trot, a bite, a flinch, a fall on its side. moved: how
 * far it went, in 3D units; gdt, dt: seconds of the battle and of the clock. Its place and the way
 * it faces are already set (d3Pose in js/delve3dfig.js). When nothing about it has changed since it
 * was last worked out, nothing is worked out again. Gives whether it is down and lies still.
 */
export function d3BeastMove(o, f, moved, dt, gdt) {
  /** @type {import('three').SkinnedMesh} */
  const g = f.wolf,
    b = g.userData.beast,
    runs = moved > 0.00125 && !o.dead;
  // (a larger one takes longer strides)
  b.trot += runs ? Math.min((moved * MOVE.stride) / f.g.scale.x, gdt * MOVE.swiftest) : 0;
  b.run = toward(b.run, runs ? 1 : 0, gdt * 7);
  b.low = toward(b.low, o.aggro && !o.dead ? 1 : 0, gdt * 4);
  if (o.dead && !b.fall && o.kbAt != null)
    // It goes over the way the blow threw it.
    b.side = Math.cos((o.kbA || 0) + g.rotation.y) > 0 ? -1 : 1;
  b.fall = o.dead ? Math.min(1, b.fall + dt / MOVE.drop) : 0;
  // (over the flash of a hit, set in d3Pose)
  if (b.glow && !o.dead) f.mats[0].emissive.add(b.glow);
  const q = o.lgAt == null || o.dead ? 1 : (R.t - o.lgAt) / MOVE.bite,
    bite = q >= 0 && q < 1 ? q : 1,
    hurt = hitFlash(o),
    at = f.g.position,
    now = [at.x, at.z, g.rotation.y, b.run && b.trot, b.run, b.low, b.fall, bite, hurt],
    still = f.g.userData.still;
  if (b.was.length && now.every((v, i) => Math.abs(v - b.was[i]) < 1e-4)) {
    if (!still) {
      // It stands: worked out this once more, and then not until it moves.
      f.g.updateMatrixWorld(true);
      g.skeleton.update();
      g.skeleton.update = () => {};
      f.g.userData.still = true;
    }
    return b.fall === 1;
  }
  b.was = now;
  if (still) {
    delete (/** @type {any} */ (g.skeleton).update);
    f.g.userData.still = false;
  }
  pose(g, b, bite, hurt);
  return false;
}

/**
 * Sets every bone. bite: 0 as it strikes to 1 when that is over. hurt: how hard it was just hit.
 * @param {import('three').SkinnedMesh} g @param {any} b
 */
function pose(g, b, bite, hurt) {
  const { bones } = g.skeleton,
    up = 1 - b.fall, // (whatever it was doing ends as it falls)
    run = b.run * up,
    step = Math.sin(b.trot),
    // The jaws open and the head goes back, then both snap shut and forward.
    open = bite < 0.18 ? bite / 0.18 : clamp(1 - (bite - 0.18) / 0.17),
    snap = bite < 0.18 ? 0 : clamp((bite - 0.18) / 0.17) * (1 - bite) * 1.4,
    leap = Math.sin(bite * Math.PI),
    down =
      b.fall < 0.72
        ? (b.fall / 0.72) ** 2
        : 1 - 0.07 * Math.sin(((b.fall - 0.72) / 0.28) * Math.PI),
    turn = (/** @type {number} */ i, x, y = 0, z = 0) => bones[i].rotation.set(x, y, z),
    [, y0] = g.geometry.userData.joints[BODY];
  // Off its feet: over onto its side, the middle of it where it stood.
  const tip = (b.side * down * Math.PI) / 2,
    over = Math.sin(tip);
  g.rotation.z = tip;
  g.position.set(
    over * 0.22 * Math.cos(g.rotation.y),
    Math.abs(over) * g.geometry.userData.wide,
    -over * 0.22 * Math.sin(g.rotation.y),
  );
  // Two beats to a stride, a pair of legs each.
  bones[BODY].position.y =
    y0 + run * 0.035 * Math.abs(Math.cos(b.trot)) - 0.03 * b.low * up - 0.05 * hurt + 0.06 * leap;
  turn(BODY, run * 0.035 * Math.sin(b.trot * 2) - 0.16 * leap + 0.3 * snap, 0.05 * step * run, 0);
  turn(
    NECK,
    0.24 * b.low * up - 0.4 * open + 0.4 * snap - 0.25 * hurt - 0.05 * run * Math.sin(b.trot * 2),
    -0.16 * b.side * b.fall + 0.25 * hurt,
  );
  turn(
    HEAD,
    -0.12 * b.low * up - 0.15 * open + 0.1 * snap,
    -0.05 * b.side * b.fall,
    // (antlers lie on the ground, not in it)
    0.2 * hurt - (b.horned ? 0.7 : 0) * b.side * b.fall,
  );
  turn(JAW, 0.75 * open + 0.25 * b.fall + 0.08 * run);
  turn(
    TAIL,
    -0.45 * run + 0.3 * b.low * up - 0.3 * leap,
    0.12 * step * run + 0.2 * b.side * b.fall,
  );
  LEGS.forEach((l, i) => {
    // Diagonal pairs: the left fore leg goes with the right hind leg.
    const phase = b.trot + (l.side < 0 === l.hind ? Math.PI : 0),
      back = l.hind ? 1 : -1,
      // (as it lies, the legs above hang down to the ground, and those below lie on it)
      hang = l.side * b.side > 0 ? 0.3 : 0.06;
    turn(
      LEG + i,
      run * MOVE.swing * Math.sin(phase) +
        leap * (l.hind ? 0.35 : -0.55) +
        b.fall * back * (l.side > 0 ? 0.3 : 0.1),
      0,
      -b.side * hang * b.fall,
    );
    turn(
      SHIN + i,
      run * 0.75 * Math.max(0, -Math.cos(phase)) +
        leap * 0.3 +
        b.fall * (l.side > 0 ? 0.45 : 0.15) +
        0.15 * hurt,
    );
  });
}
