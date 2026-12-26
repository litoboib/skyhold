// The five who answer the call (js/openingview.js), as 3D figures side by side in the portal's
// light; the companions to choose from stand there too. A small scene of its own, drawn by the
// town's renderer while no town and no battle is. Beside it: a model of the town's by its name
// (townModel) and a figure's cheer (cheer), which the arrival and the street use as well.
import { have } from './core.js';
import { SET } from './settings.js';
import { turnShown } from './dom.js';
import { T3, t3Ensure, t3Safe } from './town3d.js';
import { t3Fit } from './town3dcam.js';
import { gfxLight, gfxSkip } from './town3dgfx.js';
import { t3Free } from './town3dfree.js';
import { t3Man, t3Pace, t3Stale } from './town3dfig.js';
import { takeFile, townUrl } from './square3dbuild.js';
import { portal } from './square3dportal.js';
import { cobbleStones, cobbles, solid } from './square3dground.js';
import { squeeze } from './squeeze3d.js';

/** Sizes, in 3D units (a champion stands 1.3 tall). */
const STAGE = {
  fov: 24,
  eye: 1.15, // how high the camera stands
  tall: 1.62, // what the free part of the screen's height shows, from the feet up
  room: 0.74, // the least width for each figure
  step: 0.55, // how far the picked one comes forward
  ring: 0.43, // from the middle of the circle round their feet to its edge
};
/** @type {any} */
let on = null;

/** One of the town's own models, lit like the town, or null where there is none. */
export async function townModel(/** @type {string} */ name) {
  const url = townUrl(name);
  if (!url) return null;
  try {
    const loader = new THREE.GLTFLoader();
    loader.setMeshoptDecoder(THREE.MeshoptDecoder);
    loader.register((/** @type {any} */ p) => {
      p.textureLoader = new THREE.TextureLoader(p.options.manager);
      return { name: 'skyhold_image_textures' };
    });
    const g = await loader.parseAsync(await takeFile('town-' + name, url, () => 0), '');
    g.scene.traverse((/** @type {any} */ o) => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshLambertMaterial({ map: squeeze(o.material.map) });
      o.castShadow = o.receiveShadow = true;
    });
    return g.scene;
  } catch (e) {
    console.warn('Town model ' + name + ' failed to load:', e);
    return null;
  }
}

/**
 * Raises a figure's arms over its idle, up to amount (0 to 1), waving with time t, and lets it hop.
 * Called after its mixer has moved; the bones go back before the next time (uncheer).
 * @param {any} f @param {number} t @param {number} amount
 */
export function cheer(f, t, amount) {
  const o = f.o,
    turn = new THREE.Quaternion(),
    axis = new THREE.Vector3();
  f.bent = [];
  o.position.y = Math.abs(Math.sin(t * 5)) * 0.09 * amount;
  o.updateMatrixWorld(true);
  for (const [name, side] of /** @type {[string, number][]} */ ([
    ['upperarm_l', 1],
    ['upperarm_r', -1],
  ])) {
    const b = o.getObjectByName(name);
    if (!b) continue;
    f.bent.push([b, b.quaternion.clone()]);
    // Out to the side and up, about the way the figure faces.
    axis
      .set(0, 0, 1)
      .applyQuaternion(o.getWorldQuaternion(turn))
      .applyQuaternion(b.getWorldQuaternion(turn).invert());
    b.rotateOnAxis(axis, side * amount * (2.35 + 0.3 * Math.sin(t * 9 + side)));
  }
}
export function uncheer(/** @type {any} */ f) {
  for (const [b, q] of f.bent || []) b.quaternion.copy(q);
  f.bent = null;
}

/** Whether the figures can be shown: the 3D art is there. */
export const stageReady = () => t3Ensure() && !!T3 && T3.ready;

