// Champions with a model of their own (T3CUSTOM, or their class's or role's), for every 3D view:
// which model is theirs, and its figure, rigged or moved as a puppet (js/town3dfig.js has the usual
// figure, and what any of them hold).
import { MODELS, byName } from './champions.js';
import { applyBuild, rigCompatible } from './atelier.js';
import { have } from './core.js';
import { RCOL } from './raid.js';
import { T3 } from './town3d.js';
import { T3Q, t3Arm } from './town3dfig.js';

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
// A champion's own 3D model (c.model, kept from their summoning: MODELS in js/champions.js),
// or, for one without (a draft in the editor), the one they would be given.
const t3ClassModel = c => {
  const l = MODELS[c.cls || ''] || MODELS[c.role];
  return c.model || (l ? byName(c.name, l) : undefined);
};
// A model packed into the game (A3D.custom), or one downloaded as its own file (js/packs.js)
// once it has arrived (until then the champion keeps the usual body).
const packed = k => typeof A3D !== 'undefined' && !!A3D.custom && !!A3D.custom[k];
export const t3CustomOf = c => (rigCompatible(c) ? availableRig(c) : null);
/** The model champion c is to have, whether or not it has arrived. */
export const rigOf = c => c && (T3CUSTOM[c.name] || t3ClassModel(c) || T3ROLE[c.role]);
export function availableRig(c) {
  const k = rigOf(c);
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
  'tank-meshy': {
    ...{ idle: 'Idle_9', walk: 'Walking', attack: 'Right_Hand_Sword_Slash' },
    shove: 'Shield_Push_Left', // (the second of his three swings: js/swingpose.js)
  },
  battlemage: { idle: 'Idle_9', walk: 'Walking', shoot: 'Charged_Spell_Cast_1' },
  'battlemage-petite': { idle: 'Idle_9', walk: 'Walking', shoot: 'Charged_Spell_Cast_1' },
  goblin: { idle: 'Idle', walk: 'Walking', run: 'Running', attack: 'Right_Hand_Sword_Slash' },
  'goblin-archer': {
    ...{ idle: 'Idle', walk: 'Walking', run: 'Running' },
    shoot: 'Walk_Forward_with_Bow_Aimed',
  },
  'goblin-powder': {
    ...{ idle: 'Idle', walk: 'Walking', run: 'Running' },
    ...{ attack: 'Right_Hand_Sword_Slash', crouch: 'idle_to_push_up' },
  },
  'goblin-shaman': {
    ...{ idle: 'Idle', walk: 'Walking', run: 'Running' },
    ...{ shoot: 'mage_soell_cast_6', chant: 'mage_soell_cast_3' },
  },
  'goblin-knight': { idle: 'Idle', walk: 'Walking', run: 'Running', attack: 'Charged_Slash' },
  // (His own moves: js/warchiefview.js.)
  'goblin-warchief': {
    ...{ idle: 'Idle', walk: 'Walking', run: 'Running', attack: 'Attack' },
    ...{ sweep: 'Axe_Spin_Attack', horn: 'Sword_Shout' },
  },
  // (His own moves: js/trollview.js.)
  'granary-troll': {
    ...{ idle: 'Idle', walk: 'Walking', run: 'Run_02', attack: 'Shield_Push_Left' },
    ...{ slam: 'Charged_Ground_Slam', throw: 'Female_Crouch_Pick_Throw_Forward' },
    roar: 'Skill_01',
  },
});
/** @returns {Record<string, import('three').AnimationClip | null>} */
export function t3RigClips(anims, model = '') {
  const own = T3CLIPS[model] || {},
    pick = (k, re) =>
      (own[k] && anims.find(a => a.name === own[k])) || anims.find(a => re.test(a.name)),
    c = /** @type {Record<string, any>} */ ({});
  for (const k in T3RIGNAMES) c[k] = pick(k, T3RIGNAMES[k]);
  for (const k in own) c[k] ||= anims.find(a => a.name === own[k]);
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
// How a rigged model m (as made, facing z) holds its hands while it stands, worked out once: for what
// it wears that has a model of its own (js/wornmodels.js).
function rigStand(rig, m) {
  if (rig.stand) return rig.stand;
  const mixer = new THREE.AnimationMixer(m);
  if (rig.clips.idle) mixer.clipAction(rig.clips.idle).play();
  mixer.setTime(0.6);
  m.updateMatrixWorld(true);
  const at = side =>
    m.getObjectByName(`mixamorig${side}Hand`).getWorldQuaternion(new THREE.Quaternion());
  rig.stand = { r: at('Right'), l: at('Left') };
  mixer.stopAllAction();
  return rig.stand;
}
// A figure for champion c from rigged model k: its own materials (lit like the rest of the
// game), sized to the other champions, feet on the ground, with an action for each name.
// (No champion: a monster with a model of its own, t3Monster.)
function t3Rigged(/** @type {any} */ c, k) {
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
  if (c) applyBuild(o, c);
  // Weapon and shield in a Meshy or Mixamo skeleton's hands, sized as the usual figure holds them.
  const hand = c && m.getObjectByName('mixamorigRightHand');
  if (hand && m.getObjectByName('mixamorigLeftHand')) {
    o.updateMatrixWorld(true);
    const ws = hand.getWorldScale(new THREE.Vector3()).x / o.getWorldScale(new THREE.Vector3()).x;
    t3Arm(m, c, {
      r: 'mixamorigRightHand',
      l: 'mixamorigLeftHand',
      k: T3Q / ws,
      grip: [0, 0, Math.PI / 2],
      shield: 0.75,
      mats,
      stand: rigStand(rig, m),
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
  if (c?.role === 'healer' && rig.clips.heal) {
    const a = mixer.clipAction(rig.clips.heal);
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    act.heal = a;
  }
  if (c && rig.clips.shove) {
    act.shove = mixer.clipAction(rig.clips.shove);
    act.shove.setLoop(THREE.LoopOnce, 1);
    act.shove.clampWhenFinished = true;
  }
  return { o, mixer, act, mats };
}
/** A monster's own model, as tall as its look says, once its file has come (js/packs.js); until then
 * null, and it has a stand-in body. @param {any} t its look (types/data.d.ts) */
export function t3Monster(t) {
  if (!hasOwn(t)) return null;
  const f = t3Rigged(null, t.pack),
    { clips } = /** @type {any} */ (T3).rigs[t.pack];
  f.o.scale.setScalar((t.tall ?? CHAMPION) / CHAMPION);
  // The moves only it has.
  for (const k in clips) if (!f.act[k] && clips[k]) f.act[k] = f.mixer.clipAction(clips[k]);
  return f;
}
const CHAMPION = 1.15; // (how tall every model of js/packs.js is made: js/town3dart.js)
export const hasOwn = (/** @type {any} */ t) => !!(t?.pack && T3?.rigs?.[t.pack]);
// A champion's own figure, whichever kind their model is (null if they have none).
export function t3Own(c) {
  const k = t3CustomOf(c);
  if (!k) return null;
  have(T3);
  if (T3.rigs && T3.rigs[k]) return t3Rigged(c, k);
  return packed(k) && A3D.custom[k].p ? t3Puppet(c, k) : null;
}
