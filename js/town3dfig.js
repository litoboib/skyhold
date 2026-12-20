import { regalia, outfitKey } from './regalia.js';
import { applyBuild, rigCompatible, lookBody, fitLook, lookKey } from './atelier.js';
// The town in 3D, part 3 of 4 (js/town3d.js starts it): champions as animated figures, and
// champions with a model of their own (T3CUSTOM).
// ---------- champions ----------
// A champion's body: a man or a woman by name, in a shirt of their role's colour (or the hero's
// own colour); tanks stand taller and saboteurs slighter.
import { have } from './core.js';
import { T3S } from './dom.js';
import { RCOL } from './raid.js';
import { TW } from './townwalk.js';
import { tfxOn } from './townfx.js';
import { T3, t3Free } from './town3d.js';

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
  c.role === 'healer' && !lookBody(c) ? '#ffdf8c' : T3HAIR[(t3Hash(c) >> 1) % T3HAIR.length];
// How big a champion stands, by role: tanks a head taller, saboteurs slight.
export const t3Size = c => (c.role === 'tank' ? 1.12 : c.role === 'sabotager' ? 0.9 : 1);
// Quaternius' figures ('q-' bodies, scripts/chars3d.mjs) are about 1.8 m tall: this makes one
// stand 1.3 units tall (a little taller than the old figures, which had big heads).
export const T3Q = 1.3 / 1.8;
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
/** @param {{ r: string, l: string, k: number, grip?: number[], shield?: number }} [hands] */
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
  const main = eq.main && T3HELD[eq.main.b || eq.main.k];
  if (main) put(hands.r, main[0], main[1], hands.grip || [1.22, 0, 0], [-0.03, 0.09, 0]);
  const off = eq.off;
  const second = off && T3HELD[off.b || off.k];
  if (second)
    put(hands.l, second[0], second[1], hands.grip || [Math.PI / 2, 0, 0], [-0.03, 0.09, 0]);
  if (off && (off.k === 'shield' || off.b === 'buckler'))
    put(
      hands.l,
      'p:Shield_Wooden',
      (off.b === 'buckler' ? 0.75 : 1) * (hands.shield || 1),
      [0, 0, Math.PI / 2],
      [0.05, 0.05, 0],
    );
}
// ---------- champions with a model of their own ----------
// Champion name → model in art/custom (packed into A3D.custom). Two kinds:
// - a rigged GLB (skeleton, texture, animations): played with its own animations, matched by
//   name to idle, walk, run, attack, shoot (or cast) and death;
// - a bare shape (made by scripts/custom3d.mjs from a big unrigged sculpt): moved as a puppet,
//   with a breath when standing, a bob and lean when walking, a swing to strike and a fall.
// Example: const T3CUSTOM = { Wrenik: 'mage1' };
const T3CUSTOM = {};
// A role's model, for every champion of that role without one of their own (a champion's own,
// above, comes first). Models kept as separate files reach only the installable app and the
// game run from source; elsewhere these champions keep the usual body.
const T3ROLE = /** @type {Record<string, string>} */ ({
  tank: 'tank-meshy',
  healer: 'healer-meshy',
});
// A damage class's model (CLASSES in js/champions.js), before their role's. A list gives
// alternatives: each champion keeps the one their name picks.
const T3CLASS = /** @type {Record<string, string[]>} */ ({
  Mage: ['battlemage', 'battlemage-petite'],
});
const t3ClassModel = c => {
  const l = T3CLASS[c.cls || ''];
  return l ? l[(t3Hash(c) >>> 3) % l.length] : undefined;
};
// A model packed into the game (A3D.custom), or one downloaded as its own file (js/packs.js)
// once it has arrived (until then the champion keeps the usual body).
const packed = k => typeof A3D !== 'undefined' && !!A3D.custom && !!A3D.custom[k];
export const t3CustomOf = c => (rigCompatible(c) ? availableRig(c) : null);
export function availableRig(c) {
  const k = c && (T3CUSTOM[c.name] || t3ClassModel(c) || T3ROLE[c.role]);
  return k && (packed(k) || !!(T3 && T3.rigs && T3.rigs[k])) ? k : null;
}
// The model's shape, decoded once: about 1.15 units tall, feet at 0, facing +z.
function t3CustomGeo(k) {
  have(T3);
  T3.cgeo = T3.cgeo || {};
  if (T3.cgeo[k]) return T3.cgeo[k];
  const m = A3D.custom[k],
    raw = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0)).buffer,
    q = new Int16Array(raw(m.p)),
    idx = new Uint16Array(raw(m.i)),
    pos = new Float32Array(q.length),
    h = m.max[1] - m.min[1],
    sc = 1.15 / h;
  for (let i = 0; i < q.length; i++) {
    const a = i % 3,
      v = m.min[a] + ((q[i] + 32768) / 65535) * (m.max[a] - m.min[a]);
    pos[i] = (a === 1 ? v - m.min[1] : v - (m.min[a] + m.max[a]) / 2) * sc;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  // Shade by height: darker hem, the robe in full colour, a deeper hood and hat.
  const col = new Float32Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) {
    const y = pos[i * 3 + 1] / 1.15,
      k2 = y < 0.12 ? 0.6 + y * 2.5 : y > 0.78 ? 0.72 : 1;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k2;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (T3.cgeo[k] = g);
}
// A figure for champion c from its own model, with stand-ins for the animation mixer and
// actions that the town, room and dungeon code drive.
function t3Puppet(c, k) {
  const col = new THREE.Color(c.hero && c.col ? c.col : RCOL[c.role]).lerp(
      new THREE.Color(0xffffff),
      0.18,
    ),
    mat = new THREE.MeshLambertMaterial({ color: col, vertexColors: true }),
    mesh = new THREE.Mesh(t3CustomGeo(k), mat),
    pose = new THREE.Group(),
    o = new THREE.Group();
  mesh.castShadow = true;
  pose.add(mesh);
  o.add(pose);
  const p = { cur: 'idle', s: 0, t: Math.random() * 9 },
    mixer = {
      setTime() {},
      update(dt) {
        p.t += dt;
        p.s += dt;
        const t = p.t,
          s = p.s;
        pose.position.set(0, 0, 0);
        pose.rotation.set(0, 0, 0);
        pose.scale.set(1, 1, 1);
        if (p.cur === 'walk' || p.cur === 'run') {
          const f = p.cur === 'run' ? 14 : 9;
          pose.position.y = Math.abs(Math.sin(t * f)) * (p.cur === 'run' ? 0.05 : 0.03);
          pose.rotation.x = p.cur === 'run' ? 0.14 : 0.06;
          pose.rotation.z = Math.sin(t * f * 0.5) * 0.06;
        } else if (p.cur === 'attack' || p.cur === 'shoot') {
          // Lean back to wind up, then forward into the cast.
          const u = Math.min(1, s / 0.45);
          pose.rotation.x =
            u < 0.4 ? -0.22 * (u / 0.4) : -0.22 + 0.5 * ((u - 0.4) / 0.6) * (1 - u) * 2.5;
          pose.position.z = u > 0.4 ? Math.sin(((u - 0.4) / 0.6) * Math.PI) * 0.06 : 0;
        } else if (p.cur === 'death') {
          const u = Math.min(1, s / 0.6);
          pose.rotation.x = -(Math.PI / 2) * u * u;
          pose.position.z = -0.25 * u;
        } else {
          pose.scale.y = 1 + Math.sin(t * 2) * 0.012;
          pose.rotation.z = Math.sin(t * 1.3) * 0.02;
        }
      },
    },
    act = {};
  ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(n => {
    act[n] = {
      reset() {
        p.s = 0;
        return this;
      },
      fadeIn() {
        return this;
      },
      fadeOut() {
        return this;
      },
      setLoop() {},
      play() {
        if (p.cur !== n) p.s = 0;
        p.cur = n;
        return this;
      },
    };
  });
  return { o, mixer, act, mat, mats: [mat] };
}
// Which clip of a rigged model plays for each action, by its name. Missing ones borrow a
// near one (a run for a walk, a cast for an attack), else the idle.
const T3FLAT = new WeakSet(),
  T3RIGNAMES = {
    idle: /idle|stand|breath|wait/i,
    walk: /walk/i,
    run: /run|jog|sprint/i,
    attack: /attack|slash|swing|melee|punch|strike|stab|hit/i,
    shoot: /shoot|cast|spell|magic|bow|throw|fire/i,
    heal: /heal|restor|blessing|cast/i,
    death: /death|die|dying|dead|defeat/i,
  };
