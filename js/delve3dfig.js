import { gradeOf } from './inventory.js';
import { healPose } from './healcast.js';
// Dungeons in 3D, part 2 of 3 (js/delve3d.js starts it): champions and monsters as animated
// figures, by family and kind (monLook in js/combat.js).
// ---------- figures ----------
// Monsters: goblins and orcs in the green of the pack's zombie skin, skeletons in bone,
// wraiths from its shadow creature, and beasts made in js/beast3d.js (the pack has no animals).
import { have } from './core.js';
import { T3S, ctx2d } from './dom.js';
import { kindOf, monLook } from './combat.js';
import { R, RCOL, rdist } from './raid.js';
import { fxOffset, fxOn } from './fx.js';
import { chillOf, hitFlash } from './hitfx.js';
import { sitDown } from './restview.js';
import { trickGlow } from './castmarks.js';
import { carryShield, shield3d } from './trickmarks.js';
import { T3, t3DrawnTex, t3Free } from './town3d.js';
import { T3Q, t3Arm, t3Body, t3CustomOf, t3Hair, t3Own, t3QFig, t3Size } from './town3dfig.js';
import { D3, d3Vis } from './delve3d.js';
import { d3Suit } from './delve3dpaint.js';
import { d3Beast, d3BeastMove } from './beast3d.js';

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
  const custom = !mon && t3CustomOf(o.c) ? t3Own(o.c) : null,
    t = mon ? monLook(o) : null,
    g = new THREE.Group(),
    f = { g, mon, t, px: o.x, py: o.y, yaw: 0, cur: '', lg: o.lgAt, dead: false };
  if (t && t.wolf) {
    const look = t.beast || {};
    f.wolf = d3Beast(look, kindOf(o).col, o.boss);
    f.mats = f.wolf.userData.mats;
    g.add(f.wolf);
    g.scale.setScalar((look.size ?? 1) * (o.boss ? 1.5 : 1));
  } else if (custom) {
    // A champion with a model of their own.
    const pp = custom;
    have(pp);
    f.o = pp.o;
    f.mats = pp.mats;
    f.mixer = pp.mixer;
    f.act = pp.act;
    f.act.idle.play();
    f.cur = 'idle';
    g.add(pp.o);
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
    if (o.boss) {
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
// ---------- the green flow of a heal over time ----------
// A faint green swirl turning on the ground under a champion and soft streaks rising around them,
// while a heal-over-time spell works on them (fading in as it starts and out as it ends).
// Its two pictures are drawn once and shared.
function d3FlowTex(key, w, h, draw) {
  have(T3);
  T3.dtex = T3.dtex || {};
  if (T3.dtex[key]) return T3.dtex[key];
  return (T3.dtex[key] = t3DrawnTex(w, h, draw));
}
const FLOW = { disc: 0.55, rise: 0.55, fade: 4, turn: 1.1, climb: 0.45 };
function d3Flow() {
  const swirl = d3FlowTex('flow-swirl', 128, 128, g => {
      // Three arms curling out from the middle, each a trail of soft dots.
      for (let a = 0; a < 3; a++)
        for (let t = 0; t <= 1; t += 0.02) {
          const ang = (a * 2 * Math.PI) / 3 + t * Math.PI * 1.3,
            r = 14 + t * 44,
            x = 64 + Math.cos(ang) * r,
            y = 64 + Math.sin(ang) * r,
            s = 3 + t * 5,
            gr = g.createRadialGradient(x, y, 0, x, y, s);
          gr.addColorStop(0, `rgba(170,255,190,${0.35 * (1 - t * 0.6)})`);
          gr.addColorStop(1, 'rgba(120,255,160,0)');
          g.fillStyle = gr;
          g.fillRect(x - s, y - s, s * 2, s * 2);
        }
    }),
    streaks = d3FlowTex('flow-rise', 64, 128, g => {
      // Thin upright strokes, brightest low down and gone at the top.
      for (let i = 0; i < 9; i++) {
        const x = 3 + i * 7 + ((i * 5) % 3),
          y0 = (i * 37) % 128,
          len = 30 + ((i * 13) % 30),
          gr = g.createLinearGradient(0, y0, 0, y0 + len);
        gr.addColorStop(0, 'rgba(150,255,180,0)');
        gr.addColorStop(0.5, 'rgba(150,255,180,0.8)');
        gr.addColorStop(1, 'rgba(150,255,180,0)');
        g.fillStyle = gr;
        g.fillRect(x, y0, 2, len);
        if (y0 + len > 128) g.fillRect(x, y0 - 128, 2, len);
      }
      const fade = g.createLinearGradient(0, 0, 0, 128);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 128);
    });
  streaks.wrapS = streaks.wrapT = THREE.RepeatWrapping;
  const mat = map =>
      new THREE.MeshBasicMaterial({
        map,
        color: 0x9dffb8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    grp = new THREE.Group(),
    disc = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat(swirl)),
    rise = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.15, 16, 1, true), mat(streaks));
  disc.renderOrder = rise.renderOrder = 0.75; // (over the rings, js/delve3dpaint.js)
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.03;
  rise.position.y = 0.6;
  grp.add(disc, rise);
  grp.visible = false;
  grp.userData = { disc, rise, a: 0 };
  return grp;
}
// Each frame: strength from the champion's heal-over-time spells, fading over the last seconds.
function d3FlowStep(u, flow, dt) {
  const d = flow.userData,
    left = u.dead ? 0 : Math.max(0, ...(u.hots || []).map(h => h.left)),
    want = Math.min(1, left / 2);
  d.a += (want - d.a) * Math.min(1, dt * FLOW.fade);
  flow.visible = d.a > 0.02;
  if (!flow.visible) return;
  d.disc.material.opacity = FLOW.disc * d.a;
  d.rise.material.opacity = FLOW.rise * d.a;
  d.disc.rotation.z -= dt * FLOW.turn;
  // (the streaks' picture is shared, so it follows the battle's clock, not each figure)
  d.rise.material.map.offset.y = -((R.t * FLOW.climb) % 1);
}
// The necromancer's dead have a green light in them: friends, not more goblins.
const RISEN = [0.03, 0.17, 0.05];
// A figure off the screen does not move its limbs: the time that goes by is kept, and made up for
// here in one go, before it is seen again or does something else.
function d3Catch(f) {
  if (f.owed) f.mixer.update(f.owed);
  f.owed = 0;
}
// A fallen monster that has come to rest is done with: its bones stay as they are, and nothing
// more is worked out for it (d3Places) or sent to the graphics chip but the drawing itself.
function d3Rest(f) {
  if (f.mixer) d3Catch(f);
  f.g.updateMatrixWorld(true);
  f.g.traverse(x => {
    if (!x.isSkinnedMesh) return;
    x.skeleton.update();
    x.skeleton.update = () => {};
  });
  f.still = f.g.userData.still = true;
}
// How dark a fallen monster is: 0 as in life, 1 at its darkest. (Beasts lie with their pale bellies
// up: a little darker than the rest.)
function d3Dim(f, to) {
  const deep = f.wolf ? 0.75 : 0.55,
    k = (1 - deep * to) / (1 - deep * (f.dim ?? 0));
  f.dim = to;
  f.mats.forEach(m => m.color?.multiplyScalar(k));
}
// In the Mist the fallen may return: they move again.
function d3Rise(f) {
  f.g.traverse(x => {
    if (x.isSkinnedMesh) delete x.skeleton.update;
  });
  f.still = f.g.userData.still = false;
}
/** Works out where everything in view stands, but for what is hidden or has come to rest. */
export function d3Places() {
  have(D3);
  for (const o of D3.scene.children) if (o.visible && !o.userData.still) o.updateMatrixWorld(true);
}
// Plays animation k on figure f, blending from the last one.
function d3Play(f, k) {
  if (!f.act || f.cur === k) return;
  d3Catch(f);
  const a = f.act[k];
  a.reset().fadeIn(0.12).play();
  if (f.act[f.cur]) f.act[f.cur].fadeOut(0.12);
  f.cur = k;
}
// Champions walking between fights: how fast their feet go and how they turn. Speeds are in level
// units a second (RAID.speed), turning in radians a second for each radian left to turn.
const GAIT = {
  walk: 48,
  run: 90,
  brisk: 60,
  smooth: 0.12,
  turn: 8,
  gaze: 2.5,
  look: 4.5,
  after: 1.4,
};
// Feet keep step with the ground: the walk when slow, the run when fast, each at the right pace.
function d3Gait(f, moved, gdt) {
  if (gdt > 0) {
    const v = moved / gdt;
    f.speed =
      moved > 0.05 && f.speed ? f.speed + (v - f.speed) * Math.min(1, gdt / GAIT.smooth) : v;
  }
  if (moved <= 0.05) return 'idle';
  const k =
    f.speed < (f.cur === 'walk' ? GAIT.brisk + 8 : GAIT.brisk) && f.act.walk ? 'walk' : 'run';
  f.act[k]?.setEffectiveTimeScale?.(Math.max(0.6, Math.min(1.35, f.speed / GAIT[k])));
  return k;
}
// Where a champion looks once they have stood a while with nothing to do: at the leader, ahead, or
// a little to either side, each in their own time.
function d3Gaze(u, f, gdt) {
  f.stood = u.state === 'idle' && !u.dead && !(f.atkT > 0) ? (f.stood || 0) + gdt : 0;
  if (f.stood < GAIT.after || !R.ex || R.auto) return f.yaw;
  const i = R.units.indexOf(u),
    n = Math.floor(R.t / GAIT.look + i * 0.37),
    pick = (n * 7 + i * 3 + ((n * n) % 5)) % 5,
    L = R.lead,
    ahead = Math.atan2(R.dir.x, R.dir.y);
  if (u !== L && pick < 2) return Math.atan2(L.x - u.x, L.y - u.y);
  return ahead + [0, 0, 0, 0.6, -0.6][pick] * (u === L ? 0.6 : 1);
}
// Whether one that has fallen is as dark as it gets, and the last blow's push and flash (js/fx.js)
// are over.
const d3Settled = (o, f) =>
  f.dim >= 1 && !(R.t - (o.kbAt ?? -9) < 0.5 || R.t - (o.lgAt ?? -9) < 0.5);
