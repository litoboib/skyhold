// Dungeons in 3D, part 3 of 3 (js/delve3d.js starts it): every frame, the camera, fog of war,
// figures and torches move, and taps on the screen become dungeon positions. What is drawn flat over
// it is js/delve3doverlay.js; its fires, shadows and mood js/delve3dlight.js.
import { goblinDress, yardFound } from './goblinprops.js';
import { have } from './core.js';
import { T3S, boxSize } from './dom.js';
import { R, rclamp } from './raid.js';
import { raidAlive } from './raidfight.js';
import { delveSeen } from './delve.js';
import { DCELL } from './delvewalk.js';
import { fxJolt, fxTick } from './fx.js';
import { tfxOn } from './townfx.js';
import { T3, t3Verify } from './town3d.js';
import { camAim, camBody, camSouth, t3Fit } from './town3dcam.js';
import { D3, LIGHT, d3Build, d3FogUpdate, d3Seen, d3Vis } from './delve3d.js';
import { d3Figures, d3Places } from './delve3dfig.js';
import { d3Adorn } from './delve3dpaint.js';
import { battleShaders } from './battleshaders.js';
import { d3Decal, d3Overlay } from './delve3doverlay.js';
import { d3Fires, shadowKinds } from './delve3dlight.js';

export function d3Draw() {
  have(T3);
  if (!D3 || D3.R !== R) d3Build();
  have(D3);
  const view = D3;
  const wrap = /** @type {HTMLElement} */ (document.querySelector('#raid .rwrap')),
    cv = T3.ren.domElement,
    { w: W, h: H } = boxSize(wrap);
  if (cv.parentNode !== wrap) wrap.prepend(cv);
  t3Fit(W, H);
  const now = performance.now() / 1000,
    dt = Math.min(0.05, view.clock ? now - view.clock : 0),
    gdt = dt * (R.speed || 0);
  view.clock = now;
  fxTick(dt);
  // The camera stays on the selected champion, else the leader (or the party), high and
  // tilted, with the middle of their body in the middle of the screen.
  const al =
      R.sel && !R.sel.dead
        ? [R.sel]
        : R.lead && !R.lead.dead
          ? [R.lead]
          : raidAlive().length
            ? raidAlive()
            : R.units,
    fx = (al.reduce((a, u) => a + u.x, 0) / al.length) * T3S,
    fz = (al.reduce((a, u) => a + u.y, 0) / al.length) * T3S - camBody(),
    mapW = (R.map.rooms ? R.map.cols * DCELL : R.map.w) * T3S,
    // Not so far south that the bottom of the screen shows the void past the map's edge.
    south = (R.map.rooms ? R.map.rows * DCELL : R.map.h) * T3S - camSouth(W, H) + 0.2,
    bx = rclamp(fx, 0, mapW),
    bz = rclamp(fz, 0, south),
    tx = bx,
    tz = bz,
    look = view.look || (view.look = new THREE.Vector3(tx, 0, tz)),
    k = Math.min(1, dt * 4),
    j = fxJolt();
  look.x += (tx - look.x) * k;
  look.z += (tz - look.z) * k;
  camAim(view.cam, W, H, look, j.x * T3S, j.y * T3S);
  view.cam.updateMatrixWorld();
  view.step?.(look);
  // Light: the party's lantern, and the nearest torches the party has found.
  const L = al[0],
    lx = L.x * T3S,
    lz = L.y * T3S;
  view.fog.lead.set(lx, 0, lz);
  d3FogUpdate();
  const fl = 1 + Math.sin(R.t * 7) * 0.04;
  have(view.lamp);
  have(view.spot);
  have(view.lights);
  have(view.sparks);
  view.lamp.position.set(lx, 1.7, lz);
  view.lamp.intensity = LIGHT.lamp * fl;
  if (R.mist) drawCamp(view);
  view.snow?.fall(look);
  if (view.rim) {
    view.rim.position.set(lx + 1.5, 6, lz - 6);
    view.rim.target.position.set(lx, 0, lz);
  }
  if (view.sun) {
    view.sun.position.set(lx - 6, 14, lz + 6);
    view.sun.target.position.set(lx, 0, lz);
  }
  view.spot.position.set(lx - 2.5, 7, lz + 3.5);
  view.spot.target.position.set(lx, 0, lz - 0.5);
  const lit = view.fires
    .filter(o => {
      const f = o.f,
        on =
          (!view.town || !R.map.camps[f.camp] || !R.map.camps[f.camp].freed) &&
          (d3Seen(f) || d3Seen({ x: f.x, y: f.y + 20 }) || yardFound(view, f));
      if (o.on !== on) view.firesNew = true;
      return (o.on = on);
    })
    .map(o => ({ o, d: Math.hypot(o.f.x * T3S - lx, o.f.y * T3S - lz) }))
    .sort((a, b) => a.d - b.d);
  view.lights.forEach((l, i) => {
    const o = lit[i] && lit[i].o;
    if (!o) return (l.intensity = 0);
    l.position.set(o.f.x * T3S, view.town ? 0.6 : 1.1, o.f.y * T3S + (view.town ? 0 : 0.35));
    l.intensity = LIGHT.torch[view.town ? 1 : 0] * (1 + Math.sin(R.t * 9 + o.f.p) * 0.08);
  });
  // The torches near the party, for the glow drawn over the screen.
  view.lit = lit.slice(0, view.lights.length).map(a => a.o.f);
  // The broken portal pulses and turns.
  if (view.portal) {
    const pu = 0.5 + Math.sin(R.t * 3) * 0.5;
    view.portal.pool.material.opacity = 0.55 + pu * 0.35;
    view.portal.swirl.rotation.z = R.t * 0.8;
    view.portal.glow.intensity = 10 + pu * 8;
  }
  // Spells light their way.
  const glow = R.fx.filter(f => f.k === 'bolt' || f.k === 'beam' || f.k === 'heal').slice(0, 3);
  view.sparks.forEach((l, i) => {
    const f = glow[i];
    if (!f) return (l.intensity = 0);
    const p =
      f.k === 'heal'
        ? f
        : f.k === 'beam'
          ? { x: f.x2, y: f.y2 }
          : { x: f.x + (f.x2 - f.x) * (1 - f.t / 0.22), y: f.y + (f.y2 - f.y) * (1 - f.t / 0.22) };
    l.position.set(p.x * T3S, 0.8, p.y * T3S);
    l.color.set(f.k === 'bolt' ? f.col || '#9ab8ff' : '#7dffa8');
    l.intensity = f.k === 'bolt' ? 5 : tfxOn() ? Math.min(5, f.t * 10) : 0;
  });
  // Doors swing, chests open.
  view.doors.forEach(o => {
    o.a += ((o.d.open ? 1 : 0) - o.a) * Math.min(1, dt * 5);
    o.hinge.rotation.y = -o.a * 1.6;
    const door = o.hinge.parent;
    have(door);
    door.visible = delveSeen(o.d);
  });
  view.chests.forEach(o => {
    o.a += ((o.c.open ? 1 : 0) - o.a) * Math.min(1, dt * 5);
    o.lid.rotation.x = -o.a * 1.9;
    const chest = o.lid.parent;
    have(chest);
    chest.visible = delveSeen(o.c) && !(o.c.bag && o.c.open);
  });
  d3Figures(dt, gdt);
  d3Fires(view);
  goblinDress(view);
  view.scene.userData.fieldDress?.();
  d3Decal(look);
  // (three.js would work out everything's place while drawing: too late for what champions wear)
  d3Places();
  d3Adorn(view.trinkets, view.figs.values(), view.cam);
  // Every shader the battle needs is asked for at once, so that the phone builds them side by side
  // and not one after another as each thing is first drawn (nor in the middle of the fight, for a
  // heal's glow or a ring on the ground).
  if (!view.warm) {
    view.warm = true;
    battleShaders(view);
  }
  const spare = view.shaded || !T3.ren.shadowMap.enabled ? null : shadowKinds(view.scene);
  view.shaded = true;
  T3.ren.render(view.scene, view.cam);
  if (spare) {
    // (Again, now that the lamps are counted: a shadow's shader is built for their number too.)
    view.scene.add(spare);
    T3.ren.render(view.scene, view.cam);
    view.scene.remove(spare);
  }
  t3Verify();
  d3Overlay(W, H);
}
// A tap on the screen as a level position: on a champion or monster when one is close to the
// finger, else on the floor.
export function d3Pick(px, py) {
  have(D3);
  have(T3);
  // Distance to each figure's upright on screen, feet to head; where two overlap, the one
  // standing nearer the camera (lower on screen) is the one tapped.
  const seg = (a, b) => {
      const vx = b.x - a.x,
        vy = b.y - a.y,
        t = Math.max(
          0,
          Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)),
        );
      return Math.hypot(a.x + vx * t - px, a.y + vy * t - py);
    },
    near = (D3.scr || [])
      .filter(s => !s.o.dead && (s.unit || d3Vis(s.o)))
      .map(s => ({ s, d: seg(s.foot, s.p) }))
      .filter(a => a.d < 28)
      .sort((a, b) => (Math.abs(a.d - b.d) < 8 ? b.s.foot.y - a.s.foot.y : a.d - b.d))[0];
  if (near) return { x: near.s.o.x, y: near.s.o.y };
  return d3Ground(px, py);
}
// The point on the floor under screen point (px, py), in map units, or null.
export function d3Ground(px, py) {
  have(D3);
  have(T3);
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight,
    ray = new THREE.Raycaster(),
    p = new THREE.Vector3();
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), D3.cam);
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}

