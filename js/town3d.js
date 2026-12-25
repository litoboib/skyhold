// What every 3D view shares (the town, js/square3d.js; battles and dungeons, js/delve3d*.js;
// rooms, js/inside3d*.js): the one renderer, the art unpacked from js/assets3d.js and
// assets/packs/, the camera's angle, the graphics quality and freeing graphics memory. Without
// WebGL, or with "3D view" off in Settings, the town shows its map and battles are drawn flat.
import { allC, have } from './core.js';
import { UI, ctx2d } from './dom.js';
import { rigOf, t3RigClips } from './town3dfig.js';
import { D3 } from './delve3d.js';
import { I3 } from './inside3d.js';
import { SQV } from './square3d.js';
import { takeFile } from './square3dbuild.js';
import { draw } from './ui.js';
import { IN } from './interior.js';
import { R } from './raid.js';
import { SET } from './settings.js';
import { PACKS } from './packs.js';
import { squeeze } from './squeeze3d.js';

/** @type {Town3D | null} */
export let T3 = null;
export let t3Broken = false;
export const t3Want = () =>
  SET.t3d !== false &&
  !t3Broken &&
  !artGone &&
  !!window.THREE &&
  (typeof A3D !== 'undefined' || !!artName());
// The packed art could not be had (no signal) when a screen needed it: until it comes the game goes
// without 3D, and asks for it again now and then (artAgain).
let artGone = false,
  artAsking = false,
  artAsked = 0; // when the last try ended (performance.now)
export const ART_AGAIN = { gap: 60000 }; // ms between those tries
// In the installable app the packed art (js/assets3d.js) is a file of its own beside the page
// (scripts/build.js names it), so the start screen need not wait for it.
const artName = () =>
  /** @type {{ SKYHOLD_ART?: string }} */ (/** @type {unknown} */ (window)).SKYHOLD_ART;
/** @type {Promise<void> | null} */
let art = null;
/** Brings that file in, if it is not here. */
export function artIn(tries = 3) {
  return (art ||= new Promise((ok, no) => {
    const get = () => {
      const s = document.createElement('script');
      s.src = artName() || '';
      // (a file that came broken off is as good as none)
      s.onload = () => (typeof A3D !== 'undefined' ? ok() : missed());
      // (a weak signal: twice more, a little later)
      const missed = (s.onerror = () => {
        s.remove();
        if (--tries > 0) return void setTimeout(get, 2000);
        art = null; // (asked for again as the town opens: the signal may be back by then)
        no(new Error('no 3D art'));
      });
      document.head.append(s);
    };
    if (typeof A3D !== 'undefined') ok();
    else get();
  }));
}

// ---------- freeing graphics memory ----------
// The texture slots a material can use.
const TEX_SLOTS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'aoMap', 'lightMap'];
// Everything the town keeps for every view: what its own scene uses (it stays open behind the
// others), the kit pieces, skins, figure shapes and cached textures.
function t3Kept() {
  have(T3);
  const keep = new Set();
  const add = o => {
    if (!o) return;
    keep.add(o);
    for (const k of TEX_SLOTS) if (o[k]) keep.add(o[k]);
  };
  const walk = root =>
    root &&
    root.traverse(x => {
      const o = /** @type {Partial<import('three').Mesh>} */ (x);
      add(o.geometry);
      /** @type {any[]} */ ([]).concat(o.material || []).forEach(add);
    });
  walk(T3.scene);
  Object.values(T3.kit || {}).forEach(list => list.forEach(p => (add(p.geo), add(p.mat))));
  Object.values(T3.skins || {}).forEach(add);
  Object.values(T3.mats || {}).forEach(add);
  Object.values(T3.cgeo || {}).forEach(add);
  Object.values(T3.dtex || {}).forEach(add);
  Object.values(T3.chars || {}).forEach(walk);
  Object.values(T3.rigs || {}).forEach(r => walk(r.scene));
  [T3.flame, ...Object.values(T3.greyRoofs || {})].forEach(add);
  return keep;
}
// Frees the graphics memory of what a view (a dungeon, a room) made for itself: geometries,
// materials and their textures. Without this, textures stay in the phone's graphics memory after
// the view closes (material.dispose() does not free a material's textures). What the town keeps
// for every view stays.
export function t3Free(root) {
  if (!T3 || !root) return;
  const keep = t3Kept();
  root.traverse(x => {
    // A light that casts shadows holds its shadow picture until the light is disposed.
    const l = /** @type {Partial<import('three').Light>} */ (x);
    if (l.isLight) return /** @type {import('three').Light} */ (x).dispose();
    // Each animated figure has a skeleton of its own, kept as a small texture of its bones.
    const sk = /** @type {Partial<import('three').SkinnedMesh>} */ (x);
    if (sk.isSkinnedMesh && sk.skeleton) sk.skeleton.dispose();
    const o = /** @type {Partial<import('three').Mesh>} */ (x);
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose();
    for (const m of /** @type {any[]} */ ([]).concat(o.material || [])) {
      if (keep.has(m)) continue;
      for (const k of TEX_SLOTS) if (m[k] && !keep.has(m[k])) m[k].dispose();
      m.dispose();
    }
  });
}

