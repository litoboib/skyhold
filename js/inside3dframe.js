// Building interiors in 3D, part 2 of 2 (js/inside3d.js starts it): every frame, the camera,
// light and people move, and taps on the screen become room positions.
// ---------- every frame ----------
import { t } from './text.js';
import { nearMark } from './nearby.js';
import { have } from './core.js';
import { T3S, byId, ctx2d, fitCanvas } from './dom.js';
import { wxNow } from './weather.js';
import { RCOL } from './raid.js';
import { EMOJI_FONT } from './interiordraw.js';
import { IH, IW, propUse } from './interiorroom.js';
import { IN, inFree } from './interior.js';
import { T3, t3Verify } from './town3d.js';
import { CAM3, camAim, camBody, camDist, camSouth, t3Fit } from './town3dcam.js';
import { t3Free } from './town3dfree.js';
import { outfitKey } from './regalia.js';
import { townMotion, t3Man } from './town3dfig.js';
import { tfxOn } from './townfx.js';
import { I3, I3BACK, I3H, i3Build, i3Furnish, i3Sig } from './inside3d.js';

export function i3Draw() {
  have(T3);
  if (!I3 || I3.IN !== IN) i3Build();
  have(I3);
  if (I3.sig !== i3Sig()) i3Furnish();
  const wrap = /** @type {HTMLElement} */ (document.querySelector('#inside .iwrap')),
    cv = T3.ren.domElement,
    W = wrap.clientWidth,
    H = wrap.clientHeight;
  if (cv.parentNode !== wrap) wrap.prepend(cv);
  t3Fit(W, H);
  const now = performance.now() / 1000,
    dt = Math.min(0.05, I3.clock ? now - I3.clock : 0);
  I3.clock = now;
  // Fit the whole room between the title bar and the panel below.
  const { bot, right } = inFree(W);
  i3Fit(W, H, 56, bot, right);
  i3Follow(dt, W, H, 56, bot, right);
  // Fires flicker, the orb and rune circle pulse, windows follow the time of day.
  const t = now;
  I3.flames.forEach((f, i) => {
    const u = f.userData.flame,
      k = 1 + Math.sin(t * 13 + i * 2.3) * 0.08 + Math.sin(t * 7.1 + i) * 0.06;
    f.scale.set(u.s * 0.66 * k, u.s * k, 1);
    f.position.y = u.y + (k - 1) * u.s * 0.3;
  });
  I3.lights.forEach(
    (l, i) =>
      (l.intensity =
        l.userData.base * (0.85 + Math.sin(t * 9 + i * 1.7) * 0.1 + Math.sin(t * 23 + i) * 0.05)),
  );
  if (I3.orb) I3.orb.material.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.3;
  if (I3.rune) {
    I3.rune.rotation.z = t * 0.3;
    I3.rune.material.emissiveIntensity = 0.7 + Math.sin(t * 1.5) * 0.3;
  }
  const ph = typeof wxNow === 'function' ? wxNow().phase : 'day',
    night = ph === 'night' ? 1 : ph === 'dusk' || ph === 'dawn' ? 0.5 : 0;
  have(I3.glass);
  have(I3.hemi);
  have(I3.sun);
  have(I3.grid);
  have(I3.outlines);
  have(I3.selRing);
  I3.glass.emissive.set(night > 0.7 ? 0x2a3a6a : night ? 0xffa860 : 0xffe2a8);
  I3.hemi.intensity = 1.5 - night * 0.6;
  I3.sun.intensity = 1.5 - night * 0.9;
  I3.sun.color.set(night > 0.7 ? 0x8a9ad0 : 0xffe8c8);
  // Build mode: the grid, and the piece being moved picked out.
  I3.grid.visible = !!IN.build;
  I3.outlines.forEach(l => l.material.color.set(l.userData.d === IN.bsel ? 0xffffff : 0xffd34d));
  i3Men(dt);
  // The gold ring under the selected piece of furniture.
  const sq = IN.sel && IN.sel.q;
  I3.selRing.visible = !!sq && !IN.build;
  if (sq) {
    I3.selRing.position.set((sq.x + sq.w / 2) * T3S, 0.03, (sq.y + sq.h / 2) * T3S);
    I3.selRing.scale.set((sq.w * T3S) / 1.6 + 0.2, (sq.h * T3S) / 1.6 + 0.2, 1);
    I3.selRing.material.opacity = tfxOn() ? 0.6 + Math.sin(t * 5) * 0.3 : 0.75;
  }
  T3.ren.render(I3.scene, I3.cam);
  t3Verify();
  i3Overlay(W, H);
}
// Camera placement: tilted like the town, far enough back that the room fits the free part of
// the screen, and shifted so the room sits in the middle of it.
function i3Fit(W, H, top, bot, right) {
  have(I3);
  const key = [W, H, top, bot, right].join(',');
  if (I3.fit === key) return;
  I3.fit = key;
  const cam = I3.cam,
    cx = (IW / 2) * T3S,
    cz = ((IH + 40) / 2) * T3S,
    pts = [
      [0, 0, I3BACK],
      [IW * T3S, 0, I3BACK],
      [0, I3H, I3BACK],
      [IW * T3S, I3H, I3BACK],
      [0, 0, IH * T3S + 0.3],
      [IW * T3S, 0, IH * T3S + 0.3],
    ].map(p => new THREE.Vector3(...p)),
    room = H - top - bot;
  camAim(cam, W, H, { x: 0, y: 0, z: 0 }); // (how wide the game's camera sees)
  cam.clearViewOffset();
  const place = dist => {
    cam.position.set(cx, dist * Math.sin(CAM3.pitch), cz + dist * Math.cos(CAM3.pitch));
    cam.lookAt(cx, 0, cz);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    let x0 = 1,
      x1 = -1,
      y0 = 1,
      y1 = -1;
    pts.forEach(p => {
      const v = p.clone().project(cam);
      x0 = Math.min(x0, v.x);
      x1 = Math.max(x1, v.x);
      y0 = Math.min(y0, v.y);
      y1 = Math.max(y1, v.y);
    });
    return { x0, x1, y0, y1 };
  };
  // Grow the distance until the room's width and height fit, with a small margin.
  let dist = 8,
    b = place(dist);
  for (let i = 0; i < 60; i++) {
    const wpx = ((b.x1 - b.x0) / 2) * W,
      hpx = ((b.y1 - b.y0) / 2) * H;
    if (wpx <= (W - right) * 0.96 && hpx <= room * 0.98) break;
    dist *= 1.04;
    b = place(dist);
  }
  // Centre it in the free band between the bars.
  const mid = ((1 - (b.y0 + b.y1) / 2) / 2) * H,
    want = top + room / 2;
  I3.rise = mid - want;
  I3.dist = dist;
}
// Each frame: the game's own camera on you as you walk about the room (js/town3dcam.js), in the
// middle of the part of the screen that is free. The whole room while building, and as you come in,
// until you take a step: on a low screen little but the floor by the door would show.
function i3Follow(dt, W, H, top, bot, right) {
  have(I3);
  have(I3.dist); // set by i3Fit, just before
  const cam = I3.cam,
    you = IN.you,
    wide = IW * T3S,
    deep = IH * T3S,
    // Not so far to a side or to the front that much of what lies outside the room shows.
    side = Math.max(0, wide / 2 + 0.6 - ((CAM3.span / 2) * (W - right)) / Math.min(W, H)),
    clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) =>
      Math.max(lo, Math.min(hi, v)),
    from = (I3.from ||= you ? { x: you.x, y: you.y } : { x: 0, y: 0 }),
    stood = !I3.walked && !!you && Math.hypot(you.x - from.x, you.y - from.y) < 6,
    to =
      IN.build || stood
        ? { x: wide / 2, z: ((IH + 40) / 2) * T3S, d: I3.dist, rise: I3.rise || 0 }
        : {
            x: wide / 2 + clamp((you ? you.x * T3S : wide / 2) - wide / 2, -side, side),
            z: clamp(
              (you ? you.y * T3S : deep / 2) - camBody(),
              I3BACK + 1.5,
              Math.max(I3BACK + 1.5, deep + 0.6 - camSouth(W, H)),
            ),
            d: camDist(),
            rise: (bot - top) / 2,
          },
    k = I3.look ? Math.min(1, dt * 4) : 1,
    look = (I3.look ||= { ...to });
  if (!stood) I3.walked = true;
  look.x += (to.x - look.x) * k;
  look.z += (to.z - look.z) * k;
  look.d += (to.d - look.d) * k;
  look.rise += (to.rise - look.rise) * k;
  cam.position.set(look.x, look.d * Math.sin(CAM3.pitch), look.z + look.d * Math.cos(CAM3.pitch));
  cam.lookAt(look.x, 0, look.z);
  cam.setViewOffset(W, H, right / 2, look.rise, W, H);
  cam.updateMatrixWorld();
}
// Everyone in the room, animated, facing the way they walk; rings under you and whoever you
// have picked.
function i3Men(dt) {
  have(I3);
  const view = I3;
  const seen = new Set();
  IN.men.forEach(m => {
    seen.add(m);
    let f = view.men.get(m);
    // (They have put on something else, or the model of what they wear has come.)
    if (f && m.c && RCOL[m.c.role] && f.outfit !== outfitKey(m.c)) {
      view.scene.remove(f.g);
      t3Free(f.g);
      f = null;
    }
    if (!f) {
      const c = m.c || { name: 'Visitor', role: 'support' };
      f = t3Man({ ...m, c: RCOL[c.role] ? c : { ...c, role: Object.keys(RCOL)[0] } }, view.scene);
      f.c = m.c;
      f.px = m.x;
      f.py = m.y;
      f.yaw = 0;
      view.men.set(m, f);
    }
    const dx = m.x - f.px,
      dy = m.y - f.py;
    f.px = m.x;
    f.py = m.y;
    if (Math.hypot(dx, dy) > 0.01) f.yaw = Math.atan2(dx, dy);
    else if (IN.sel && IN.sel.m === m && IN.you) f.yaw = Math.atan2(IN.you.x - m.x, IN.you.y - m.y);
    else if (m.mine && IN.sel && IN.sel.m) f.yaw = Math.atan2(IN.sel.m.x - m.x, IN.sel.m.y - m.y);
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
    townMotion(f, m, IN.t, dt, true);
    const sel = IN.sel && IN.sel.m === m;
    f.ring.material.color.set(
      m.mine ? '#ffd34d' : sel ? '#ffffff' : m.c ? RCOL[m.c.role] : '#c9bda8',
    );
    f.ring.material.opacity = m.mine || sel ? 0.95 : 0.45;
  });
  view.men.forEach((f, m) => {
    if (seen.has(m)) return;
    view.scene.remove(f.g);
    t3Free(f.g);
    view.men.delete(m);
  });
}
// Names, speech, piece icons and the tap ripple, on the 2D canvas over the view.
function i3Overlay(W, H) {
  have(I3);
  const cv = /** @type {HTMLCanvasElement} */ (byId('icv')),
    dpr = window.devicePixelRatio || 1;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const g = ctx2d(cv),
    v = new THREE.Vector3(),
    cam = I3.cam,
    scr = (x, y, z) => {
      v.set(x, y, z).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
    };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // A small icon over each piece, so what it is reads at a glance.
  IN.room.props.forEach(q => {
    const ic = q.e || q.icon;
    if (!ic || !propUse(q)) return;
    const p = scr((q.x + q.w / 2) * T3S, 0.95, (q.y + q.h / 2) * T3S),
      on = IN.sel && IN.sel.q === q;
    g.globalAlpha = on ? 1 : 0.7;
    g.font = (on ? 20 : 13) + 'px ' + EMOJI_FONT;
    g.fillText(ic, p.x, p.y);
  });
  g.globalAlpha = 1;
  /** @type {any[]} */
  const shown = [];
  I3.scr = shown;
  IN.men.forEach(m => {
    const head = scr(m.x * T3S, 1.2, m.y * T3S),
      foot = scr(m.x * T3S, 0, m.y * T3S);
    shown.push({ m, head, foot });
    const nm = m.c ? m.c.name : t('in.you');
    // Keep labels readable at a busy table.
    let labelY = head.y - 6;
    while (
      shown.some(
        other =>
          other.m !== m &&
          Math.abs(other.head.x - head.x) < 54 &&
          Math.abs(other.labelY - labelY) < 14,
      )
    )
      labelY -= 14;
    shown[shown.length - 1].labelY = labelY;
    g.font = '600 11px system-ui, sans-serif';
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 3;
    g.fillStyle = m.mine ? '#ffd34d' : '#fff';
    g.strokeText(nm, head.x, labelY);
    g.fillText(nm, head.x, labelY);
    if (m.say) {
      g.font = '18px ' + EMOJI_FONT;
      g.fillText(m.say.s, head.x + 18, head.y - 20);
    }
  });
  nearMark('inside', g, (x, h, y) => scr(x * T3S, h, y * T3S), performance.now());
  if (IN.tap && IN.tap.t > 0) {
    const c = scr(IN.tap.x * T3S, 0, IN.tap.y * T3S),
      e = scr(IN.tap.x * T3S + 0.4, 0, IN.tap.y * T3S),
      r = Math.max(6, Math.hypot(e.x - c.x, e.y - c.y)) * (1.1 - IN.tap.t);
    g.strokeStyle = `rgba(255,211,77,${IN.tap.t * 2})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(c.x, c.y, r, r * 0.6, 0, 0, 7);
    g.stroke();
  }
  // A soft vignette.
  const vg = g.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.4,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = vg;
  g.fillRect(0, 0, W, H);
}
// A tap on the screen as a room point: a person (feet to head), then furniture, then the floor.
export function i3Pick(px, py) {
  if (!I3) return null;
  if (!IN.build) {
    const seg = (a, b) => {
        const vx = b.x - a.x,
          vy = b.y - a.y,
          t = Math.max(
            0,
            Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)),
          );
        return Math.hypot(a.x + vx * t - px, a.y + vy * t - py);
      },
      near = (I3.scr || [])
        .filter(s => s.m !== IN.you)
        .map(s => ({ s, d: seg(s.foot, s.head) }))
        .filter(a => a.d < 24)
        .sort((a, b) => a.d - b.d)[0];
    if (near) return { x: near.s.m.x, y: near.s.m.y };
  }
  have(T3);
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight,
    ray = new THREE.Raycaster();
  // The view is shifted with a view offset, which the ray must follow.
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), I3.cam);
  const hits = ray.intersectObjects(I3.pieces || [], true);
  for (const h of hits) {
    let o = /** @type {import('three').Object3D | null} */ (h.object);
    while (o && !o.userData.q) o = o.parent;
    const q = o && o.userData.q;
    if (!q || (IN.build && !q.decor) || (IN.build && IN.pick) || !propUse(q)) continue;
    return { x: q.x + q.w / 2, y: q.y + q.h / 2 };
  }
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}
