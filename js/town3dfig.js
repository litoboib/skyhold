import { GROWN } from './stonebridge.js';
import { regalia, outfitKey } from './regalia.js';
import { drawnAs } from './gearmodels.js';
import { modelHere, wearModels } from './wornmodels.js';
import { lookBody, fitLook, lookKey } from './atelier.js';
// Champions as animated figures, for every 3D view (js/town3d.js has what they share); those with
// a model of their own are in js/town3drig.js.
// ---------- champions ----------
// A champion's body: a man or a woman by name, in a shirt of their role's colour (or the hero's
// own colour); tanks stand taller and saboteurs slighter.
import { have } from './core.js';
import { RCOL } from './raid.js';
import { tfxOn } from './townfx.js';
import { T3 } from './town3d.js';
import { t3CustomOf, t3Own } from './town3drig.js';

const t3Hash = c => {
  let h = 0;
  for (const ch of c.name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h >>> 0;
};
export const t3Body = c =>
  lookBody(c) || (c.role === 'healer' || t3Hash(c) & 1 ? 'q-female-peasant' : 'q-male-peasant');
// Hair colours (the pack's hair is grey, to be coloured): a champion's comes from their name.
const T3HAIR = ['#3b2a1e', '#5e3d22', '#1f1a17', '#a87d43', '#7a3318', '#8a8478'];
export const t3Hair = c =>
  c.role === 'healer' && !lookBody(c) ? '#ffdf8c' : T3HAIR[(t3Hash(c) >>> 1) % T3HAIR.length];
// How big a champion stands, by role: tanks a head taller, saboteurs slight.
export const t3Size = c => (c.role === 'tank' ? 1.12 : c.role === 'sabotager' ? 0.9 : 1);
// Quaternius' figures ('q-' bodies, scripts/chars3d.mjs) are about 1.8 m tall: this makes one
// stand 1.3 units tall (a little taller than the old figures, which had big heads).
export const T3Q = 1.3 / 1.8;
/** (GROWN: js/stonebridge.js.) Stands figure f (t3Man) as tall as people are in Stonebridge. Before shadeBody. */
export function townTall(/** @type {{ g: any }} */ f) {
  f.g.scale.setScalar(GROWN);
  return f;
}
/**
 * A figure from Quaternius' set: a copy of body with its own materials, lit like the rest of the
 * game. The shirt (the part named MI_Shirt, scripts/chars3d.mjs) takes colour cloth and the hair colour hair; mul tints the whole
 * figure (monsters' colours).
 * @param {string} body @param {string | null} cloth @param {number[] | null} [mul]
 * @param {string} [hair]
 */
export function t3QFig(body, cloth, mul, hair) {
  have(T3);
  have(T3.chars);
  have(T3.skins);
  const o = THREE.cloneSkinned(T3.chars[body]),
    skins = T3.skins,
    mats = [];
  o.traverse(x => {
    if (!(x instanceof THREE.Mesh)) return;
    const src = x.material,
      shirt = cloth && x.name === 'MI_Shirt',
      locks = hair && /Hair/.test(src.name),
      key = 'q' + body + src.name + (shirt ? cloth : '') + (locks ? hair : '') + (mul || '');
    if (!skins[key]) {
      const map = src.map;
      if (map) {
        map.magFilter = THREE.LinearFilter;
        map.colorSpace = THREE.SRGBColorSpace;
      }
      const col = src.color ? src.color.clone() : new THREE.Color(0xffffff);
      if (shirt) col.set(cloth).multiplyScalar(1.9);
      if (locks) col.set(hair).multiplyScalar(1.5);
      if (mul) col.multiply(new THREE.Color(mul[0], mul[1], mul[2]));
      skins[key] = new THREE.MeshLambertMaterial({ map, color: col });
    }
    x.material = skins[key];
    mats.push(x.material);
    x.castShadow = true;
    x.frustumCulled = false;
  });
  return { o, mats };
}
// ---------- what they hold ----------
// Item type (BASES) → the piece a champion holds for it, and its size. Procedural weapons and
// armour are fitted in regalia.js.
const T3HELD = {
  sword: ['p:Sword_Bronze', 1.03],
  dagger: ['p:Sword_Bronze', 0.64],
  greatsword: ['p:Sword_Bronze', 1.15],
  axe: ['p:Axe_Bronze', 0.8],
  greataxe: ['p:Axe_Bronze', 1.15],
  halberd: ['p:Axe_Bronze', 1.3],
};
// Puts champion c's weapon in the figure's right hand and a shield on the left, from the props
// pack (each piece stands grip at the origin, pointing up; the hand bones run along their y,
// thumb along z). The pieces share their geometry and materials with the kit. A champion's own
// rigged model passes its hand bones and k, the size of one of the usual figure's hand units in
// its own (Meshy and Mixamo skeletons hold their hands the same way, at another scale).
/** @param {{ r: string, l: string, k: number, grip?: number[], shield?: number, mats?: any[],
 *   stand?: { r: import('three').Quaternion, l: import('three').Quaternion } }} [hands] */
export function t3Arm(o, c, hands = { r: 'hand_r', l: 'hand_l', k: 1 }) {
  have(T3);
  if (c.role === 'healer' && !lookBody(c) && hands.r === 'hand_r') {
    const shirt = o.getObjectByName('MI_Shirt');
    if (shirt) {
      shirt.name = 'Skyhold_Elf';
      shirt.geometry = shirt.geometry.clone();
      const p = shirt.geometry.attributes.position;
      const colors = new Float32Array(p.count * 3).fill(1);
      shirt.geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      shirt.material = shirt.material.clone();
      shirt.material.vertexColors = true;
      shirt.material.color.set(0xfff6db).multiplyScalar(3);
    }
  }
  fitLook(o, c);
  const kit = T3.kit,
    eq = (c && c.eq) || {},
    put = (bone, n, s, rot, at) => {
      const b = o.getObjectByName(bone),
        parts = kit[n];
      if (!b || !parts) return;
      const g = new THREE.Group();
      parts.forEach(p => {
        const m = new THREE.Mesh(p.geo, p.mat);
        m.userData.sharedKit = true;
        m.castShadow = true;
        g.add(m);
      });
      g.rotation.set(rot[0], rot[1], rot[2]);
      g.position.set(at[0] * hands.k, at[1] * hands.k, at[2] * hands.k);
      g.scale.setScalar(s * hands.k);
      g.userData.held = 1;
      b.add(g);
    };
  regalia(o, c, hands);
  wearModels(o, c, hands);
  // (The usual piece for item it: none where its own model has just been put on.)
  const piece = it => !modelHere(it) && T3HELD[drawnAs(it)],
    main = piece(eq.main);
  if (main) put(hands.r, main[0], main[1], hands.grip || [1.22, 0, 0], [-0.03, 0.09, 0]);
  const off = eq.off;
  const second = piece(off);
  if (second)
    put(hands.l, second[0], second[1], hands.grip || [Math.PI / 2, 0, 0], [-0.03, 0.09, 0]);
  if (off && (off.k === 'shield' || off.b === 'buckler') && !modelHere(off))
    put(
      hands.l,
      'p:Shield_Wooden',
      (off.b === 'buckler' ? 0.75 : 1) * (hands.shield || 1),
      [0, 0, Math.PI / 2],
      [0.05, 0.05, 0],
    );
}
export function t3Man(m, scene) {
  have(T3);
  scene = scene || T3.scene;
  const c = m.c,
    own = t3Own(c);
  let o, mixer, act;
  if (own) ({ o, mixer, act } = own);
  else {
    have(T3.clips);
    o = t3QFig(t3Body(c), c.hero && c.col ? c.col : RCOL[c.role], null, t3Hair(c)).o;
    t3Arm(o, c);
    o.scale.setScalar(T3Q * t3Size(c));
    mixer = new THREE.AnimationMixer(o);
    act = {
      walk: mixer.clipAction(T3.clips['q-walk']),
      run: mixer.clipAction(T3.clips['q-run']),
      idle: mixer.clipAction(T3.clips['q-idle']),
    };
  }
  act.idle.play();
  mixer.setTime(Math.random() * 3);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.33, 24),
    new THREE.MeshBasicMaterial({
      color: RCOL[c.role],
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  const g = new THREE.Group();
  g.add(o, ring);
  scene.add(g);
  return {
    outfit: outfitKey(c),
    look: lookKey(c),
    g,
    o,
    mixer,
    act,
    cur: 'idle',
    ring,
    c,
    own: t3CustomOf(c),
    yaw: 0,
    px: m.x,
    py: m.y,
  };
}
/** Whether champion c no longer looks as figure f was made (new gear, a new look, a new model). */
export const t3Stale = (f, c) =>
  f.c !== c || f.outfit !== outfitKey(c) || f.look !== lookKey(c) || f.own !== t3CustomOf(c);
/** Eases a figure into another gait: 'idle', 'walk' or 'run'. */
export function t3Pace(f, want) {
  if (want === f.cur) return;
  f.act[want].reset().fadeIn(0.15).play();
  f.act[f.cur].fadeOut(0.15);
  f.cur = want;
}

// Layer a pose over the idle clip in character space, independent of facing.
// Restore the sampled skeleton before the next mixer update, even when paused.
export function townMotion(f, m, t, dt, inside = false) {
  if (f.undoPose) {
    f.undoPose();
    f.undoPose = null;
  }
  const animate = tfxOn();
  f.mixer.update(animate ? dt : 0);
  if (!animate || m.mv) {
    f.poseTime = 0;
    return;
  }
  const pose =
    m.pose ||
    (!m.mine && inside && m.atFurniture
      ? {
          rest: /cot|bed|couch/i.test(m.atFurniture)
            ? 'Sleep'
            : /table/i.test(m.atFurniture)
              ? 'Eat'
              : 'Sit',
          job: 'Work',
          cook: 'Work',
        }[m.r]
      : null);
  if (!pose && !m.say) {
    f.poseTime = 0;
    return;
  }
  if (pose !== f.prevPose) {
    f.prevPose = pose;
    f.poseTime = 0;
  }
  const amount = Math.min(1, (f.poseTime = (f.poseTime || 0) + dt * 3.6));
  const wave = Math.sin(t * 3.6 + m.x),
    o = f.o;
  const original = o.quaternion.clone(),
    y = o.position.y;
  const saved = [];
  f.undoPose = () => {
    o.quaternion.copy(original);
    o.position.y = y;
    for (const [bone, q] of saved) bone.quaternion.copy(q);
  };
  const bones = (f.bones ||= {});
  function bend(name, angle) {
    const b = (bones[name] ||= o.getObjectByName(name));
    if (!b) return;
    saved.push([b, b.quaternion.clone()]);
    const axis = new THREE.Vector3(1, 0, 0)
      .applyQuaternion(o.getWorldQuaternion(original.clone()))
      .applyQuaternion(b.getWorldQuaternion(original.clone()).invert());
    b.rotateOnAxis(axis, angle * amount);
  }
  if (pose === 'Sleep') {
    o.rotateX(-1.54 * amount);
    o.position.y += amount * (0.21 + 0.012 * Math.sin(t * 2));
  } else if (pose === 'Sit' || pose === 'Eat') {
    o.position.y -= 0.21 * amount;
    for (const side of ['l', 'r']) {
      bend('thigh_' + side, -1.22);
      bend('calf_' + side, 1.22);
    }
    bend('spine_02', 0.14);
    if (pose === 'Eat') {
      bend('upperarm_r', -0.55);
      bend('lowerarm_r', -1.25 - 0.62 * wave);
      bend('Head', 0.12 + 0.1 * wave);
    }
  } else if (pose === 'Work') {
    bend('spine_01', 0.28 + 0.16 * wave);
    bend('upperarm_r', -0.92 + 0.6 * wave);
    bend('lowerarm_r', -0.45 + 0.26 * wave);
  } else bend('Head', 0.11 * wave);
}