// A model's own choice of clip for an action, by its exact name, where the names above would
// pick the wrong one (the tank has a slow and a quick slash; the quick one is his blow).
const T3CLIPS = /** @type {Record<string, Record<string, string>>} */ ({
  'tank-meshy': { idle: 'Idle_9', walk: 'Walking', attack: 'Right_Hand_Sword_Slash' },
  battlemage: { idle: 'Idle_9', walk: 'Walking', shoot: 'Charged_Spell_Cast_1' },
  'battlemage-petite': { idle: 'Idle_9', walk: 'Walking', shoot: 'Charged_Spell_Cast_1' },
});
/** @returns {Record<string, import('three').AnimationClip | null>} */
export function t3RigClips(anims, model = '') {
  const own = T3CLIPS[model] || {},
    pick = (k, re) =>
      (own[k] && anims.find(a => a.name === own[k])) || anims.find(a => re.test(a.name)),
    c = /** @type {Record<string, any>} */ ({});
  for (const k in T3RIGNAMES) c[k] = pick(k, T3RIGNAMES[k]);
  c.shoot = c.shoot || c.attack;
  c.attack = c.attack || c.shoot;
  c.walk = c.walk || c.run;
  c.run = c.run || c.walk;
  c.idle = c.idle || anims.find(a => !/death|die|dying/i.test(a.name)) || null;
  // Characters move under the game's control, so the hips keep their height but not any drift
  // across the ground (for animations not exported "in place").
  Object.values(c).forEach(a => {
    if (!a || T3FLAT.has(a)) return;
    T3FLAT.add(a);
    a.tracks.forEach(t => {
      if (!/(hips|pelvis|root)[^.]*\.position$/i.test(t.name)) return;
      const v = t.values;
      for (let i = 0; i < v.length; i += 3) {
        v[i] = v[0];
        v[i + 2] = v[2];
      }
    });
  });
  return c;
}
// A figure for champion c from rigged model k: its own materials (lit like the rest of the
// game), sized to the other champions, feet on the ground, with an action for each name.
function t3Rigged(c, k) {
  have(T3);
  have(T3.rigs);
  const rig = T3.rigs[k],
    m = THREE.cloneSkinned(rig.scene),
    inner = new THREE.Group(),
    o = new THREE.Group(),
    mats = [];
  m.traverse(x => {
    if (!(x instanceof THREE.Mesh)) return;
    x.material = (Array.isArray(x.material) ? x.material : [x.material]).map(s => {
      const l = new THREE.MeshLambertMaterial({
        map: s.map || null,
        color: s.color ? s.color.clone() : 0xffffff,
        transparent: !!s.transparent,
        opacity: s.opacity ?? 1,
        alphaTest: s.alphaTest || 0,
        side: s.side,
      });
      mats.push(l);
      return l;
    });
    if (x.material.length === 1) x.material = x.material[0];
    x.castShadow = true;
    x.frustumCulled = false;
  });
  inner.scale.setScalar(rig.s);
  inner.position.set(-rig.cx * rig.s, -rig.y0 * rig.s, -rig.cz * rig.s);
  inner.add(m);
  o.add(inner);
  applyBuild(o, c);
  // Weapon and shield in a Meshy or Mixamo skeleton's hands, sized as the usual figure holds them.
  const hand = m.getObjectByName('mixamorigRightHand');
  if (hand && m.getObjectByName('mixamorigLeftHand')) {
    o.updateMatrixWorld(true);
    const ws = hand.getWorldScale(new THREE.Vector3()).x / o.getWorldScale(new THREE.Vector3()).x;
    t3Arm(m, c, {
      r: 'mixamorigRightHand',
      l: 'mixamorigLeftHand',
      k: T3Q / ws,
      grip: [0, 0, Math.PI / 2],
      shield: 0.75,
    });
  }
  const mixer = new THREE.AnimationMixer(m),
    act = {};
  ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(n => {
    const clip = rig.clips[n] || rig.clips.idle;
    if (!clip) {
      // A rig with no animations at all: it simply stands.
      act[n] = {
        reset: () => act[n],
        fadeIn: () => act[n],
        fadeOut: () => act[n],
        play: () => act[n],
        setLoop() {},
      };
      return;
    }
    const a = mixer.clipAction(clip);
    if (rig.clips[n] && (n === 'attack' || n === 'shoot' || n === 'death')) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    act[n] = a;
  });
  if (c.role === 'healer' && rig.clips.heal) {
    const a = mixer.clipAction(rig.clips.heal);
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    act.heal = a;
  }
  return { o, mixer, act, mats };
}
// A champion's own figure, whichever kind their model is (null if they have none).
export function t3Own(c) {
  const k = t3CustomOf(c);
  if (!k) return null;
  have(T3);
  if (T3.rigs && T3.rigs[k]) return t3Rigged(c, k);
  return packed(k) && A3D.custom[k].p ? t3Puppet(c, k) : null;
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
// Keeps a 3D figure for everyone in the streets, walking, running or idling, facing their way.
export function t3SyncMen(dt) {
  have(T3);
  const view = T3;
  const seen = new Set();
  TW.men.forEach(m => {
    seen.add(m);
    let f = view.men.get(m);
    if (
      f &&
      (f.c !== m.c ||
        f.outfit !== outfitKey(m.c) ||
        f.look !== lookKey(m.c) ||
        f.own !== t3CustomOf(m.c))
    ) {
      view.scene.remove(f.g);
      t3Free(f.g);
      f = null;
    }
    if (!f) view.men.set(m, (f = t3Man(m)));
    const dx = m.x - f.px,
      dy = m.y - f.py;
    f.px = m.x;
    f.py = m.y;
    if (Math.hypot(dx, dy) > 0.01) f.yaw = Math.atan2(dx, dy);
    let d = f.yaw - f.o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.o.rotation.y += d * Math.min(1, dt * 12);
    f.g.position.set(m.x * T3S, 0, m.y * T3S);
    const want = m.mv ? (m.mine ? 'run' : 'walk') : 'idle';
    if (want !== f.cur) {
      f.act[want].reset().fadeIn(0.15).play();
      f.act[f.cur].fadeOut(0.15);
      f.cur = want;
    }
    townMotion(f, m, TW.t, dt);
    const sel = TW.sel && TW.sel.m === m;
    f.ring.material.color.set(
      m.mine ? '#ffd34d' : sel ? '#ffffff' : m.c.hero ? m.c.col : RCOL[m.c.role],
    );
    const p = m.mine && tfxOn() ? 1 + Math.sin(TW.t * 3) * 0.08 : 1;
    f.ring.scale.setScalar(p * (m.mine || m.c.hero ? 1.15 : 1));
  });
  for (const [m, f] of view.men)
    if (!seen.has(m)) {
      view.scene.remove(f.g);
      t3Free(f.g);
      view.men.delete(m);
    }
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
