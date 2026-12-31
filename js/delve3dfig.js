// Dungeons in 3D, part 2 of 3 (js/delve3d.js starts it): champions and monsters as animated
// figures, by family and kind (monLook in js/combat.js).
// Monsters: goblins and orcs in the green of the pack's zombie skin, skeletons in bone,
// wraiths from its shadow creature, and beasts made in js/beast3d.js (the pack has no animals).
// Here: making a figure, and every frame who has one and whether it is on screen. How each stands
// and moves is js/delve3dpose.js; the green flow of a heal over time js/delve3dflow.js.
import { gradeOf } from './inventory.js';
import { have } from './core.js';
import { outfitKey } from './regalia.js';
import { ctx2d } from './dom.js';
import { kindOf, monLook } from './combat.js';
import { R, RCOL, rdist } from './raid.js';
import { sitDown } from './restview.js';
import { shield3d } from './trickmarks.js';
import { ownGear } from './ownarms.js';
import { T3 } from './town3d.js';
import { t3Free } from './town3dfree.js';
import { T3Q, t3Arm, t3Body, t3Hair, t3QFig, t3Size } from './town3dfig.js';
import { hasOwn, t3CustomOf, t3Monster, t3Own } from './town3drig.js';
import { D3, d3Vis } from './delve3d.js';
import { d3Suit } from './delve3dpaint.js';
import { d3Beast } from './beast3d.js';
import { standReady } from './delve3dready.js';
import { d3Flow, d3FlowStep } from './delve3dflow.js';
import { d3Pose } from './delve3dpose.js';
import { gobSize } from './roadside.js';

