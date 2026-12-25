import { SET } from './settings.js';
import { lootDraw } from './loot.js';
import { contractTarget, contractBeacon } from './contractmarker.js';
// Dungeons in 3D, part 3 of 3 (js/delve3d.js starts it): every frame, the camera, fog of war,
// figures and torches move, and taps on the screen become dungeon positions.
// ---------- every frame ----------
import { nearMark } from './nearby.js';
import { have } from './core.js';
import { T3S, byId, ctx2d, fitCanvas } from './dom.js';
import { monLook } from './combat.js';
import { R, rclamp, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidDrawRings, raidDrawSweep } from './raidcontrol.js';
import { raidUnitMarks } from './raidunitmarks.js';
import { DCELL, delveSeen } from './delve.js';
import { districtBanner, fxDraw, fxJolt, fxTick } from './fx.js';
import { boltMark, clawMark, dustPuff, hitGlints, slashMark } from './hitfx.js';
import { buffMotes, selfHealGlow, woundMarks } from './woundmarks.js';
import { fallMarks, ringMark } from './groundmarks.js';
import { hitNumbers } from './hitnumbers.js';
import { bossBar, crowded, trickMarks, urgent } from './castmarks.js';
import { underfoot } from './classskillsfx.js';
import { bannersUp, supportMarks } from './supportmarks.js';
import { drawHeal } from './healcast.js';
import { tfxOn, tfxVignette } from './townfx.js';
import { T3, camAim, camBody, camSouth, t3Fit, t3Verify } from './town3d.js';
import { D3, DECAL, LIGHT, d3Build, d3DecalTex, d3FogUpdate, d3Seen, d3Vis } from './delve3d.js';
import { d3Figures, d3Places } from './delve3dfig.js';
import { d3Adorn } from './delve3dpaint.js';