// Moves, turns and animates one figure to match unit or monster o.
function d3Pose(o, f, dt, gdt) {
  f.unsit?.();
  if (f.still) {
    if (o.dead) return;
    d3Rise(f);
  }
  const dx = o.x - f.px,
    dy = o.y - f.py,
    moved = Math.hypot(dx, dy);
  f.px = o.x;
  f.py = o.y;
  const fo = fxOffset(o, false);
  f.g.position.set((o.x + fo.x) * T3S, 0, (o.y + fo.y) * T3S);
  // Facing: the way it moves, else toward what it last struck.
  if (moved > 0.05 && !o.dead) f.yaw = Math.atan2(dx, dy);
  else if (o.lgAt != null && R.t - o.lgAt < 0.4)
    f.yaw = Math.atan2(Math.cos(o.lgA), Math.sin(o.lgA));
  carryShield(f, o);
  const body = f.o || f.wolf,
    calm = !f.mon && ['idle', 'march', 'lead'].includes(o.state),
    yaw = f.mon ? f.yaw : d3Gaze(o, f, gdt);
  let d = yaw - body.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  body.rotation.y += d * Math.min(1, dt * (yaw !== f.yaw ? GAIT.gaze : calm ? GAIT.turn : 14));
  // A short warm flash when struck, not a white-out; a cold blue cast while chilled.
  const k = hitFlash(o),
    c = chillOf(o),
    [gr, gg, gb] = (f.mon && trickGlow(o)) || (o.minion ? RISEN : [0, 0, 0]);
  f.mats.forEach(
    m =>
      m.emissive &&
      !(f.t && f.t.ghost) &&
      m.emissive.setRGB(k * 0.42 + gr, k * 0.16 + c * 0.022 + gg, k * 0.1 + c * 0.06 + gb),
  );
  // A fallen monster darkens where it lies, so that the living stand out.
  // (In the Mist one may stand again, in its own colours.)
  if (f.dim && !o.dead) d3Dim(f, 0);
  if (f.mon && o.dead && (f.dim ?? 0) < 1)
    d3Dim(f, fxOn() ? Math.min(1, (f.dim ?? 0) + gdt / 1.2) : 1);
  if (f.wolf) {
    const down = d3BeastMove(o, f, moved * T3S, dt, gdt);
    if (down && Math.abs(d) < 0.001 && d3Settled(o, f)) d3Rest(f);
    return;
  }
  if (f.t && f.t.ghost) f.o.position.y = 0.2 + Math.sin(R.t * 2 + o.wob) * 0.06;
  let want;
  // (The crown is not on the figure's head but over it: it goes when its wearer falls.)
  if (f.crown) f.crown.visible = !o.dead;
  if (o.dead) want = 'death';
  else if (o.lgAt != null && o.lgAt !== f.lg) {
    d3Catch(f);
    f.lg = o.lgAt;
    const key = o.c?.eq?.main?.b || o.c?.eq?.main?.k || '';
    f.style =
      key === 'dagger' || key === 'spear'
        ? 'thrust'
        : /axe|hammer|mace|great/.test(key)
          ? 'chop'
          : /staff|wand/.test(key)
            ? 'cast'
            : key.includes('bow')
              ? 'draw'
              : 'slash';
    f.atkT = f.style === 'thrust' ? 0.28 : f.style === 'chop' ? 0.6 : 0.45;
    f.swing = f.atkT;
    want = (f.mon ? o.rng : o.beh === 'ranged' || o.beh === 'healer' || o.rw) ? 'shoot' : 'attack';
    if (f.act[want]?.setEffectiveTimeScale) f.act[want].setEffectiveTimeScale(0.45 / f.swing);
    if (f.act[want] && f.cur === want) f.act[want].reset().play();
  } else if ((f.atkT -= gdt) > 0) want = f.cur;
  else want = !f.mon ? d3Gait(f, moved, gdt) : moved > 0.05 ? 'walk' : 'idle';
  const prayer = !f.mon && o.beh === 'healer' ? healPose(o) : null;
  if (prayer) {
    want = f.act.heal ? 'heal' : 'shoot';
    if (prayer.id !== f.prayer) {
      f.prayer = prayer.id;
      f.act[want]?.reset().play();
    }
    f.atkT = 0;
  } else f.prayer = null;
  d3Play(f, want);
  f.owed = (f.owed || 0) + gdt;
  if (!f.mon || d3OnScreen(f, o.boss ? 1.6 : 1)) d3Catch(f);
  if (f.mon && o.dead && f.act.death.paused && Math.abs(d) < 0.001 && d3Settled(o, f)) d3Rest(f);
  if (!f.mon && f.swing && f.g) {
    const phase = o.dead || f.atkT <= 0 ? 0 : Math.sin((Math.PI * f.atkT) / f.swing);
    const power =
      phase *
      (f.style === 'thrust'
        ? 0.28
        : f.style === 'chop'
          ? 0.19
          : f.style === 'draw'
            ? -0.09
            : f.style === 'cast'
              ? -0.16
              : 0.06);
    f.g.rotation.x = power * Math.cos(f.yaw);
    f.g.rotation.z = -power * Math.sin(f.yaw);
    f.g.rotation.y = (f.style === 'slash' ? 0.42 : f.style === 'draw' ? -0.28 : 0) * phase;
    f.g.position.y += f.style === 'cast' ? 0.11 * phase : 0;
  }
  // Whirlwind (js/classskills.js): round and round, and still again after.
  if (o.spin && !o.dead && fxOn()) f.g.rotation.y = -R.t * 11;
  else if (f.whirled) f.g.rotation.y = 0;
  f.whirled = !!o.spin;
}
// Whether figure f, or its shadow, may be on the screen. Monsters are figures as soon as the party
// can see them, which is further than the screen reaches.
/** @type {{ eye: import('three').Frustum, at: import('three').Matrix4, ball: import('three').Sphere } | null} */
let sight = null;
function d3OnScreen(f, big = 1) {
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
// A monster's figure takes a while to build, and the first of its kind (its shape, its shaders) far
// longer: built as it came into sight, it held up the very picture the fight began in. So the
// nearest of every kind stands ready before a battle's first picture (which then makes the shaders
// for all of them: js/delve3dframe.js), and the others are built before they can be seen.
const READY = 400; // so near the party (they see DELVE.sight, 250), one in each picture
/** The monsters to build now, though nobody sees them yet. @param {any} view @returns {any[]} */
function soonSeen(view) {
  const L = R.lead || R.units[0],
    left = R.gobs.filter(g => !g.dead && !g.breach && !view.figs.has(g));
  if (!left.length || !L) return [];
  const far = new Map(left.map(g => [g, rdist(g, L)]));
  if (view.warm) {
    const next = left.reduce((a, g) => (far.get(g) < far.get(a) ? g : a));
    return far.get(next) < READY ? [next] : [];
  }
  /** @type {Map<string, any>} */
  const first = new Map();
  for (const g of left) {
    const kind = [g.family, g.k, !!g.boss].join(),
      was = first.get(kind);
    if (!was || far.get(g) < far.get(was)) first.set(kind, g);
  }
  return [...first.values()];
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
  if (!view.warm) for (const g of soonSeen(view)) view.figs.set(g, d3MakeFig(g, true));
  R.gobs.forEach(g => {
    if (g.breach) return;
    const show = R.t >= g.spawnAt && d3Vis(g);
    let f = view.figs.get(g);
    // (A level's boss is made as the battle opens: nobody else wears a crown, and its shader would
    // else be built as they first come into view.)
    if (!f && !show && !(g.boss && !view.warm && !R.mist)) return;
    if (!f) view.figs.set(g, (f = d3MakeFig(g, true)));
    seen.add(g);
    if (show) d3Pose(g, f, dt, gdt);
    // (One the necromancer raised is up again: its body lies there no more.)
    f.g.visible =
      show && !g.risen && !(g.dead && f.t && f.t.ghost) && d3OnScreen(f, g.boss ? 1.6 : 1);
  });
  if (view.warm && view.figs.size <= many)
    for (const g of soonSeen(view)) {
      const f = d3MakeFig(g, true);
      f.g.visible = false;
      view.figs.set(g, f);
      seen.add(g);
    }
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
