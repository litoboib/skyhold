// Dungeons in 3D, part 3 of 3 (js/delve3d.js starts it): every frame, the camera, fog of war,
// figures and torches move, and taps on the screen become dungeon positions.
// ---------- every frame ----------
import { T3S, byId, ctx2d, have } from './core.js';
import { monLook } from './combat.js';
import { R, rclamp, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidDrawRings } from './raidcontrol.js';
import { raidUnitMarks } from './raiddraw.js';
import { DCELL, delveSeen } from './delve.js';
import { fxJolt, fxTick } from './fx.js';
import { tfxVignette } from './townfx.js';
import { T3, gfxDpr, t3Verify } from './town3d.js';
import { D3, d3Build, d3FogUpdate, d3Seen, d3Vis } from './delve3d.js';
import { d3Figures } from './delve3dfig.js';

export function d3Draw() {
  have(T3);
  if (!D3 || D3.R !== R) d3Build();
  have(D3);
  const view = D3;
  const wrap = /** @type {HTMLElement} */ (document.querySelector('#raid .rwrap')),
    cv = T3.ren.domElement,
    W = wrap.clientWidth,
    H = wrap.clientHeight,
    dpr = gfxDpr();
  if (cv.parentNode !== wrap) wrap.prepend(cv);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    T3.ren.setPixelRatio(dpr);
    T3.ren.setSize(W, H, false);
  }
  const now = performance.now() / 1000,
    dt = Math.min(0.05, view.clock ? now - view.clock : 0),
    gdt = dt * (R.speed || 0);
  view.clock = now;
  fxTick(dt);
  // The camera follows the leader (or the party), high and tilted; with a champion's panel
  // open it looks a little further down, keeping the party above the panel.
  // A finger dragged over the map looks around (R.look, an offset from the party; raidLook).
  const al = R.lead && !R.lead.dead ? [R.lead] : raidAlive().length ? raidAlive() : R.units,
    fx = (al.reduce((a, u) => a + u.x, 0) / al.length) * T3S,
    fz = (al.reduce((a, u) => a + u.y, 0) / al.length) * T3S + (R.sel ? 4.4 : 1.4),
    mapW = (R.map.rooms ? R.map.cols * DCELL : R.map.w) * T3S,
    portrait = H > W,
    dist = portrait ? 17 : 13.5,
    // Not so far south that the bottom of the screen shows the void past the map's edge (with
    // a champion's panel open the panel and party bars cover the bottom, so a little more).
    south =
      (R.map.rooms ? R.map.rows * DCELL : R.map.h) * T3S -
      (portrait ? 5.6 : 4.4) +
      (R.sel ? (portrait ? 4 : 2.5) : 1),
    bx = rclamp(fx, 0, mapW),
    bz = rclamp(fz, 0, south),
    tx = rclamp(bx + R.look.x * T3S, 0, mapW),
    tz = rclamp(bz + R.look.y * T3S, 0, south),
    look = view.look || (view.look = new THREE.Vector3(tx, 0, tz)),
    k = R.lookDrag ? 1 : Math.min(1, dt * 4),
    j = fxJolt();
  // Looking past the map's edge stops at the edge.
  R.look.x = (tx - bx) / T3S;
  R.look.y = (tz - bz) / T3S;
  look.x += (tx - look.x) * k;
  look.z += (tz - look.z) * k;
  const cam = view.cam;
  cam.aspect = W / H;
  cam.fov = portrait ? 38 : 32;
  cam.position.set(look.x + j.x * T3S, dist * 0.84, look.z + dist * 0.54 + j.y * T3S);
  cam.lookAt(look.x + j.x * T3S, 0, look.z + j.y * T3S);
  cam.updateProjectionMatrix();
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
  view.lamp.intensity = 12 * fl;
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
      o.g.visible = on;
      if (on) {
        const s = 1 + Math.sin(R.t * 11 + f.p) * 0.08 + Math.sin(R.t * 23 + f.p) * 0.04;
        o.s.scale.y = (view.town ? 0.9 : 0.5) * s;
      }
      return on;
    })
    .map(o => ({ o, d: Math.hypot(o.f.x * T3S - lx, o.f.y * T3S - lz) }))
    .sort((a, b) => a.d - b.d);
  view.lights.forEach((l, i) => {
    const o = lit[i] && lit[i].o;
    if (!o) return (l.intensity = 0);
    l.position.set(o.f.x * T3S, view.town ? 0.6 : 1.1, o.f.y * T3S + (view.town ? 0 : 0.35));
    l.intensity = (view.town ? 9 : 7) * (1 + Math.sin(R.t * 9 + o.f.p) * 0.08);
  });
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
    l.intensity = 5;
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
  d3Decal(look);
  T3.ren.render(view.scene, cam);
  t3Verify();
  d3Overlay(W, H);
}
// The floor canvas: ability ranges, champions' orders and marks, where the party is headed, and
// rings from taps and spells, painted in level coordinates over the area in view.
function d3Decal(look) {
  have(D3);
  have(D3.decalCv);
  have(D3.decal);
  const size = 1100,
    cx = look.x / T3S,
    cz = look.z / T3S - 160,
    cv = D3.decalCv,
    decal = D3.decal,
    x = ctx2d(cv),
    k = cv.width / size;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, cv.width, cv.height);
  x.setTransform(k, 0, 0, k, (size / 2 - cx) * k, (size / 2 - cz) * k);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  raidDrawRings(x);
  const hv = R.sel && R.pv && R.pv.u === R.sel && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => !u.dead && raidUnitMarks(x, u, hv));
  if (R.dest) {
    const { x: tx, y: ty } = R.dest;
    x.strokeStyle = 'rgba(255,233,168,.9)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(tx, ty, 10 + Math.sin(R.t * 4) * 2, 0, 7);
    x.stroke();
    x.fillStyle = 'rgba(255,233,168,.9)';
    x.beginPath();
    x.arc(tx, ty, 3, 0, 7);
    x.fill();
  }
  R.fx.forEach(f => {
    if (f.k !== 'ring') return;
    x.strokeStyle = f.col;
    x.globalAlpha = Math.min(1, f.t * 2);
    x.lineWidth = 3;
    x.beginPath();
    x.arc(f.x, f.y, f.r * (1.2 - f.t), 0, 7);
    x.stroke();
    x.globalAlpha = 1;
  });
  have(decal.material.map);
  decal.material.map.needsUpdate = true;
  decal.position.set(cx * T3S, 0.02, cz * T3S);
  decal.scale.set(size * T3S, size * T3S, 1);
}
// The glow over a champion with a heal-over-time spell on them: a leaf in green and gold light,
// its dark parts see-through.
const RENEW = new Image();
RENEW.src = 'assets/fx-renew.webp';
// Over the screen: heal-over-time glows, health bars, the leader's mark, damage numbers, spells in flight, sparks
// and blood, the rally glow and a vignette.
function d3Overlay(W, H) {
  have(D3);
  const cv = /** @type {HTMLCanvasElement} */ (byId('rcv')),
    dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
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
  R.units.forEach(u => {
    const p = scr(u.x, 1.45, u.y);
    shown.push({ o: u, unit: 1, p, foot: scr(u.x, 0, u.y), mid: scr(u.x, 0.7, u.y) });
    if (u.dead || !p.ok) return;
    const hots = u.hots || [];
    if (hots.length && RENEW.complete && RENEW.naturalWidth) {
      // It breathes slowly, and fades over the last two seconds of the spell.
      const m = scr(u.x, 0.75, u.y),
        left = Math.max(...hots.map(h => h.left)),
        s = (34 + Math.sin(R.t * 3) * 3) * Math.min(1.3, Math.abs(p.y - m.y) / 30);
      x.save();
      x.globalAlpha = Math.min(1, left / 2) * (0.75 + Math.sin(R.t * 3) * 0.15);
      x.drawImage(RENEW, m.x - s * 0.44, m.y - s * 0.6, s * 0.875, s);
      x.restore();
    }
    bar(p, 30, u.hp / u.max, u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a');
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
      x.font = '600 10px system-ui, sans-serif';
      x.fillStyle = '#ffe9a8';
      x.fillText(u.tag, p.x, p.y - 20);
    }
  });
  R.gobs.forEach(g => {
    if (g.dead || g.breach || R.t < g.spawnAt || !d3Vis(g)) return;
    const t = monLook(g),
      h = (t.wolf ? 0.9 : (t.s ?? 1) * 3.4) * (g.boss ? 1.5 : 1) + 0.2,
      p = scr(g.x, h, g.y);
    shown.push({ o: g, p, foot: scr(g.x, 0, g.y), mid: scr(g.x, h / 2, g.y) });
    if (!p.ok) return;
    if (g.aggro && g.hp < g.max) bar(p, g.boss ? 40 : 24, g.hp / g.max, '#d33');
    if (g.taunt > 0) {
      x.font = 'bold 14px sans-serif';
      x.fillStyle = '#ffb347';
      x.fillText('!', p.x, p.y - 10);
    }
  });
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
      x.strokeStyle =
        f.k === 'beam' ? 'rgba(125,255,168,.75)' : f.k === 'arrow' ? '#efe4c8' : f.col;
      x.lineWidth = f.k === 'bolt' ? 5 : 2.5;
      x.lineCap = 'round';
      if (f.k === 'bolt') {
        x.shadowColor = f.col;
        x.shadowBlur = 12;
      }
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.stroke();
      x.shadowBlur = 0;
    } else if (f.k === 'slash' || f.k === 'claw') {
      const p = scr(f.x, 0.6, f.y);
      x.strokeStyle = f.k === 'slash' ? 'rgba(255,255,255,.9)' : 'rgba(255,90,70,.85)';
      x.lineWidth = f.k === 'slash' ? 3 : 2;
      if (f.k === 'slash') {
        x.beginPath();
        x.ellipse(p.x, p.y, 20, 12, 0, f.a - 1, f.a + 1);
        x.stroke();
      } else
        for (let i = -1; i <= 1; i++) {
          x.beginPath();
          x.moveTo(p.x - 9 + i * 5, p.y - 9);
          x.lineTo(p.x + 5 + i * 5, p.y + 7);
          x.stroke();
        }
    } else if (f.k === 'heal') {
      const p = scr(f.x, 1.1, f.y);
      x.fillStyle = 'rgba(125,255,168,.9)';
      x.font = 'bold 14px sans-serif';
      x.fillText('+', p.x - 9, p.y - (0.6 - f.t) * 26);
      x.fillText('+', p.x + 9, p.y + 6 - (0.6 - f.t) * 32);
    } else if (f.k === 'puff') {
      const p = scr(f.x, 0.4, f.y);
      x.fillStyle = `rgba(200,200,190,${f.t * 0.8})`;
      x.beginPath();
      x.arc(p.x, p.y, 24 * (1 - f.t), 0, 7);
      x.fill();
    }
  });
  // Sparks and blood (js/fx.js).
  (R.parts || []).forEach(q => {
    const p = scr(q.x, 0.55, q.y);
    x.globalAlpha = Math.max(0, 1 - q.t / q.life);
    x.fillStyle = q.c;
    x.fillRect(p.x - q.s * 0.7, p.y - q.s * 0.7, q.s * 1.4, q.s * 1.4);
  });
  x.globalAlpha = 1;
  // Damage numbers; crits pop in large.
  R.txt.forEach(t => {
    const p = scr(t.x, 1.3, t.y);
    x.font = t.big
      ? `900 ${Math.round(17 + Math.max(0, t.t - 0.6) * 34)}px sans-serif`
      : 'bold 13px sans-serif';
    x.globalAlpha = Math.min(1, t.t * 2);
    x.fillStyle = '#000';
    x.fillText(t.s, p.x + 1, p.y + 1);
    x.fillStyle = t.col;
    x.fillText(t.s, p.x, p.y);
  });
  x.globalAlpha = 1;
  if (Object.values(R.buff).some(b => b > 0)) {
    x.fillStyle = 'rgba(255,211,77,.07)';
    x.fillRect(0, 0, W, H);
  }
  tfxVignette(x, 0, 0, W, H);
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