export function d3Draw() {
  have(T3);
  if (!D3 || D3.R !== R) d3Build();
  have(D3);
  const view = D3;
  const wrap = /** @type {HTMLElement} */ (document.querySelector('#raid .rwrap')),
    cv = T3.ren.domElement,
    W = wrap.clientWidth,
    H = wrap.clientHeight;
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
    south = (R.map.rooms ? R.map.rows * DCELL : R.map.h) * T3S - camSouth(W, H) + 1,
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
          (d3Seen(f) || d3Seen({ x: f.x, y: f.y + 20 }));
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
    chest.visible = delveSeen(o.c);
  });
  d3Figures(dt, gdt);
  d3Fires(view);
  d3Decal(look);
  // (three.js would work out everything's place while drawing: too late for what champions wear)
  d3Places();
  d3Adorn(view.trinkets, view.figs.values(), view.cam);
  // Every shader the battle needs is asked for at once, so that the phone builds them side by side
  // and not one after another as each thing is first drawn (nor in the middle of the fight, for a
  // heal's glow or a ring on the ground).
  if (!view.warm) {
    view.warm = true;
    // (See-through, as one hidden, a clone or one of the risen is, a champion takes another.)
    const mats = R.units.flatMap(u => view.figs.get(u)?.mats || []),
      clear = mats.map(m => m.transparent);
    mats.forEach(m => (m.transparent = true));
    T3.ren.compile(view.scene, view.cam);
    mats.forEach((m, i) => (m.transparent = clear[i]));
    T3.ren.compile(view.scene, view.cam);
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
// compile() leaves out the shaders of shadows, and three.js picks each by what cast a shadow just
// before it: one could still be missing when the next monster came into sight, and was then built in
// the middle of the fight. So one of each kind of thing that casts a shadow stands once more where
// it is, for a single picture, with and without bones by turns.
/** @param {import('three').Scene} scene */
function shadowKinds(scene) {
  const kinds = /** @type {Map<string, any>[]} */ ([new Map(), new Map()]);
  scene.traverse((/** @type {any} */ o) => {
    if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.material.isMaterial)
      kinds[o.isSkinnedMesh ? 0 : 1].set(!!o.material.map + '/' + o.material.side, o);
  });
  const [boned, stiff] = kinds.map(k => [...k.values()]),
    all = new THREE.Group();
  if (!boned.length || !stiff.length) return null;
  for (let i = 0; i <= Math.max(boned.length, stiff.length); i++)
    for (const from of [boned[i % boned.length], stiff[i % stiff.length]]) {
      const o = from.clone(false);
      o.matrix.copy(from.matrixWorld);
      o.matrixAutoUpdate = o.frustumCulled = false;
      all.add(o);
    }
  return all;
}
// The burning fires the party has found: which sticks are drawn (when that changes), and every
// flame, flickering and facing the camera.
/** @param {Delve3D} view */
function d3Fires(view) {
  if (!view.flames) return;
  const { sticks, flames, all } = view.flames,
    n = view.fires.length,
    per = all.length / n,
    index = sticks.geometry.index;
  have(index);
  if (view.firesNew) {
    view.firesNew = false;
    let at = 0;
    view.fires.forEach((o, i) => {
      if (o.on) for (let k = 0; k < per; k++) index.setX(at++, all[i * per + k]);
    });
    index.needsUpdate = true;
    sticks.geometry.setDrawRange(0, at);
    flames.geometry.setDrawRange(0, (at / per) * 6);
    sticks.visible = flames.visible = at > 0;
  }
  if (!flames.visible) return;
  const e = view.cam.matrixWorld.elements,
    pos = flames.geometry.attributes.position,
    [w, h, y, z] = view.town ? [0.7, 0.9, 0.4, 0] : [0.38, 0.5, 1.05, 0.14];
  let v = 0;
  for (const { f, on } of view.fires) {
    if (!on) continue;
    const s = 1 + Math.sin(R.t * 11 + f.p) * 0.08 + Math.sin(R.t * 23 + f.p) * 0.04;
    for (let c = 0; c < 4; c++) {
      // (the corners in the order of their texture coordinates: along the bottom, then the top)
      const a = (c === 1 || c === 2 ? 0.5 : -0.5) * w,
        b = (c > 1 ? 0.5 : -0.5) * h * s;
      pos.setXYZ(
        v++,
        f.x * T3S + e[0] * a + e[4] * b,
        y + e[1] * a + e[5] * b,
        f.y * T3S + z + e[2] * a + e[6] * b,
      );
    }
  }
  pos.needsUpdate = true;
}
// Stands in for the floor canvas to learn how much of it a drawing would cover, without drawing:
// it follows the shapes' outlines (and where translate moves them) in level units. Anything it
// does not know counts as covering everything.
const extent = {
  x0: 0,
  y0: 0,
  x1: 0,
  y1: 0,
  ox: 0,
  oy: 0,
  turned: false,
  /** @type {[number, number, boolean][]} */
  saved: [],
  clear() {
    this.x0 = this.y0 = Infinity;
    this.x1 = this.y1 = -Infinity;
    this.ox = this.oy = this.saved.length = 0;
    this.turned = false;
  },
  /** @param {number} x @param {number} y @param {number} r */
  add(x, y, r) {
    // Turned round (ox, oy), a point may be anywhere at its distance from it.
    if (this.turned) ((r += Math.hypot(x, y)), (x = y = 0));
    x += this.ox;
    y += this.oy;
    r += 5; // (half the widest line, and its soft edge)
    this.x0 = Math.min(this.x0, x - r);
    this.y0 = Math.min(this.y0, y - r);
    this.x1 = Math.max(this.x1, x + r);
    this.y1 = Math.max(this.y1, y + r);
  },
};
const still = () => {};
/** @type {Record<string, Function>} */
const FEEL = {
  save: () => extent.saved.push([extent.ox, extent.oy, extent.turned]),
  restore: () => ([extent.ox, extent.oy, extent.turned] = extent.saved.pop() || [0, 0, false]),
  translate(/** @type {number} */ x, /** @type {number} */ y) {
    if (extent.turned) return extent.add(0, 0, 1e6);
    extent.ox += x;
    extent.oy += y;
  },
  rotate: () => (extent.turned = true),
  arc: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
    extent.add(x, y, r),
  moveTo: (/** @type {number} */ x, /** @type {number} */ y) => extent.add(x, y, 0),
  lineTo: (/** @type {number} */ x, /** @type {number} */ y) => extent.add(x, y, 0),
  fillRect: (/** @type {number} */ x, /** @type {number} */ y, w = 0, h = 0) => {
    extent.add(x, y, 0);
    extent.add(x + w, y + h, 0);
  },
  beginPath: still,
  closePath: still,
  setLineDash: still,
  fill: still,
  stroke: still,
};
const feel = /** @type {CanvasRenderingContext2D} */ (
  /** @type {unknown} */ (
    new Proxy(FEEL, {
      get: (known, k) => known[/** @type {string} */ (k)] || (() => (extent.add(0, 0, 1e6), feel)),
      set: () => true, // (colours and widths)
    })
  )
);
// The level's part of the floor that the screen shows, a little more all round: what is marked beyond it
// is not sent to the graphics chip. (A view up to the sky, which no battle has, would show all of it.)
/** @type {{ v?: import('three').Vector3, x0: number, y0: number, x1: number, y1: number }} */
const corner = { x0: 0, y0: 0, x1: 0, y1: 0 };
/** @param {import('three').Camera} cam */
function floorSeen(cam) {
  const v = (corner.v ||= new THREE.Vector3()),
    eye = cam.position;
  corner.x0 = corner.y0 = Infinity;
  corner.x1 = corner.y1 = -Infinity;
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    v.set(a, b, 0.5).unproject(cam).sub(eye);
    const far = v.y < -0.01 ? -eye.y / v.y : 1e6,
      x = (eye.x + v.x * far) / T3S,
      y = (eye.z + v.z * far) / T3S;
    corner.x0 = Math.min(corner.x0, x - 12);
    corner.y0 = Math.min(corner.y0, y - 12);
    corner.x1 = Math.max(corner.x1, x + 12);
    corner.y1 = Math.max(corner.y1, y + 12);
  }
  return corner;
}
// The floor canvas: ability ranges, champions' orders and marks, where the party is headed, and
// rings from taps and spells, painted in level coordinates over the area in view.
function d3Decal(look) {
  have(D3);
  have(D3.decal);
  const decal = D3.decal,
    across = DECAL.across,
    full = DECAL.sizes[DECAL.sizes.length - 1],
    unit = across / full, // level units to a pixel
    left = look.x / T3S - across / 2,
    top = look.z / T3S - 160 - across / 2;
  extent.clear();
  d3Marks(feel);
  // The pixels covered, of the full-size canvas; they start on a step of 16 so that its smaller
  // copies for far away (mipmaps) come out the same whichever size is used.
  const from = (/** @type {number} */ v) => Math.max(0, Math.floor(v / unit / 16) * 16),
    to = (/** @type {number} */ v) => Math.min(full, Math.ceil(v / unit)),
    seen = floorSeen(D3.cam),
    px = from(Math.max(extent.x0, seen.x0) - left),
    py = from(Math.max(extent.y0, seen.y0) - top),
    wide = to(Math.min(extent.x1, seen.x1) - left) - px,
    high = to(Math.min(extent.y1, seen.y1) - top) - py;
  decal.visible = wide > 0 && high > 0;
  if (!decal.visible) return;
  const size = (/** @type {number} */ need) => DECAL.sizes.find(s => s >= need) || full,
    w = size(wide),
    h = size(high),
    tex = d3DecalTex(w, h),
    cv = /** @type {HTMLCanvasElement} */ (tex.image),
    x = ctx2d(cv),
    k = 1 / unit;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, w, h);
  x.setTransform(k, 0, 0, k, -left * k - px, -top * k - py);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  d3Marks(x);
  tex.needsUpdate = true;
  decal.material.map = tex;
  decal.position.set((left + (px + w / 2) * unit) * T3S, 0.02, (top + (py + h / 2) * unit) * T3S);
  decal.scale.set(w * unit * T3S, h * unit * T3S, 1);
}
/** What is drawn on the floor now. @param {CanvasRenderingContext2D} x */
function d3Marks(x) {
  raidDrawRings(x);
  const hv = R.pv && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => !u.dead && raidUnitMarks(x, u, hv));
  R.fx.forEach(f => {
    if (f.k === 'sweep') return raidDrawSweep(x, f);
    if (f.k === 'ring' && !underfoot(f)) ringMark(x, f);
  });
}
// The boss's bar, casts and lit fuses, over everything else. The message at the top would hide those
// behind it: they show just under it.
/** @typedef {{ x: number, y: number }} Pt */
/** @param {CanvasRenderingContext2D} x @param {[any, Pt, Pt][]} last monster, over its head, its keg */
function urgentMarks(x, last) {
  const at = byId('rcv').getBoundingClientRect(),
    said = R.msgT > 0 ? byId('rmsg').getBoundingClientRect() : null,
    clear = (/** @type {Pt} */ p, /** @type {number} */ up) =>
      said && p.x + 30 > said.left - at.left && p.x - 30 < said.right - at.left && p.y > 0
        ? { x: p.x, y: Math.max(p.y, said.bottom - at.top + up) }
        : p;
  for (const [g, p, keg] of last.sort((a, b) => a[1].y - b[1].y)) {
    if (g.boss && g.aggro) bossBar(x, g, clear(p, 6));
    trickMarks(x, g, clear(p, 26), keg);
  }
}
// Over the screen: health bars, the leader's mark, damage numbers, spells in flight, sparks
// and blood, and a vignette.
function d3Overlay(W, H) {
  have(D3);
  const cv = /** @type {HTMLCanvasElement} */ (byId('rcv')),
    dpr = window.devicePixelRatio || 1;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const x = ctx2d(cv),
    v = new THREE.Vector3(),
    cam = D3.cam,
    scr = (px, h, py) => {
      v.set(px * T3S, h, py * T3S).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 };
    };
  /** @type {any[]} */
  const shown = [];
  D3.scr = shown;
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const bar = (p, w, f, col) => {
    x.fillStyle = 'rgba(0,0,0,.7)';
    x.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 6);
    x.fillStyle = col;
    x.fillRect(p.x - w / 2, p.y, w * Math.max(0, f), 4);
  };
  if (R.mode === 'raid') {
    for (const camp of R.map.camps) {
      if (!d3Seen(camp)) continue;
      const foot = scr(camp.x + 52, 0, camp.y - 10);
      if (!foot.ok || foot.y < 0 || foot.y > H + 120 || foot.x < -80 || foot.x > W) continue;
      const tip = scr(camp.x + 52, 2.5, camp.y - 10);
      districtBanner(x, camp, foot.x, foot.y, rclamp((foot.y - tip.y) / 67, 0.65, 1.25));
    }
  }
  lootDraw(x, scr, 12 * (SET.ts || 1));
  nearMark('raid', x, scr, performance.now());
  bannersUp(x, scr);
  R.units.forEach(u => {
    const p = scr(u.x, 1.45, u.y);
    shown.push({ o: u, unit: 1, p, foot: scr(u.x, 0, u.y), mid: scr(u.x, 0.7, u.y) });
    if (u.dead || !p.ok) return;
    // A Shield Bubble: a faint sphere round the body (flickering out in its last second).
    if (u.bubT > 0) {
      const m = scr(u.x, 0.75, u.y),
        e = scr(u.x + 20, 0.75, u.y),
        r = Math.max(14, Math.abs(e.x - m.x) * 1.15),
        a = u.bubT < 1 ? 0.5 + 0.5 * Math.sin(R.t * 20) : 1,
        gr = x.createRadialGradient(m.x - r * 0.3, m.y - r * 0.35, r * 0.1, m.x, m.y, r);
      gr.addColorStop(0, `rgba(230,248,255,${0.22 * a})`);
      gr.addColorStop(0.7, `rgba(143,216,255,${0.1 * a})`);
      gr.addColorStop(1, `rgba(143,216,255,${0.32 * a})`);
      x.fillStyle = gr;
      x.strokeStyle = `rgba(200,238,255,${0.5 * a})`;
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(m.x, m.y, r, 0, 7);
      x.fill();
      x.stroke();
    }
    bar(p, 30, u.hp / u.max, u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a');
    const mid = scr(u.x, 0.7, u.y);
    woundMarks(x, u, { x: p.x - 15, y: p.y }, mid);
    buffMotes(x, u, mid);
    supportMarks(x, u, { x: p.x + 15, y: p.y });
    selfHealGlow(x, u, mid, 1.4);
    if (u.sh > 0) {
      x.fillStyle = '#9fc4ff';
      x.fillRect(p.x - 15, p.y - 4, 30 * Math.min(1, u.sh / u.max), 2);
    }
    if (u === R.lead) {
      x.fillStyle = '#ffd34d';
      x.beginPath();
      x.moveTo(p.x, p.y - 6);
      x.lineTo(p.x - 6, p.y - 14);
      x.lineTo(p.x + 6, p.y - 14);
      x.fill();
    }
    if (u.tag && u.tagT > 0) {
      x.font = `600 ${11 * (SET.ts || 1)}px system-ui, sans-serif`;
      x.fillStyle = '#ffe9a8';
      x.fillText(u.tag, p.x, p.y - 20);
    }
  });
  const crowd = crowded(),
    /** @type {[any, {x: number, y: number}, {x: number, y: number}][]} */
    last = [];
  R.gobs.forEach(g => {
    if (g.dead || g.breach || R.t < g.spawnAt || !d3Vis(g)) return;
    // How tall it stands: Quaternius' monsters ('q-' bodies: goblins, imps) are made half the
    // height of Kenney's.
    const t = monLook(g),
      tall = t.body?.startsWith('q-') ? 1.7 : 3.4,
      h = (t.wolf ? 0.9 : (t.s ?? 1) * tall) * (g.boss ? 1.5 : 1) + 0.2,
      p = scr(g.x, h, g.y);
    shown.push({ o: g, p, foot: scr(g.x, 0, g.y), mid: scr(g.x, h / 2, g.y) });
    if (!p.ok) return;
    const wide = g.boss ? 58 : 24;
    const hurt = g.aggro && g.hp < g.max;
    // What must be seen at once comes last, over the numbers.
    if (urgent(g) || g.boss) last.push([g, p, scr(g.x, 1.2, g.y - 6)]);
    else trickMarks(x, g, p, scr(g.x, 1.2, g.y - 6));
    x.globalAlpha = crowd && !urgent(g) && g !== R.lead?.order?.g ? 0.5 : 1;
    if (hurt && !g.boss) bar(p, wide, g.hp / g.max, '#d33');
    supportMarks(x, g, { x: p.x + wide / 2, y: p.y });
    x.globalAlpha = 1;
    woundMarks(x, g, hurt ? { x: p.x - wide / 2, y: p.y } : null, scr(g.x, h * 0.45, g.y));
    if (g.taunt > 0) {
      x.font = 'bold 14px sans-serif';
      x.fillStyle = '#ffb347';
      x.fillText('!', p.x, p.y - 10);
    }
  });
  // The guards of the opening's street, and the necromancer's dead: a friend's bar, not a monster's.
  for (const k of R.clones) {
    if (!k.guard && !k.minion) continue;
    const p = scr(k.x, 1.45, k.y);
    if (p.ok) bar(p, 26, k.hp / k.max, k.guard ? '#6fa8e8' : '#9dff9a');
  }
  // Spells in flight, slashes and claws, heals and puffs.
  R.fx.forEach(f => {
    if (f.k === 'arrow' || f.k === 'bolt' || f.k === 'beam') {
      const q = f.k === 'beam' ? 1 : 1 - f.t / (f.k === 'arrow' ? 0.18 : 0.22),
        hx = f.x + (f.x2 - f.x) * q,
        hy = f.y + (f.y2 - f.y) * q,
        a = scr(
          f.k === 'beam'
            ? f.x
            : hx - ((f.x2 - f.x) / (rdist({ x: f.x, y: f.y }, { x: f.x2, y: f.y2 }) || 1)) * 16,
          0.75,
          f.k === 'beam'
            ? f.y
            : hy - ((f.y2 - f.y) / (rdist({ x: f.x, y: f.y }, { x: f.x2, y: f.y2 }) || 1)) * 16,
        ),
        b = scr(f.k === 'beam' ? f.x2 : hx, 0.75, f.k === 'beam' ? f.y2 : hy);
      if (f.k === 'bolt') return boltMark(x, a, b, f.col);
      x.strokeStyle = f.k === 'beam' ? 'rgba(125,255,168,.75)' : '#efe4c8';
      x.lineWidth = 2.5;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.stroke();
    } else if (f.k === 'slash' || f.k === 'claw') {
      const p = scr(f.x, 0.7, f.y);
      if (f.k === 'slash') slashMark(x, p.x, p.y, f.a, f.t / 0.2, 1.2);
      else clawMark(x, p.x, p.y, f.t / 0.15, 1.1);
    } else if (f.k === 'heal') {
      const p = scr(f.x, 1.1, f.y);
      if (p.ok) drawHeal(x, p.x, p.y, f.t);
    } else if (f.k === 'ring') fallMarks(x, f, scr);
    else if (f.k === 'puff') {
      const p = scr(f.x, 0.2, f.y);
      dustPuff(x, p.x, p.y, f.t, 1.3);
    }
  });
  // Sparks and blood (js/fx.js), and the glint of each blow.
  fxDraw(x, q => scr(q.x, 0.55, q.y), 1.4);
  hitGlints(x, scr);
  const contract = contractTarget(R);
  if (contract) {
    const p = scr(contract.x, 0, contract.y);
    if (p.ok && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H + 70)
      contractBeacon(x, contract, p.x, p.y, R.t, Math.min(72, Math.max(20, p.y - 24)));
  }
  hitNumbers(x, t => scr(t.x, 1.3, t.y), 13 * (SET.ts || 1));
  if (last.length) urgentMarks(x, last);
  if (D3.sun) tfxVignette(x, 0, 0, W, H);
  else d3Mood(x, W, H, scr);
}
// The dark-RPG mood over a dungeon or the goblin town by night: a warm glow round torches and
// spells, a cool tint in the far distance and deep dark corners.
/** @param {CanvasRenderingContext2D} x @param {number} W @param {number} H @param {Function} scr */
function d3Mood(x, W, H, scr) {
  have(D3);
  const k = LIGHT.glow,
    glow = (/** @type {number} */ px, /** @type {number} */ py, h, r, col) => {
      const p = scr(px, h, py),
        e = scr(px + r, h, py);
      if (!p.ok) return;
      const rr = Math.max(8, Math.abs(e.x - p.x)),
        gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      gr.addColorStop(0, col.replace('A', String(k)));
      gr.addColorStop(1, col.replace('A', '0'));
      x.fillStyle = gr;
      x.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
    };
  if (k > 0) {
    x.globalCompositeOperation = 'lighter';
    (D3.lit || []).forEach(f => glow(f.x, f.y + 10, 1.1, 70, 'rgba(255,140,50,A)'));
    R.fx.forEach(f => {
      if (f.k === 'bolt' || f.k === 'beam')
        glow(f.x2, f.y2, 0.8, 34, f.k === 'beam' ? 'rgba(125,255,168,A)' : 'rgba(150,180,255,A)');
      else if (f.k === 'sweep') glow(f.x, f.y, 0.4, f.r, 'rgba(230,255,140,A)');
    });
    x.globalCompositeOperation = 'source-over';
  }
  const cv = x.canvas;
  x.drawImage(edges(cv.width, cv.height), 0, 0, W, H);
}
// Cool, darker distance at the top of the screen; deep corners all round. Always the same, so it is
// painted once, dot for dot, and only laid over the picture after that.
/** @type {HTMLCanvasElement | undefined} */
let edge;
function edges(/** @type {number} */ w, /** @type {number} */ h) {
  if (edge && edge.width === w && edge.height === h) return edge;
  edge = document.createElement('canvas');
  edge.width = w;
  edge.height = h;
  const x = ctx2d(edge),
    top = x.createLinearGradient(0, 0, 0, h * 0.45);
  top.addColorStop(0, 'rgba(14,20,48,.45)');
  top.addColorStop(1, 'rgba(14,20,48,0)');
  x.fillStyle = top;
  x.fillRect(0, 0, w, h * 0.45);
  const cx = w / 2,
    cy = h * 0.48,
    r = Math.hypot(w, h) / 2,
    v = x.createRadialGradient(cx, cy, r * 0.32, cx, cy, r);
  v.addColorStop(0, 'rgba(6,4,10,0)');
  v.addColorStop(1, 'rgba(6,4,10,.62)');
  x.fillStyle = v;
  x.fillRect(0, 0, w, h);
  return edge;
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
