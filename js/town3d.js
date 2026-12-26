// What every 3D view shares (the town, js/square3d.js; battles and dungeons, js/delve3d*.js;
// rooms, js/inside3d*.js): the one renderer, made once, waiting for the packed art, and the checks
// that turn 3D off where it cannot be trusted. Without WebGL, or with "3D view" off in Settings,
// the town shows its map and battles are drawn flat. Its parts: the art unpacked
// (js/town3dart.js), the camera (js/town3dcam.js), graphics quality (js/town3dgfx.js), building
// blocks (js/town3dkit.js) and freeing graphics memory (js/town3dfree.js).
import { have } from './core.js';
import { UI } from './dom.js';
import { draw } from './ui.js';
import { IN } from './interior.js';
import { R } from './raid.js';
import { SET } from './settings.js';
import { gfx } from './town3dgfx.js';
import { t3LoadAll } from './town3dart.js';
import { refill } from './squeeze3d.js';

/** @type {Town3D | null} */
export let T3 = null;
export let t3Broken = false;
export const t3Want = () =>
  SET.t3d !== false &&
  !t3Broken &&
  !t3Away &&
  !artGone &&
  !!window.THREE &&
  (typeof A3D !== 'undefined' || !!artName());
// The device has taken the graphics memory back (often while the player was in another app): the
// flat pictures stand in until it gives a fresh one, which phones do by themselves.
export let t3Away = false;
// Taken this often within so many ms, the phone cannot hold the 3D: it stays off for this visit.
export const T3_AWAY = { most: 5, within: 600000 };
/** @type {number[]} */
let taken = [];
// The packed art could not be had (no signal) when a screen needed it: until it comes the game goes
// without 3D, and asks for it again now and then (artAgain).
let artGone = false,
  artAsking = false,
  artAsked = 0; // when the last try ended (performance.now)
// ms between those tries, and how long the town waits for one before it shows its map meanwhile (a
// connection that stalls may never say so).
export const ART_AGAIN = { gap: 60000, wait: 45000 };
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
  // (What is late is not asked for a second time: the next try waits for the same file. Only when
  // the art is still to come: a clock nobody waits on would end as an error 45 seconds later.)
  const late = () =>
    new Promise((_, no) => setTimeout(() => no(new Error('no 3D art yet')), ART_AGAIN.wait));
  (typeof A3D !== 'undefined'
    ? t3LoadAll()
    : Promise.race([artIn(tries), late()]).then(t3LoadAll)
  ).then(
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
  if (!artGone || t3Broken || UI.busy || IN || UI.msel !== null) return;
  // (A trip into the Mist goes on for days: its picture changes over by itself, js/raidscreen.js.)
  if (R && !R.mist) return;
  artGone = false;
  t3Why = '';
  if (!R) draw();
}
/** Asks quietly for art that did not come (js/main.js calls this every second). */
export function artAgain() {
  if (!T3 || t3Broken || SET.t3d === false) return;
  if (T3.ready) return artBack();
  if (artAsking || UI.busy || R || performance.now() - artAsked < ART_AGAIN.gap) return;
  artLoad(1);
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
  // (Whatever goes wrong once the graphics memory is gone goes wrong because of that.)
  if (T3?.ren.getContext().isContextLost()) return t3Taken();
  console.warn('3D off:', why);
  t3Why = why;
  t3Broken = true;
  if (T3 && T3.ren) T3.ren.domElement.remove();
  if (typeof draw === 'function') draw();
}
// The graphics memory is gone: the flat pictures take over, and the 3D comes back in t3Given.
function t3Taken() {
  if (t3Away || t3Broken) return;
  const now = performance.now();
  t3Away = true;
  t3Why = 'lost its 3D context';
  taken = [...taken.filter(at => now - at < T3_AWAY.within), now];
  console.warn('3D waits:', t3Why);
  if (taken.length >= T3_AWAY.most) t3Broken = true;
  T3?.ren.domElement.remove();
  draw();
}
// There is graphics memory again. three.js sends everything it still has; pictures whose bytes were
// let go are read back first (js/squeeze3d.js).
async function t3Given() {
  try {
    await refill();
  } catch (e) {
    t3Away = false;
    return t3Fail('its pictures did not come back: ' + /** @type {Error} */ (e).message);
  }
  have(T3);
  const t = T3;
  // (Taken again meanwhile: the next one brings it back.)
  if (t3Broken || t.ren.getContext().isContextLost()) return;
  // (Taken in the middle of drawing a shadow, three.js was left drawing into the shadow's own picture:
  // without this nothing would reach the screen again.)
  t.ren.setRenderTarget(null);
  t.ren.shadowMap.needsUpdate = true;
  Object.assign(t, { ok: false, vf: 0, blank: 0, vNext: 0 }); // (looked at again: t3Verify)
  t3Away = false;
  t3Why = '';
  // (A battle or a room changes over by itself in its next picture.)
  if (!UI.busy && !R && !IN) draw();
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
  // If the device takes the 3D context away (low memory, another app in front), the flat pictures
  // stand in rather than a black screen. (preventDefault: only then is a fresh one given.)
  ren.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    t3Taken();
  });
  ren.domElement.addEventListener('webglcontextrestored', t3Given);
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