function d3MonSkin(t) {
  have(T3);
  const key = 'mon' + t.skin + (t.tint || '') + (t.bone ? 'b' : '');
  if (T3.skins[key]) return T3.skins[key];
  const img = new Image(),
    cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  img.onload = () => {
    const g = ctx2d(cv);
    g.drawImage(img, 0, 0, 256, 256);
    const d = g.getImageData(0, 0, 256, 256),
      a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const l = (a[i] + a[i + 1] + a[i + 2]) / 3;
      if (t.bone) {
        a[i] = Math.min(255, l * 0.9 + 70);
        a[i + 1] = Math.min(255, l * 0.85 + 62);
        a[i + 2] = Math.min(255, l * 0.7 + 48);
      }
      if (t.tint) for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, a[i + k] * t.tint[k]);
    }
    g.putImageData(d, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = A3D.skins[t.skin];
  return (T3.skins[key] = new THREE.MeshLambertMaterial({ map: tex }));
}
export function d3MakeFig(o, mon) {
  have(D3);
  have(T3);
  const t = mon ? monLook(o) : null,
    custom = mon ? t3Monster(t) : t3CustomOf(o.c) ? t3Own(o.c) : null,
    g = new THREE.Group(),
    f = { g, mon, t, px: o.x, py: o.y, yaw: 0, cur: '', lg: o.lgAt, dead: false };
  if (t && t.wolf) {
    const look = t.beast || {};
    f.wolf = d3Beast(look, kindOf(o).col, o.boss);
    f.mats = f.wolf.userData.mats;
    g.add(f.wolf);
    g.scale.setScalar((look.size ?? 1) * (o.boss ? 1.5 : 1) * gobSize(o));
  } else if (custom) {
    // A champion, or a monster, with a model of their own.
    const pp = custom;
    have(pp);
    f.own = true;
    f.o = pp.o;
    f.mats = pp.mats;
    f.mixer = pp.mixer;
    f.act = pp.act;
    f.act.idle.play();
    f.cur = 'idle';
    // (Not all of a band breathing as one.)
    if (mon) f.mixer.setTime(Math.random() * 2);
    g.add(pp.o);
    if (mon && kindOf(o).trick === 'shield') f.o.add((f.shield = shield3d(1 / f.o.scale.x)));
    if (mon) ownGear(f);
  } else {
    have(T3.chars);
    // t: a monster's look. Champions, and monsters with a 'q-' body, are Quaternius' figures
    // (each part with its own material); the other monsters are Kenney's, repainted.
    const body = /** @type {string} */ (t ? t.body : t3Body(o.c)),
      q = body.startsWith('q-');
    /** @type {import('three').Object3D} */
    let m;
    if (q) {
      const fig = t
        ? t3QFig(body, null, t.tint)
        : t3QFig(body, o.c.hero && o.c.col ? o.c.col : RCOL[o.c.role], null, t3Hair(o.c));
      m = fig.o;
      // Fit the character first. Dyes replace individual materials, while
      // untouched skins still need private copies for fades and hit flashes.
      if (!t) {
        t3Arm(m, o.c);
        d3Suit(m, o.c);
      }
      f.mats = [];
      m.traverse(x => {
        if (!(x instanceof THREE.Mesh) || x.userData.sharedKit) return;
        if (fig.mats.includes(x.material)) x.material = x.material.clone();
        f.mats.push(x.material);
      });
    } else {
      m = THREE.cloneSkinned(T3.chars[body]);
      const mat = d3MonSkin(t).clone();
      if (t && t.ghost) {
        mat.transparent = true;
        mat.opacity = 0.78;
        mat.emissive = new THREE.Color(0x1a2a55);
      }
      m.traverse(x => {
        if (x instanceof THREE.Mesh) {
          x.material = mat;
          x.castShadow = !(t && t.ghost);
          x.frustumCulled = false;
        }
      });
      f.mats = [mat];
    }
    m.scale.setScalar((t ? (t.s ?? 1) : T3Q * t3Size(o.c)) * (o.boss ? 1.5 : 1));
    if (t?.wide) m.scale.set(m.scale.x * t.wide, m.scale.y, m.scale.z * t.wide);
    f.o = m;
    f.mixer = new THREE.AnimationMixer(m);
    f.act = {};
    const clips = T3.clips;
    have(clips);
    ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(k => {
      const a = f.mixer.clipAction(clips[(q ? 'q-' : '') + k]);
      if (k === 'attack' || k === 'shoot' || k === 'death') {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      f.act[k] = a;
    });
    f.act.idle.play();
    f.cur = 'idle';
    f.mixer.setTime(Math.random() * 2);
    g.add(m);
    if (mon && kindOf(o).trick === 'fuse') m.add(d3Keg(1 / m.scale.x));
    if (mon && kindOf(o).trick === 'shield') m.add((f.shield = shield3d(1 / m.scale.x)));
    if (o.boss && !o.mini) {
      // A crown of gold over the boss.
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.13, 0.12, 6, 1, true),
        new THREE.MeshLambertMaterial({
          color: 0xc9a227,
          emissive: 0x4a3400,
          side: THREE.DoubleSide,
        }),
      );
      crown.position.y = (t?.s ?? 1) * 1.5 * (q ? 1.9 : 3.9);
      f.crown = crown;
      g.add(crown);
    }
  }
  // A ring under champions, in their role's colour (the hero's own colour for the hero).
  if (!mon) {
    // Separate the resting pose from the skeleton and its ground-level markers.
    f.outfit = outfitKey(o.c);
    f.rest = new THREE.Group();
    f.rest.add(f.o);
    g.add(f.rest);
    f.held = [];
    f.o.traverse(node => {
      if (node.userData.held) f.held.push(node);
    });
    // Brass ferrules with enamel in the weapon's quality colour, fitted in grip space
    // (drawn with everyone's: d3Adorn, js/delve3dpaint.js).
    const main = o.c.eq?.main;
    if (main && f.held.length) {
      f.grip = f.held.find(node => /hand_r|RightHand/i.test(node.parent?.name || '')) || f.held[0];
      f.stone = new THREE.Color(main.saga?.title ? 0xffba39 : gradeOf(main).col);
    }
    f.ring = {
      color: new THREE.Color(o.c.hero && o.c.col ? o.c.col : RCOL[o.c.role]),
      visible: true,
    };
    f.flow = d3Flow();
    g.add(f.flow);
  }
  D3.scene.add(g);
  return f;
}
// The powder goblin's keg, on its back: staves, two iron hoops and a fuse. (size: undoes the
// figure's own scale.)
function d3Keg(size) {
  const keg = new THREE.Group(),
    mat = (/** @type {number} */ color) => new THREE.MeshLambertMaterial({ color }),
    part = (geo, color, y) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.y = y;
      m.castShadow = true;
      keg.add(m);
    };
  part(new THREE.CylinderGeometry(0.17, 0.17, 0.42, 10), 0x8a5528, 0);
  for (const y of [-0.12, 0.12])
    part(new THREE.CylinderGeometry(0.185, 0.185, 0.05, 10), 0x2c2a2a, y);
  part(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 5), 0xe8d8a0, 0.28);
  keg.position.set(0, 0.85 * size, -0.26 * size);
  keg.scale.setScalar(size);
  return keg;
}
/** Works out where everything in view stands, but for what is hidden or has come to rest. */
export function d3Places() {
  have(D3);
  for (const o of D3.scene.children) if (o.visible && !o.userData.still) o.updateMatrixWorld(true);
}
// Whether figure f, or its shadow, may be on the screen. Monsters are figures as soon as the party
// can see them, which is further than the screen reaches.
/** @type {{ eye: import('three').Frustum, at: import('three').Matrix4, ball: import('three').Sphere } | null} */
let sight = null;
export function d3OnScreen(f, big = 1) {
  have(D3);
  have(sight);
  const at = f.g.position,
    // The light stands 7 high: the further off, the longer the shadow.
    lamp = D3.sun ? null : D3.spot?.position,
    far = lamp ? Math.hypot(at.x - lamp.x, at.z - lamp.z) : 3;
  sight.ball.center.set(at.x, 0.6 * big, at.z);
  sight.ball.radius = (1.6 + 0.35 * far) * big;
  return sight.eye.intersectsSphere(sight.ball);
}
// One of the town's guards: a figure like a champion's, without a champion's ring.
function d3Guard(k) {
  const f = d3MakeFig(k, false);
  f.ring.visible = false;
  return f;
}
// Champion u's figure f made anew where it stands: they have changed what they wear, or the model of
// a piece they wear has come (js/wornmodels.js).
function refit(u, f) {
  have(D3);
  const g = d3MakeFig(u, false);
  for (const k of ['yaw', 'px', 'py', 'lg', 'recline', 'sat', 'stood']) g[k] = f[k];
  g.o.rotation.y = f.o.rotation.y;
  D3.scene.remove(f.g);
  t3Free(f.g);
  D3.figs.set(u, g);
  return g;
}
export function d3Figures(dt, gdt) {
  have(D3);
  const view = D3;
  sight ||= { eye: new THREE.Frustum(), at: new THREE.Matrix4(), ball: new THREE.Sphere() };
  sight.eye.setFromProjectionMatrix(
    sight.at.multiplyMatrices(view.cam.projectionMatrix, view.cam.matrixWorldInverse),
  );
  for (const a of view.apart) a.g.visible = sight.eye.intersectsBox(a.box);
  const seen = new Set(),
    hv = R.pv && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => {
    seen.add(u);
    let f = view.figs.get(u);
    if (f && u.c && !u.dead && f.outfit !== outfitKey(u.c)) f = refit(u, f);
    if (!f) view.figs.set(u, (f = d3MakeFig(u, false)));
    d3Pose(u, f, dt, gdt);
    const sleeping = !!R.mist?.sleepUntil && !R.over && !u.dead;
    f.recline = Math.min(
      1,
      Math.max(
        0,
        (f.recline ?? (sleeping && R.mist.sleepUntil - R.t < 3 ? 1 : 0)) +
          gdt * (sleeping ? 2.1 : -3.4),
      ),
    );
    const tilt = f.recline * f.recline * (3 - 2 * f.recline);
    f.rest.rotation.x = -tilt * 1.49;
    f.rest.rotation.z = tilt * 0.17;
    f.rest.position.set(0, tilt * (0.17 + 0.016 * Math.sin(R.t * 3 + u.x)), tilt * 0.66);
    if (tilt) f.o.rotation.y *= 1 - tilt;
    sitDown(f, !!R.rest && !u.dead && u.state !== 'march', gdt);
    f.held.forEach(h => (h.visible = tilt < 0.45));
    f.ring.visible = !u.dead && !sleeping;
    if (f.flow) d3FlowStep(u, f.flow, dt);
    f.g.visible = d3OnScreen(f);
    const fade = u.hid > 0 ? 0.35 : hv && R.pv && !(rdist(u, R.pv.u) < hv.r) ? 0.45 : 1;
    f.mats.forEach(m => {
      // (Solid and see-through are drawn by different programs: told of the change, it takes the other.)
      if (m.transparent !== fade < 1) m.needsUpdate = true;
      m.transparent = fade < 1;
      m.forceSinglePass = true; // (else a two-sided one is set up anew twice in every picture)
      m.opacity = fade;
    });
  });
  const many = view.figs.size;
  if (!view.warm) standReady(view, d3MakeFig);
  R.gobs.forEach(g => {
    if (g.breach) return;
    const show = R.t >= g.spawnAt && d3Vis(g);
    let f = view.figs.get(g);
    if (!f && !show) return;
    // (Its own model has come since: it takes the stand-in's place.)
    if (f && !f.own && !g.dead && hasOwn(f.t)) {
      view.scene.remove(f.g);
      f = null;
    }
    if (!f) view.figs.set(g, (f = d3MakeFig(g, true)));
    seen.add(g);
    if (show) d3Pose(g, f, dt, gdt);
    // (One the necromancer raised is up again: its body lies there no more.)
    f.g.visible =
      show && !g.risen && !(g.dead && f.t && f.t.ghost) && d3OnScreen(f, g.boss ? 1.6 : 1);
  });
  if (view.warm && view.figs.size <= many) for (const g of standReady(view, d3MakeFig)) seen.add(g);
  // Shadow clones and summoned minions: a dark ghost of a champion.
  R.clones.forEach(k => {
    seen.add(k);
    let f = view.figs.get(k);
    if (!f && k.guard) view.figs.set(k, (f = d3Guard(k)));
    if (!f) {
      const src = R.units.find(u => u.c) || R.units[0];
      f = d3MakeFig({ ...src, x: k.x, y: k.y }, false);
      f.mats.forEach(m => {
        m.transparent = true;
        m.opacity = 0.55;
        m.color = new THREE.Color(k.minion ? 0xa8d49c : 0x5a4a8a);
      });
      f.ring.color.set(k.minion ? '#9dff9a' : '#b69cff');
      view.figs.set(k, f);
    }
    d3Pose(k, f, dt, gdt);
    f.g.visible = d3OnScreen(f);
  });
  // Beyond the opening's barricade: guards and goblins who are only seen (js/openingstreet.js).
  for (const o of R.beyond || []) {
    seen.add(o);
    const f = view.figs.get(o) || (o.guard ? d3Guard(o) : d3MakeFig(o, true));
    view.figs.set(o, f);
    d3Pose(o, f, dt, gdt);
  }
  for (const [o, f] of view.figs)
    if (!seen.has(o)) {
      view.scene.remove(f.g);
      t3Free(f.g);
      view.figs.delete(o);
    }
}