// The shader programs a renderer has used so far stay. Closing a battle (or taking a champion off
// the portraits' stage) frees its materials, and three.js would throw away the programs with them,
// only to build them again (the slowest part of opening a battle) the next time; counting them as
// used once more keeps them.
const programs = new WeakSet();
export function t3KeepPrograms(/** @type {any} */ ren) {
  for (const p of ren.info.programs || [])
    if (!programs.has(p)) {
      programs.add(p);
      p.usedTimes++;
    }
}

// Merges the still meshes inside a group that share a material into one mesh each, so the
// graphics chip draws the group in fewer calls (a chair of six boxes in one wood material is one
// call instead of six). The group stays where it is, so taps still find it. Only for things that
// never move inside the group; sprites, lights and anything else are left as they are.
export function t3Merge(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(),
    by = new Map();
  g.traverse(x => {
    const m = /** @type {import('three').Mesh} */ (x);
    if (!(m instanceof THREE.Mesh) || Array.isArray(m.material) || m.userData.keep) return;
    if (!by.has(m.material)) by.set(m.material, []);
    by.get(m.material).push(m);
  });
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map(m =>
        m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)),
      ),
      geo = THREE.mergeGeometries(geos);
    geos.forEach(x => x.dispose());
    if (!geo) continue; // shapes that cannot be joined stay apart
    const one = new THREE.Mesh(geo, mat);
    one.castShadow = list.some(m => m.castShadow);
    one.receiveShadow = list.some(m => m.receiveShadow);
    list.forEach(m => {
      m.parent.remove(m);
      m.geometry.dispose();
    });
    g.add(one);
  }
}

// The game camera, matched one for one to the owner's reference (an action RPG on a phone held
// sideways): looking down at 52 degrees, the screen's short side seeing 38 degrees and SPAN units
// across where the camera looks, so a champion (1.3 tall) is about a sixth of that side. On an
// upright phone or a folding phone's square inner screen the same rule holds for the short side,
// so a champion is the same share of the screen everywhere and taller or wider screens see more.
export const CAM3 = { pitch: (52 * Math.PI) / 180, fov: 38, span: 6.5, back: 1 };
/** How far back the camera stands for CAM3's view. (back: a little further on the trial land while
 * nobody fights, js/bigland3d.js; 1 everywhere else.) */
export const camDist = () => (CAM3.back * CAM3.span) / (2 * Math.tan((CAM3.fov * Math.PI) / 360));
/**
 * Points a camera at look the CAM3 way, for a W x H view, offset by (jx, jz) for a jolt.
 * @param {import('three').PerspectiveCamera} cam @param {number} W @param {number} H
 * @param {{x: number, y: number, z: number}} look
 */
export function camAim(cam, W, H, look, jx = 0, jz = 0) {
  const d = camDist(),
    half = Math.tan((CAM3.fov * Math.PI) / 360);
  cam.aspect = W / H;
  cam.fov = H > W ? (360 / Math.PI) * Math.atan(half / cam.aspect) : CAM3.fov;
  cam.position.set(
    look.x + jx,
    look.y + d * Math.sin(CAM3.pitch),
    look.z + jz + d * Math.cos(CAM3.pitch),
  );
  cam.lookAt(look.x + jx, look.y, look.z + jz);
  cam.updateProjectionMatrix();
}
/**
 * How far north of a champion's feet the camera looks at the ground for the middle of their body
 * (half their 1.3) to be the middle of the picture, on a screen of any size.
 */