function build() {
  const scene = new THREE.Scene(),
    key = new THREE.DirectionalLight(0xffe2bd, 2.3),
    back = new THREE.PointLight(0x9a6cff, 60, 12, 1.4),
    front = new THREE.PointLight(0xffc98a, 9, 9, 1.4);
  scene.background = new THREE.Color(0x0b0a14);
  scene.fog = new THREE.Fog(0x0b0a14, 8, 20);
  key.position.set(-3, 6, 6);
  back.position.set(0, 2, -2.1);
  front.position.set(0, 2.2, 3.4);
  gfxLight(key, 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 20 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.02;
  scene.add(new THREE.HemisphereLight(0x8e9cff, 0x2a1c14, 0.9), key, back, front);
  const floor = solid(
    new THREE.CircleGeometry(18, 48),
    cobbles(36, 0x9a94a8, cobbleStones()),
    false,
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, STAGE.ring, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  scene.add(ring);
  return {
    ...{ scene, key, ring, host: null, list: [], figs: [], pick: -1, raf: 0, last: 0, t: 0 },
    ...{ cam: new THREE.PerspectiveCamera(STAGE.fov, 1, 0.5, 60), gate: null, room: [0, 0] },
  };
}
function putGate(/** @type {any} */ model) {
  const s = on;
  if (s.gate) {
    s.scene.remove(s.gate);
    t3Free(s.gate);
  }
  s.gate = portal(model);
  s.gate.position.set(0, -0.25, -2.5);
  s.gate.scale.setScalar(1.25);
  s.scene.add(s.gate);
}
/**
 * Shows these champions in host, one in each column of its width, the one numbered pick a step
 * ahead (-1: none; several: pick is a list). room: the pixels at the top and the bottom of host
 * that belong to words. False without 3D, or before its art has come.
 * @param {HTMLElement} host @param {Champion[]} list @param {number[]} pick
 * @param {[number, number]} room
 */
export function stageShow(host, list, pick, room) {
  if (!stageReady()) return false;
  if (!on) {
    on = build();
    putGate(null);
    const mine = on;
    void townModel('portal').then(g => {
      if (g && on === mine) putGate(g);
      else if (g) t3Free(g);
    });
  }
  Object.assign(on, { host, list, pick, room });
  if (!on.raf) on.raf = requestAnimationFrame(frame);
  return true;
}
/** Takes it down and frees it. */
export function stageEnd() {
  if (!on) return;
  cancelAnimationFrame(on.raf);
  if (T3 && on.host && T3.ren.domElement.parentNode === on.host) T3.ren.domElement.remove();
  t3Free(on.scene);
  on = null;
}
/** What is on it: tests look here. */
export const stageNow = () => on;

function figures() {
  const s = on;
  s.list.forEach((/** @type {Champion} */ c, /** @type {number} */ i) => {
    let f = s.figs[i];
    if (f && !t3Stale(f, c)) return;
    if (f) {
      s.scene.remove(f.g);
      t3Free(f.g);
    }
    f = s.figs[i] = t3Man({ c, x: 0, y: 0 }, s.scene);
    f.ring.visible = false;
    f.ahead = s.pick.includes(i) ? 1 : 0;
  });
  while (s.figs.length > s.list.length) {
    const f = s.figs.pop();
    s.scene.remove(f.g);
    t3Free(f.g);
  }
}
function frame(/** @type {number} */ now) {
  const s = on;
  if (!s) return;
  s.raf = requestAnimationFrame(frame);
  if (!s.host?.isConnected || document.hidden || turnShown() || gfxSkip(now, s.last)) return;
  // (Under the looks editor, which has a figure of its own to draw.)
  if (s.last && document.querySelector('dialog[open]')) return;
  const dt = Math.min(0.05, s.last ? (now - s.last) / 1000 : 0);
  s.last = now;
  t3Safe(() => drawStage(dt));
}
function drawStage(/** @type {number} */ dt) {
  have(T3);
  const s = on,
    W = s.host.clientWidth,
    H = s.host.clientHeight;
  if (!W || !H) return;
  if (T3.ren.domElement.parentNode !== s.host) s.host.prepend(T3.ren.domElement);
  t3Fit(W, H);
  figures();
  s.t += dt;
  const n = s.list.length,
    [top, bottom] = s.room,
    free = Math.max(80, H - top - bottom),
    // Pixels to a unit where they stand: as tall as there is room for, and never too wide.
    most = Math.min(free / STAGE.tall, W / n / STAGE.room),
    away = (/** @type {number} */ px) => H / px / (2 * Math.tan((STAGE.fov * Math.PI) / 360)),
    // The picked one comes forward, and so lower on the screen, with the circle round their feet:
    // that needs room too, or it lies over their name.
    ahead = STAGE.step + STAGE.ring,
    circle = 2 + (STAGE.eye * most * ahead) / (away(most) - ahead),
    px = Math.min(most, (free - circle) / STAGE.tall),
    far = away(px),
    calm = SET.anim === false;
  s.cam.aspect = W / H;
  s.cam.position.set(0, STAGE.eye, far);
  // (The dark begins behind the figures, however far off the camera had to go.)
  Object.assign(s.scene.fog, { near: far + 2.5, far: far + 14 });
  s.cam.lookAt(0, STAGE.eye, 0);
  // Their feet stand just over the words at the bottom.
  const feet = H / 2 + STAGE.eye * px,
    want = H - bottom - Math.max(circle, (free - STAGE.tall * px) * 0.35 + 6);
  s.cam.setViewOffset(W, H, 0, feet - want, W, H);
  s.ring.visible = false;
  s.figs.forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    const picked = s.pick.includes(i);
    f.ahead += ((picked ? 1 : 0) - f.ahead) * (calm ? 1 : Math.min(1, dt * 7));
    const mid = (i + 0.5) / n - 0.5,
      z = f.ahead * STAGE.step - Math.abs(mid) * 0.5,
      // The same place on the screen, however near they stand.
      x = ((mid * W) / px) * ((far - z) / far);
    f.g.position.set(x, 0, z);
    f.o.rotation.y = -x * 0.07 + (picked ? Math.sin(s.t * 0.8) * 0.16 : 0);
    t3Pace(f, Math.abs((picked ? 1 : 0) - f.ahead) > 0.2 ? 'walk' : 'idle');
    f.mixer.update(calm ? 0 : dt);
    if (picked && !s.ring.visible) {
      s.ring.visible = true;
      s.ring.position.set(x, 0.012, z);
    }
    f.ring.visible = picked;
    f.ring.material.color.set('#ffd98a');
  });
  if (!calm) s.gate.userData.glow.rotation.z -= dt * 0.35;
  s.scene.updateMatrixWorld();
  T3.ren.render(s.scene, s.cam);
}
