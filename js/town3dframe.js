// The town in 3D, part 4 of 4 (js/town3d.js starts it): every frame, the camera, light,
// weather and figures move, and taps on the screen become town positions.
// ---------- every frame ----------
import { nearMark } from './nearby.js';
import { allC, have } from './core.js';
import { T3S, byId, ctx2d, fitCanvas } from './dom.js';
import { wxNow } from './weather.js';
import { EMOJI_FONT, rrect } from './interior.js';
import { TLAMPS, TTREES, TW } from './townwalk.js';
import { marketScene, tfxOn, tfxVignette } from './townfx.js';
import { T3, t3Fit, t3Verify } from './town3d.js';
import { t3Places } from './town3dbuild.js';
import { t3SyncMen } from './town3dfig.js';

export function t3Draw() {
  have(T3, 'the 3D view');
  const host = byId('townwalk'),
    W = host.clientWidth,
    H = host.clientHeight;
  if (!W || !H) return;
  t3Fit(W, H);
  const now = performance.now() / 1000,
    dt = Math.min(0.05, T3.clock ? now - T3.clock : 0);
  T3.clock = now;
  t3Places();
  t3SyncMen(dt);
  // The camera: high and tilted, a little behind your champion, easing after them. The panel
  // at the bottom pushes the view up so you stay in sight.
  const you = TW.you,
    pan = document.getElementById('tpan'),
    padB = pan && !pan.hidden ? pan.offsetHeight / H : 0,
    tx = you.x * T3S,
    tz = you.y * T3S + padB * 6,
    look = T3.look || (T3.look = new THREE.Vector3(tx, 0, tz)),
    k = Math.min(1, dt * 5),
    portrait = H > W;
  look.x += (tx - look.x) * k;
  look.z += (tz - look.z) * k;
  const dist = portrait ? 19 : 15;
  T3.cam.aspect = W / H;
  T3.cam.fov = portrait ? 36 : 30;
  T3.cam.position.set(look.x, look.y + dist * 0.82, look.z + dist * 0.57);
  T3.cam.lookAt(look);
  T3.cam.updateProjectionMatrix();
  t3Sky(look);
  t3Fade(you);
  // Banners wave; the portal swirls.
  const t = tfxOn() ? TW.t : 0,
    wind = TW.wind || 1;
  const hero = allC().find(c => c.hero);
  have(T3.banners);
  have(T3.portal);
  T3.banners.forEach((m, j) => {
    m.material.color.set((hero && hero.col) || '#b0403a');
    const p = m.geometry.attributes.position,
      b = m.userData.base;
    for (let i = 0; i < p.count; i++) {
      const x = b[i * 3] + 0.25;
      p.array[i * 3 + 2] = Math.sin(t * 4 * wind + x * 6 + j) * 0.06 * x * 2 * wind;
    }
    p.needsUpdate = true;
  });
  T3.portal.disc.rotation.z = -t * 0.8;
  T3.portal.plight.intensity = 5 + Math.sin(t * 2) * 1.5;
  T3.ren.render(T3.scene, T3.cam);
  t3Verify();
  t3Overlay(W, H);
}
// Light, sky and fog by the hour and the weather; lamps and windows after dark.
/** @type {{c?: import('three').Color, wet?: import('three').Color}} */
const SKY = {};
function t3Sky(look) {
  have(T3);
  const wq = wxNow(),
    ph = wq.phase,
    wet = ['rain', 'storm', 'snow', 'fog'].includes(wq.k),
    dark = { night: 1, dusk: 0.55, dawn: 0.4, day: 0 }[ph] || 0;
  T3.dark = dark;
  // One colour, set again each frame (not a new one every frame for the phone to clear away).
  const sky = (SKY.c = SKY.c || new THREE.Color()).set(
      ph === 'night' ? 0x141a30 : ph === 'dusk' ? 0x6a4a6a : ph === 'dawn' ? 0xc8a088 : 0x9fc0dc,
    ),
    sunCol =
      ph === 'night' ? 0x8aa0ff : ph === 'dusk' ? 0xff9a5a : ph === 'dawn' ? 0xffc89a : 0xffe6c0;
  if (wet) sky.lerp((SKY.wet = SKY.wet || new THREE.Color(0x7a8088)), ph === 'night' ? 0.15 : 0.55);
  T3.scene.background = sky;
  const fog = /** @type {import('three').Fog} */ (T3.scene.fog);
  fog.color = sky;
  fog.near = wq.k === 'fog' ? 8 : 24;
  fog.far = wq.k === 'fog' ? 30 : 58;
  T3.sun.color.set(sunCol);
  T3.sun.intensity = (ph === 'night' ? 0.55 : ph === 'day' ? 2.6 : 1.5) * (wet ? 0.55 : 1);
  T3.hemi.intensity = ph === 'night' ? 0.45 : wet ? 1.0 : 1.15;
  T3.hemi.color.set(ph === 'night' ? 0x4a5a9a : 0xdfe8ff);
  // The sun (or moon) sits up and to the left, so shadows fall down and to the right.
  T3.sun.position.set(
    look.x + (ph === 'dusk' ? 14 : -10),
    ph === 'dusk' || ph === 'dawn' ? 13 : 22,
    look.z + 6,
  );
  T3.sun.target.position.copy(look);
  // Lanterns, the nearest lamps' light, and lit windows.
  have(T3.lanternMat);
  T3.lanternMat.color.set(dark ? 0xffd08a : 0x8a7a5a);
  const near = TLAMPS.map(([x, y], i) => ({ i, d: Math.hypot(x * T3S - look.x, y * T3S - look.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, T3.lamps.length);
  const lamps = T3.lamps;
  near.forEach(({ i }, j) => {
    const [x, y] = TLAMPS[i],
      l = lamps[j],
      fl = (TW.flick && TW.flick[i]) || 1;
    l.position.set(x * T3S, 1.35, y * T3S);
    l.intensity = dark * 9 * fl;
  });
  T3.glows.forEach(m => (m.opacity = dark * (wet ? 1 : 0.95)));
  // Fireflies on clear nights.
  have(T3.flies);
  const fp = T3.flies.geometry.attributes.position,
    on = dark > 0.5 && !wet && tfxOn();
  T3.flies.visible = on;
  if (on) {
    const t = TW.t;
    TTREES.forEach(([tx, ty], i) => {
      for (let j = 0; j < 2; j++) {
        const p = i * 3.1 + j * 5.3,
          n = (i * 2 + j) * 3;
        fp.array[n] = (tx + Math.sin(t * 0.35 + p) * 50) * T3S;
        fp.array[n + 1] = 0.5 + Math.sin(t * 0.9 + p) * 0.3;
        fp.array[n + 2] = (ty + Math.cos(t * 0.3 + p * 1.7) * 40) * T3S;
      }
    });
    fp.needsUpdate = true;
  }
}
// Buildings and trees between the camera and your champion turn see-through, so you never
// lose sight of them.
function t3Fade(you) {
  have(T3);
  const fade = (g, hide) =>
    g.children.forEach(o => {
      if (!o.isMesh || !o.material || o.material.isMeshBasicMaterial) return;
      const want = hide ? 0.28 : 1;
      if (o.material.opacity === want) return;
      o.material.transparent = hide;
      o.material.opacity = want;
      o.material.needsUpdate = true;
    });
  (T3.builds ? T3.builds.children : []).forEach(g => {
    const q = g.userData.q;
    if (!q || q.empty) return;
    const hide =
      you.x > q.x - 20 && you.x < q.x + q.w + 20 && you.y < q.y + q.h / 2 && you.y > q.y - 170;
    fade(g, hide);
  });
}
// Names, speech bubbles, the tap marker, rain and a soft vignette, drawn over the 3D view.
function t3Overlay(W, H) {
  const cv = document.getElementById('tcv');
  if (!cv) return;
  have(T3);
  const dpr = window.devicePixelRatio || 1;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const g = ctx2d(cv),
    v = new THREE.Vector3(),
    cam = T3.cam,
    scr = (x, y, z) => {
      v.set(x, y, z).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 };
    };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  /** @type {any[]} */
  const shown = [];
  T3.scr = shown;
  marketScene(g, (x, h, z) => scr(x * T3S, h * T3S, z * T3S));
  TW.men.forEach(m => {
    const p = scr(m.x * T3S, 1.25, m.y * T3S);
    if (!p.ok || p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return;
    shown.push({ m, ...p, foot: scr(m.x * T3S, 0, m.y * T3S) });
    g.font = '600 10px system-ui, sans-serif';
    const label = (m.c.hero ? m.c.crest + ' ' : '') + m.c.name;
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 3;
    g.strokeText(label, p.x, p.y - 8);
    g.fillStyle = m.mine ? '#ffe9a8' : '#fff';
    g.fillText(label, p.x, p.y - 8);
    if (m.say) {
      const a = Math.min(1, Math.max(0, (2.5 - m.say.t) / 0.15)),
        s = 0.6 + 0.4 * a;
      g.save();
      g.translate(p.x + 18, p.y - 30);
      g.scale(s, s);
      g.fillStyle = 'rgba(255,250,238,.95)';
      g.strokeStyle = 'rgba(60,40,20,.45)';
      g.lineWidth = 1.2;
      rrect(g, -14, -12, 28, 22, 9);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-8, 9);
      g.lineTo(-13, 16);
      g.lineTo(-2, 9);
      g.closePath();
      g.fill();
      g.font = '15px ' + EMOJI_FONT;
      g.fillStyle = '#000';
      g.fillText(m.say.s, 0, -1);
      g.restore();
    }
  });
  // Empty plots are labelled, so you can find room to build.
  TW.places.forEach(q => {
    if (!q.empty) return;
    const p = scr((q.x + q.w / 2) * T3S, 0.1, (q.y + q.h / 2) * T3S);
    if (!p.ok) return;
    g.font = '600 12px system-ui, sans-serif';
    g.fillStyle = 'rgba(255,245,220,.75)';
    g.strokeStyle = 'rgba(40,30,20,.5)';
    g.lineWidth = 3;
    g.strokeText('Empty plot', p.x, p.y);
    g.fillText('Empty plot', p.x, p.y);
  });
  // What is near you, lit up with its name (js/nearby.js).
  nearMark('town', g, (x, h, y) => scr(x * T3S, h, y * T3S), performance.now());
  if (TW.tap && TW.tap.t > 0) {
    const p = scr(TW.tap.x * T3S, 0, TW.tap.y * T3S),
      k = TW.tap.t * 2;
    g.strokeStyle = `rgba(255,211,77,${k})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(p.x, p.y, 18 - (1 - k) * 8, (18 - (1 - k) * 8) * 0.5, 0, 0, 7);
    g.stroke();
  }
  const wq = wxNow();
  if (['rain', 'storm', 'snow'].includes(wq.k) && tfxOn()) {
    const n = wq.k === 'storm' ? 160 : 100,
      snow = wq.k === 'snow';
    g.strokeStyle = 'rgba(200,215,255,.45)';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.3 + TW.t * (snow ? 20 : 80)) % W,
        sy = (i * 53.7 + TW.t * (snow ? 50 : 600)) % H;
      g.beginPath();
      if (snow) {
        g.arc(sx, sy, 1.6, 0, 7);
        g.fill();
      } else {
        g.moveTo(sx, sy);
        g.lineTo(sx - 4, sy + 14);
        g.stroke();
      }
    }
  }
  tfxVignette(g, 0, 0, W, H);
}
// A tap on the screen as a town position: on a champion, a building, or the ground.
export function t3Pick(px, py) {
  have(T3);
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight;
  const who = (T3.scr || [])
    .filter(s => !s.m.mine)
    .map(s => ({
      s,
      d: Math.min(
        Math.hypot(s.x - px, s.y - py - 10),
        Math.hypot(s.foot.x - px, s.foot.y - py - 12),
      ),
    }))
    .sort((a, b) => a.d - b.d)[0];
  if (who && who.d < 26) return { x: who.s.m.x, y: who.s.m.y };
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), T3.cam);
  const hit =
    T3.builds &&
    ray.intersectObjects(T3.builds.children, true).find(h => h.object instanceof THREE.Mesh);
  if (hit) {
    let o = /** @type {import('three').Object3D | null} */ (hit.object);
    while (o && !o.userData.q) o = o.parent;
    if (o) {
      const q = o.userData.q;
      return { x: q.x + q.w / 2, y: q.y + q.h / 2 };
    }
  }
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}