export const camBody = () => 0.65 / Math.tan(CAM3.pitch);
/** How far the ground at the bottom edge of a W x H view lies south of where the camera looks. */
export function camSouth(W, H) {
  const d = camDist(),
    half = Math.tan((CAM3.fov * Math.PI) / 360),
    vhalf = H > W ? Math.atan(half / (W / H)) : Math.atan(half);
  return d * Math.cos(CAM3.pitch) - (d * Math.sin(CAM3.pitch)) / Math.tan(CAM3.pitch + vhalf);
}
// Sizes the 3D view to W x H on screen, at the graphics setting's pixel ratio, when it is not
// that size already.
/** @param {number} W @param {number} H */
export function t3Fit(W, H) {
  have(T3);
  const cv = T3.ren.domElement,
    dpr = gfxDpr();
  // (rounded down, as three.js does: rounded up, a view an odd number of pixels wide or high would
  // never match at 1.5 pixels each, and be sized anew for every picture)
  if (cv.width === Math.floor(W * dpr) && cv.height === Math.floor(H * dpr)) return;
  T3.ren.setPixelRatio(dpr);
  T3.ren.setSize(W, H, false);
}
// A texture drawn by draw(g) on a w x h canvas, in true colours. Options: nearest keeps hard
// pixel edges; sharp keeps it clear when seen at a slant (for the ground).
/**
 * @param {number} w @param {number} h @param {(g: CanvasRenderingContext2D) => void} draw
 * @param {{ nearest?: boolean, sharp?: boolean }} [o]
 */
export function t3DrawnTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(ctx2d(c));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (o.nearest) tex.magFilter = THREE.NearestFilter;
  if (o.sharp) {
    have(T3);
    tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  }
  return tex;
}
// ---------- start-up ----------
// Makes the renderer and starts loading the art, once (the town and the dungeons share it).
export function t3Ensure() {
  if (!t3Want()) return false;
  if (!T3)
    try {
      t3Create();
    } catch (e) {
      console.warn('3D unavailable:', e);
      t3Why = e.message;
      t3Broken = true;
      T3 = null;
      return false;
    }
  // (It did not come while the player was on the start screen.)
  else if (!T3.ready && !artAsking && UI.view !== 'lobby') artLoad();
  return true;
}
// Brings the packed art in and unpacks it.
function artLoad(tries = 3) {
  artAsking = true;
  (typeof A3D !== 'undefined' ? t3LoadAll() : artIn(tries).then(t3LoadAll)).then(
    () => {
      have(T3);
      T3.ready = true;
      artBack();
    },
    e => {
      const why = 'the art failed to load: ' + (e && e.message);
      if (typeof A3D !== 'undefined') return t3Fail(why);
      artAsking = false;
      artAsked = performance.now();
      // (Nothing needs it on the start screen: the town asks again as it opens.)
      if (artGone || t3Broken || UI.view === 'lobby') return;
      console.warn('3D waits:', why);
      artGone = true;
      t3Why = why;
      T3?.ren.domElement.remove();
      draw();
    },
  );
}
// 3D takes over from the map once the art is here, but never in the middle of something.
function artBack() {
  if (!artGone || t3Broken || UI.busy || R || IN || UI.msel !== null) return;
  artGone = false;
  t3Why = '';
  draw();
}
/** Asks quietly for art that did not come (js/main.js calls this every second). */
export function artAgain() {
  if (!T3 || t3Broken || SET.t3d === false) return;
  if (T3.ready) return artBack();
  if (artAsking || UI.busy || R || performance.now() - artAsked < ART_AGAIN.gap) return;
  artLoad(1);
}
// ---------- graphics quality ----------
// Presets for the 3D views (Settings, Graphics). res: the most screen pixels drawn per CSS pixel
// (phones have 2 or 3; fewer is faster and keeps the phone cooler). shadow: shadow detail in
// pixels (0: no shadows).
// fps: the most frames drawn a second (0: as many as the screen shows).
export const GFX = {
  low: { n: 'Low', res: 1, shadow: 0, fps: 30 },
  medium: { n: 'Medium', res: 1.5, shadow: 1024 },
  high: { n: 'High', res: 2, shadow: 2048 },
};
// Auto: Medium on touch screens (phones and tablets), High elsewhere, then one level lower for
// each step down gfxPace took because this device could not keep up.
const LEVELS = ['high', 'medium', 'low'],
  COARSE = matchMedia('(pointer: coarse)');