// Reuse one bivouac and the party lamp. The fire follows the simulation clock.
function drawCamp(view) {
  let camp = view.scene.userData.camp;
  if (!R.mist?.sleepUntil || R.over) {
    if (camp) camp.visible = false;
    return;
  }
  const lead = R.lead || R.units[0];
  if (!camp) {
    camp = new THREE.Group();
    view.scene.userData.camp = camp;
    view.scene.add(camp);
    const place = (geo, mat, x, y, z) => {
      const part = new THREE.Mesh(geo, mat);
      part.position.set(x, y, z);
      camp.add(part);
      return part;
    };
    const mat = color => new THREE.MeshLambertMaterial({ color });
    const canvas = mat(0x477871),
      edge = mat(0xe5ad65),
      oak = mat(0x573326),
      rock = mat(0x685c55);
    // A pitched canvas shelter, with ridge pole, trim and a shadowed entrance.
    for (const side of [-1, 1]) {
      const slope = place(
        new THREE.BoxGeometry(1.64, 0.07, 1.85),
        canvas,
        -1 + side * 0.48,
        0.66,
        -0.55,
      );
      slope.rotation.z = -side * 0.94;
      const trim = place(
        new THREE.BoxGeometry(1.69, 0.09, 0.07),
        edge,
        -1 + side * 0.48,
        0.66,
        0.38,
      );
      trim.rotation.z = slope.rotation.z;
    }
    place(new THREE.BoxGeometry(0.1, 0.1, 2.14), oak, -1, 1.32, -0.55);
    place(new THREE.ConeGeometry(0.83, 1.29, 4), mat(0x231a20), -1, 0.64, 0.05);
    const stone = new THREE.SphereGeometry(0.103, 6, 4);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      place(stone, rock, 0.66 + 0.36 * Math.cos(a), 0.07, 0.36 * Math.sin(a));
    }
    for (const side of [-1, 1])
      place(new THREE.BoxGeometry(0.6, 0.11, 0.1), oak, 0.66, 0.12, 0).rotation.y = side * 0.78;
    camp.userData.fire = [0xff6c20, 0xffcd4b, 0xfff5b7].map((color, i) =>
      place(
        new THREE.ConeGeometry(0.16 - i * 0.027, 0.56 - i * 0.09, 6),
        new THREE.MeshBasicMaterial({ color }),
        0.58 + i * 0.09,
        0.35,
        i * 0.075,
      ),
    );
    const spark = new THREE.SphereGeometry(0.021, 4, 3),
      gold = new THREE.MeshBasicMaterial({ color: 0xffbe5a });
    camp.userData.sparks = Array.from({ length: 6 }, () => place(spark, gold, 0, 0, 0));
  }
  camp.visible = true;
  camp.position.set(lead.x * T3S, 0, lead.y * T3S - 1.56);
  camp.userData.fire.forEach((p, i) => {
    p.scale.y = 1 + 0.21 * Math.sin(15 * R.t + i * 4);
    p.rotation.z = 0.2 * Math.sin(9 * R.t + i);
  });
  camp.userData.sparks.forEach((p, i) => {
    const age = (R.t * 1.2 + i / 6) % 1;
    p.position.set(
      0.66 + Math.sin(i * 5 + age * 4) * 0.14 + 0.24 * age,
      0.38 + age,
      Math.cos(i * 2) * 0.13,
    );
    p.scale.setScalar(1 - age);
  });
  view.lamp.position.set(camp.position.x + 0.66, 0.82, camp.position.z);
  view.lamp.intensity *= 1.12 + 0.12 * Math.sin(19 * R.t);
}