export const gfxAuto = () => LEVELS[Math.min(2, (COARSE.matches ? 1 : 0) + UI.gfxDown)];
const gfx = () => GFX[SET.gfx] || GFX[gfxAuto()];
// Watching the pace on Auto: when GFX_PACE.frames frames drawn without any cap take longer than
// GFX_PACE.slow ms each on average (under about 30 a second), quality steps down one level. It
// never steps back up during a visit, so it cannot flicker between levels. One long wait says
// nothing about the device: the longest gap is left out, and any other counts for GFX_PACE.long
// ms at most. Not counted at all: the GFX_PACE.rest frames after a view opens, the page was
// hidden or the quality changed, and any behind the town's loading screen.
export const GFX_PACE = { frames: 90, slow: 34, long: 250, rest: 20 };
const pace = { n: 0, sum: 0, worst: 0, rest: GFX_PACE.rest, now: 0, last: 0 };
/** Starts counting afresh (also as each of the town's models comes in: js/square3dbuild.js). */
export const paceRest = () => Object.assign(pace, { n: 0, sum: 0, worst: 0, rest: GFX_PACE.rest });
document.addEventListener('visibilitychange', paceRest);
export function gfxPace(gap) {
  if (!UI.gfxAdapt || SET.gfx || gfxAuto() === 'low' || gap <= 0) return;
  if (pace.rest > 0) return void pace.rest--;
  const ms = Math.min(gap, GFX_PACE.long);
  pace.n++;
  pace.sum += ms;
  pace.worst = Math.max(pace.worst, ms);
  // As soon as the frames so far have used up the time of all of them, the answer is known: at
  // half a second a frame, waiting for the rest would take most of a minute.
  if (pace.sum - pace.worst > GFX_PACE.slow * (GFX_PACE.frames - 1)) {
    paceRest();
    UI.gfxDown++;
    gfxApply();
  } else if (pace.n >= GFX_PACE.frames) pace.n = pace.sum = pace.worst = 0;
}
// Follows the views' loops from frame to frame. A view whose last frame was not the last one seen
// here has just opened. The town's loop may run behind a battle: two views, one frame.
function pacePass(/** @type {number} */ now, /** @type {number} */ last) {
  const again = now === pace.now;
  if (last !== (again ? pace.last : pace.now)) paceRest();
  if (!again) Object.assign(pace, { now, last });
  // (left for a battle or a room, the town's loading screen stands still, out of sight)
  const up = (/** @type {string} */ id) => document.getElementById(id)?.hidden === false;
  if (up('sqload') && !UI.busy && !up('inside')) paceRest();
  if (!again && last) gfxPace(now - last);
}
// Battery saver: whether a view's loop should skip this frame. Low quality draws at most 30
// frames a second; the town and rooms (not battles) drop to 20 after a minute untouched, and
// any touch brings them back at once, and a thumb kept on the stick is touching all along. `last`
// is when the loop last drew.
['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(ev =>
  addEventListener(ev, () => (UI.gfxTouched = performance.now()), { passive: true, capture: true }),
);
export const GFX_IDLE = { after: 60000, fps: 20 };
export function gfxSkip(now, last, battle) {
  let fps = gfx().fps || 0;
  if (!battle && now - UI.gfxTouched > GFX_IDLE.after)
    fps = fps ? Math.min(fps, GFX_IDLE.fps) : GFX_IDLE.fps;
  if (!fps) pacePass(now, last);
  return !!(fps && last && now - last < 1000 / fps - 2);
}
// The pixel ratio to draw the 3D views at.
export const gfxDpr = () => Math.min(gfx().res, window.devicePixelRatio || 1);
// Sets a light's shadows to the current quality; size is its most detailed shadow map.
export function gfxLight(l, size) {
  if (!l) return;
  const s = Math.min(size, gfx().shadow);
  l.castShadow = s > 0;
  // (with shadows off, the last shadow picture is let go too: 32 MB of it at High)
  if (l.shadow.mapSize.x !== s) {
    if (s) l.shadow.mapSize.set(s, s);
    if (l.shadow.map) {
      l.shadow.map.dispose();
      l.shadow.map = null;
    }
  }
}
// Applies the quality to whatever 3D is showing (called when the setting changes).
// Other 3D views' lights and scenes, for a change of quality (Stonebridge's, js/square3d.js).
/** @type {{ id: string, light: () => any, scene: () => any }[]} */
export const GFX_VIEWS = [];
export function gfxApply() {
  if (!T3 || !T3.ren) return;
  T3.ren.shadowMap.enabled = gfx().shadow > 0;
  for (const v of GFX_VIEWS) gfxLight(v.light(), 2048);
  if (typeof D3 !== 'undefined' && D3) (gfxLight(D3.spot, 1024), gfxLight(D3.sun, 1024));
  if (typeof I3 !== 'undefined' && I3) gfxLight(I3.sun, 1024);
  // Materials are rebuilt for the new shadow setting.
  [
    T3.scene,
    D3 && D3.scene,
    typeof I3 !== 'undefined' && I3 && I3.scene,
    ...GFX_VIEWS.map(v => v.scene()),
  ].forEach(
    sc =>
      sc &&
      sc.traverse(x => {
        const o = /** @type {Partial<import('three').Mesh>} */ (x);
        if (o.material)
          /** @type {any[]} */ ([]).concat(o.material).forEach(m => (m.needsUpdate = true));
      }),
  );
  // Force a resize at the new resolution.
  T3.ren.setSize(1, 1, false);
}
// Some browsers hand out a WebGL context that draws nothing (blocked, or already lost). Clear a
// tiny frame to a known colour and read it back; anything else means 3D cannot be trusted here.
function t3Check(ren) {
  const gl = ren.getContext();
  if (!gl || gl.isContextLost()) throw new Error('WebGL context unavailable');
  ren.setSize(4, 4, false);
  ren.setClearColor(0x3366cc, 1);
  ren.clear();
  const px = new Uint8Array(4);
  gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // Wipe the test colour again: if the view were ever not drawn after this, a blue square
  // stretched over the screen is all you would see.
  ren.setClearColor(0x000000, 0);
  ren.clear();
  if (Math.abs(px[0] - 0x33) > 12 || Math.abs(px[1] - 0x66) > 12 || Math.abs(px[2] - 0xcc) > 12)
    throw new Error('WebGL draws nothing here (' + px.join(',') + ')');
}
// Gives up on 3D for this visit: the town's map and the flat dungeons and rooms take over at once.
function t3Fail(why) {
  if (t3Broken) return;
  console.warn('3D off:', why);
  t3Why = why;
  t3Broken = true;
  if (T3 && T3.ren) T3.ren.domElement.remove();
  if (typeof draw === 'function') draw();
}
// A few frames in: sample a grid of the drawn picture. A real view has many colours; one flat
// colour (or nothing, for a canvas of no size) means 3D shows nothing here, so use 2D. On a slow
// device the first frames can be dark while pictures still load, so a blank one is looked at
// again later, and only T3_BLANK blank looks in a row (some seconds apart) turn 3D off.
export let t3Why = '';
export const T3_BLANK = { looks: 4, gap: 1500 }; // gap: ms between looks
export function t3Verify() {
  have(T3);
  const gl = T3.ren.getContext(),
    W = gl.drawingBufferWidth,
    H = gl.drawingBufferHeight;
  // Only a view with a real size can be judged (a hidden one is a pixel or two).
  if (T3.ok || W < 16 || H < 16 || ++T3.vf < 3 || performance.now() < T3.vNext) return;
  const px = new Uint8Array(4),
    seen = new Set();
  for (let i = 1; i < 9; i++)
    for (let j = 1; j < 9; j++) {
      px.fill(0);
      gl.readPixels(
        Math.floor((W * i) / 9),
        Math.floor((H * j) / 9),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      seen.add(px.join());
    }
  if (seen.size >= 3) {
    T3.ok = true;
    return;
  }
  T3.blank++;
  T3.vNext = performance.now() + T3_BLANK.gap;
  if (T3.blank >= T3_BLANK.looks)
    t3Fail(`the 3D picture came out blank (${W}×${H}, ${[...seen][0]})`);
}
// Draws one 3D frame; if it throws, 3D is switched off and false says to draw in 2D instead.
export function t3Safe(fn) {
  try {
    fn();
    return !t3Broken;
  } catch (e) {
    t3Fail('drawing failed: ' + e.message);
    return false;
  }
}
function t3Create() {
  const ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  ren.domElement.id = 't3c';
  t3Check(ren);
  // A shader this GPU cannot build would draw nothing: treat it as no 3D.
  ren.debug.onShaderError = () => t3Fail('a shader failed to build');
  // If the device takes the 3D context away (low memory, a blocked GPU), drop back to 2D for
  // good rather than leave a black screen.
  ren.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    t3Fail('lost its 3D context');
  });
  ren.shadowMap.enabled = gfx().shadow > 0;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.05;
  T3 = {
    ren,
    scene: new THREE.Scene(),
    kit: {},
    ready: false,
    skins: {},
    vf: 0,
    blank: 0,
    vNext: 0,
  };
  artLoad();
}
// Where each model in js/packs.js is downloaded from: the installable app lists its copies
// (window.SKYHOLD_PACKS, written by scripts/build.js); the game run from source (npm start)
// reads them from assets/packs/; the single-file build has none (it opens from disk, with
// nothing beside it).
export const PACK_WAIT = 20000;
export function packUrls() {
  const w = /** @type {{ SKYHOLD_PACKS?: Record<string, string> }} */ (
    /** @type {unknown} */ (window)
  );
  if (w.SKYHOLD_PACKS) return w.SKYHOLD_PACKS;
  if (typeof __BUILD__ !== 'undefined') return {};
  return Object.fromEntries(Object.keys(PACKS).map(n => [n, 'assets/packs/' + n + '.glb']));
}
// Decodes the packed models (js/assets3d.js) and keeps each kit piece as a list of
// geometry + material pairs, lit (the kit ships unlit materials) and with crisp texels.
function t3LoadAll() {
  have(T3);
  const view = T3; // the callbacks below run later, when the art has loaded
  const man = new THREE.LoadingManager();
  man.setURLModifier(u => A3D.tex['Textures/' + u.split('/').pop()] || u);
  const loader = new THREE.GLTFLoader(man);
  // The packed models' geometry is compressed (scripts/pack3d.mjs); this unpacks it.
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  // Read the models' textures through image elements: the loader's usual way, fetch(), is
  // refused for embedded data inside claude.ai's artifact viewer, which left the 3D art without
  // its textures or failing to load at all.
  loader.register(p => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'skyhold_image_textures' };
  });
  const buf = s => {
      const b = atob(s),
        u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return u.buffer;
    },
    parse = s => new Promise((ok, no) => loader.parse(buf(s), '', ok, no)),
    mats = /** @type {Record<string, import('three').MeshLambertMaterial>} */ ({}),
    // One shared, lit material per texture name (the kit ships unlit ones, each with its own
    // copy of the texture); each piece's texture offset and scale is baked into its UVs.
    lit = m => {
      if (mats[m.name]) return mats[m.name];
      // The village pieces (Quaternius, materials named MI_...) have painted textures drawn
      // smooth; the Kenney kit's tiny palette textures stay crisp.
      const village = m.name.startsWith('MI_'),
        glass = m.name === 'MI_WindowGlass',
        leaf = m.name === 'tree' || m.name === 'MI_Vine',
        map = m.map && m.map.clone();
      if (map) {
        map.offset.set(0, 0);
        map.repeat.set(1, 1);
        map.rotation = 0;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.magFilter = village ? THREE.LinearFilter : THREE.NearestFilter;
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
      }
      return (mats[m.name] = new THREE.MeshLambertMaterial({
        name: m.name,
        map,
        color: glass ? 0x6f8a96 : m.color,
        transparent: glass,
        opacity: glass ? 0.55 : 1,
        alphaTest: leaf ? 0.5 : 0,
        emissive: m.name === 'tree' ? 0x2e4220 : 0x000000,
        side: leaf || m.name === 'fence' || village ? THREE.DoubleSide : THREE.FrontSide,
      }));
    },
    // The packed models store positions and normals as small integers (quantized, to keep the
    // download small); kit pieces are moved and merged, so they go back to plain floats here.
    float = geo => {
      for (const k in geo.attributes) {
        const a = geo.attributes[k];
        if (a.array instanceof Float32Array) continue;
        const f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++)
          for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
        geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
      }
      return geo;
    },
    bake = (geo, m) => {
      const uv = geo.attributes.uv;
      if (!uv || !m.map) return geo;
      m.map.updateMatrix();
      const v = new THREE.Vector2();
      for (let i = 0; i < uv.count; i++) {
        v.set(uv.getX(i), uv.getY(i)).applyMatrix3(m.map.matrix);
        uv.setXY(i, v.x, v.y);
      }
      return geo;
    };
  const kit = Object.entries(A3D.kit).map(([n, s]) =>
      parse(s).then(g => {
        g.scene.updateMatrixWorld(true);
        const parts = [];
        g.scene.traverse(o => {
          if (!o.isMesh) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m, i) => {
            let geo = o.geometry;
            if (Array.isArray(o.material)) {
              const gr = geo.groups[i];
              geo = geo.index
                ? t3Sub(geo, gr.start, gr.count)
                : geo.clone().setDrawRange(gr.start, gr.count);
            }
            parts.push({
              geo: bake(float(geo.clone()), m).applyMatrix4(o.matrixWorld),
              mat: lit(m),
            });
          });
        });
        view.kit[n] = parts;
      }),
    ),
    chars = Object.entries(A3D.chars).map(([n, s]) =>
      parse(s).then(g => {
        view.chars = view.chars || {};
        view.chars[n] = g.scene;
      }),
    );
  // Champions' own rigged models: measured once, standing, so each can be sized to the rest.
  // A model that cannot be set up is skipped (its champion keeps the usual body); it never
  // stops the rest of the 3D view.
  const rig = n => g => {
      try {
        g.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(g.scene),
          h = box.max.y - box.min.y || 1;
        g.scene.traverse(o => {
          if (o.isMesh) squeeze(o.material.map);
        });
        view.rigs = view.rigs || {};
        view.rigs[n] = {
          scene: g.scene,
          clips: t3RigClips(g.animations || [], n),
          s: 1.15 / h,
          y0: box.min.y,
          cx: (box.min.x + box.max.x) / 2,
          cz: (box.min.z + box.max.z) / 2,
        };
      } catch (e) {
        console.warn('Custom model ' + n + ' could not be used:', e);
      }
    },
    failed = n => e => console.warn('Custom model ' + n + ' failed to load:', e),
    rigs = Object.entries((typeof A3D !== 'undefined' && A3D.custom) || {})
      .filter(([, v]) => v.glb)
      .map(([n, v]) => parse(v.glb).then(rig(n), failed(n))),
    // Models kept as separate files (js/packs.js): downloaded, and given up on after
    // PACK_WAIT ms so a slow connection never holds the view back (the champion keeps the usual
    // body until it arrives). The view waits only for those one of your champions has; the others
    // come once what stands around your champion in town is here.
    // (The app's list also holds the town's models, town-*, which js/square3dbuild.js loads itself.)
    packs = Object.entries(packUrls())
      .filter(([n]) => !n.startsWith('town-'))
      .map(([n, url]) => {
        const has = !PACKS[n] || allC().some(c => rigOf(c) === n),
          come = takeFile(n, url, () => (has ? -1 : SQV.near))
            .then(file => loader.parseAsync(file, ''))
            .then(rig(n), failed(n));
        return has && Promise.race([come, new Promise(ok => setTimeout(ok, PACK_WAIT))]);
      });
  view.mats = mats;
  // Clips are packed as 16-bit integers in base64 (scripts/pack3d.mjs): times in milliseconds,
  // rotations × 32767, positions in millimetres.
  const i16 = (s, k) => {
    const b = buf(s),
      q = new Int16Array(b),
      f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) f[i] = q[i] / k;
    return f;
  };
  view.clips = {};
  for (const k in A3D.clips) {
    const c = A3D.clips[k];
    view.clips[k] = new THREE.AnimationClip(
      k,
      c.d,
      c.t.map(([n, t, v]) =>
        /quaternion$/.test(n)
          ? new THREE.QuaternionKeyframeTrack(n, i16(t, 1000), i16(v, 32767))
          : new THREE.VectorKeyframeTrack(n, i16(t, 1000), i16(v, 1000)),
      ),
    );
  }
  return Promise.all([...kit, ...chars, ...rigs, ...packs]);
}
// One group of an indexed geometry as a geometry of its own.
function t3Sub(geo, start, count) {
  const g = geo.clone();
  g.setIndex(Array.from(geo.index.array.slice(start, start + count)));
  g.clearGroups();
  return g;
}

// ---------- building blocks ----------
// A batch collects kit pieces, then merges them into one mesh per material: a whole building
// or the whole town wall is then drawn in a handful of draw calls.
export function t3Batch() {
  const by = {},
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  return {
    /**
     * Piece n at block position (x, y, z), turned r quarter turns, scaled s ([x, y, z] or a number).
     * @param {string} n @param {number} x @param {number} y @param {number} z @param {number} [r]
     * @param {number | number[]} [s] @param {string} [tint]
     */
    add(n, x, y, z, r = 0, s = 1, tint) {
      const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
      m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, (r * Math.PI) / 2), sc);
      have(T3);
      (T3.kit[n] || []).forEach(p => {
        const tiles = TINTED.includes(p.mat.name),
          key = p.mat.name + (tint && tiles ? tint : '');
        (by[key] = by[key] || {
          mat: p.mat,
          tint: tiles && tint,
          geos: [],
        }).geos.push(t3Clean(p.geo).applyMatrix4(m4));
      });
    },
    // Ends the batch: a group of merged meshes (each with its own material, so it can fade).
    done(shadow = true) {
      const g = new THREE.Group();
      for (const k in by) {
        const b = by[k],
          mat = b.mat.clone();
        if (b.tint) {
          mat.map = t3GreyRoof(b.mat) || mat.map;
          mat.color = new THREE.Color(b.tint)
            .lerp(new THREE.Color(0xffffff), 0.15)
            .multiplyScalar(1.25);
        }
        const mesh = new THREE.Mesh(THREE.mergeGeometries(b.geos), mat);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        g.add(mesh);
        b.geos.forEach(x => x.dispose());
      }
      return g;
    },
  };
}
// Roof tiles (the Kenney kit's and the village's) in grey, so each building's roof can take its
// own colour.
const TINTED = ['roof', 'MI_RoundTiles'];
/** @param {import('three').MeshLambertMaterial} m */
function t3GreyRoof(m) {
  have(T3);
  const greys = (T3.greyRoofs = T3.greyRoofs || {});
  if (greys[m.name] !== undefined) return greys[m.name];
  const src = m.map;
  if (!src || !src.image) return (greys[m.name] = null);
  const img = /** @type {HTMLImageElement} */ (src.image),
    c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = ctx2d(c);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height),
    a = d.data;
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += (a[i] + a[i + 1] + a[i + 2]) / 3;
  const k = 200 / (sum / (a.length / 4));
  for (let i = 0; i < a.length; i += 4) {
    const l = Math.min(255, ((a[i] + a[i + 1] + a[i + 2]) / 3) * k);
    a[i] = a[i + 1] = a[i + 2] = l;
  }
  g.putImageData(d, 0, 0);
  const t = src.clone();
  t.image = c;
  t.needsUpdate = true;
  return (greys[m.name] = t);
}
// A piece's geometry with only what merging needs: positions, normals and texture coordinates.
function t3Clean(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const a in g.attributes) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
  if (!g.attributes.uv)
    g.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
    );
  if (!g.attributes.normal) g.computeVertexNormals();
  g.clearGroups();
  return g;
}
