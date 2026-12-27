import { outfitKey } from './regalia.js';
import { lookKey } from './atelier.js';
// A champion's 3D figure on a little stage of its own: a still picture for the Champions cards
// (figPic), and a live figure that idles and turns under a finger on a champion's page and in
// their inventory (figMount). The figure is the one they walk the town in (town3dfig.js), so
// what they hold shows; their own picture (PORTRAIT, a legend's art) wins on the cards. A piece of
// gear with a model of its own stands there too, large (figItem).
// It has its own small renderer, so drawing it never disturbs the town or a battle.
import { have } from './core.js';
import { turnShown } from './dom.js';
import { emit } from './hooks.js';
import { SET } from './settings.js';
import { T3, t3Ensure } from './town3d.js';
import { t3Free, t3KeepPrograms } from './town3dfree.js';
import { T3Q, t3Arm, t3Body, t3Hair, t3QFig, t3Size } from './town3dfig.js';
import { t3CustomOf, t3Own } from './town3drig.js';
import { RCOL } from './raid.js';
import { isOutline } from './square3doutline.js';
import { GEAR3D } from './gearmodels.js';
import { itemModel, modelHere } from './wornmodels.js';

const FIG = {
  w: 180, // the stage picture, in pixels (cards show it smaller)
  h: 270,
  face: 256, // a close picture of a face, square
  cache: 128, // the most pictures kept: a card and a face for each of a big town, and some spare
  first: 4, // how many a screen draws before it shows; the rest come one a frame (figLater)
  fps: 30, // the most frames a second for a live figure
  turn: 0.012, // radians turned per pixel a finger drags
};
/**
 * @typedef {{ key: string, g: any, mixer: any, size?: import('three').Vector3 }} Fig
 * @typedef {{ ren: any, scene: any, cam: any, fig: Fig | null, yaw: number, raf: number,
 *   host: HTMLElement | null, c: Champion | null, last: number, broken: boolean,
 *   soon: { drawn: WebGLSync | null, looks: number } | null }} Stage
 */
/** @type {Stage | null} */
let ST = null;
/** The pictures drawn, by what they show, the longest unused first. @type {Map<string, string>} */
const pics = new Map();
// The picture kept under key, if there is one: used now, so it is kept the longer for it.
function hadPic(/** @type {string} */ key) {
  const url = pics.get(key);
  if (url) {
    pics.delete(key);
    pics.set(key, url);
  }
  return url;
}
// Keeps what the stage shows under key, and gives its address: a short one (blob:), so a page with
// 40 pictures is not two million letters for the browser to read at every tap.
function keepPic(/** @type {string} */ key, /** @type {HTMLCanvasElement} */ cv) {
  const data = atob(cv.toDataURL('image/png').split(',')[1]),
    url = URL.createObjectURL(
      new Blob([Uint8Array.from(data, ch => ch.charCodeAt(0))], { type: 'image/png' }),
    );
  // The longest unused goes, but none that is on the page now.
  for (const [k, old] of pics) {
    if (pics.size < FIG.cache) break;
    if (document.querySelector(`[src="${old}"], [style*="${old}"]`)) continue;
    URL.revokeObjectURL(old);
    pics.delete(k);
  }
  pics.set(key, url);
  return url;
}
let waiting = 0;
/** @type {Set<() => void>} */
const pending = new Set();

// How many frames the live figure (on a champion's page) has drawn: tests wait for the first.
export const FIG_SHOWN = { n: 0 };
/** What stands on the stage now, and how far it is turned (for tests). */
export const figNow = () => ST && { fig: ST.fig, yaw: ST.yaw, live: !!ST.host };
// True once the town's 3D art has loaded (the figures come from it); false without 3D.
export function figReady() {
  if (ST && ST.broken) return false;
  if (typeof THREE === 'undefined' || !t3Ensure()) return false;
  return !!(T3 && T3.ready && T3.chars && T3.clips);
}
// Calls back once the art is ready (at most once a second while waiting), so a screen that drew
// role signs can draw the figures instead.
export function figWhenReady(/** @type {() => void} */ cb) {
  if (figReady() || typeof THREE === 'undefined' || !t3Ensure()) return;
  pending.add(cb);
  if (waiting) return;
  waiting = window.setInterval(() => {
    if (!T3 || !t3Ensure() || ST?.broken || figReady()) {
      clearInterval(waiting);
      waiting = 0;
      const callbacks = Array.from(pending);
      pending.clear();
      if (figReady()) callbacks.forEach(fn => fn());
    }
  }, 1000);
}
function stage() {
  if (ST) return ST;
  const ren = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.1;
  ren.setClearColor(0x000000, 0);
  ren.setSize(FIG.w, FIG.h, false);
  ren.domElement.className = 'fig3d';
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(24, FIG.w / FIG.h, 0.1, 30),
    key = new THREE.DirectionalLight(0xffe6c0, 2.4),
    rim = new THREE.DirectionalLight(0x9fc0ff, 1.4);
  key.position.set(1.6, 3, 3.2);
  rim.position.set(-2.2, 2, -2.5);
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x3a3028, 1.4), key, rim);
  ST = {
    ren,
    scene,
    cam,
    fig: null,
    yaw: 0,
    raf: 0,
    host: null,
    c: null,
    last: 0,
    broken: false,
    soon: null,
  };
  ren.domElement.addEventListener('webglcontextlost', (/** @type {Event} */ e) => {
    e.preventDefault();
    if (ST) ST.broken = true;
  });
  ren.domElement.addEventListener('webglcontextrestored', () => {
    if (ST) ST.broken = false;
  });
  turnable(ren.domElement);
  return ST;
}
// What a figure looks like: two champions with the same key look alike.
const figKey = (/** @type {Champion} */ c) => {
  const eq = c.eq || {};
  return [
    c.name,
    t3CustomOf(c),
    outfitKey(c),
    lookKey(c),
    c.role,
    c.hero && c.col,
    eq.main && (eq.main.b || eq.main.k),
    eq.off && (eq.off.b || eq.off.k),
  ].join('|');
};
// Takes the figure off the stage for good.
function clear(/** @type {Stage} */ s) {
  if (!s.fig) return;
  t3KeepPrograms(s.ren);
  s.scene.remove(s.fig.g);
  if (s.soon?.drawn) s.ren.getContext().deleteSync(s.soon.drawn);
  s.soon = null;
  s.fig.mixer.stopAllAction();
  t3Free(s.fig.g);
  s.fig = null;
}
// Puts champion c on the stage, standing in their idle, the camera framing them head to toe.
function pose(/** @type {Champion} */ c) {
  const s = stage(),
    key = figKey(c);
  if (s.fig && s.fig.key === key) return s;
  clear(s);
  have(T3);
  const own = t3Own(c);
  let o, mixer, idle;
  if (own) (({ o, mixer } = own), (idle = own.act.idle));
  else {
    o = t3QFig(t3Body(c), c.hero && c.col ? c.col : RCOL[c.role], null, t3Hair(c)).o;
    t3Arm(o, c);
    o.scale.setScalar(T3Q * t3Size(c));
    mixer = new THREE.AnimationMixer(o);
    have(T3.clips);
    idle = mixer.clipAction(T3.clips['q-idle']);
  }
  idle.play();
  mixer.setTime(0.6);
  const g = new THREE.Group();
  g.add(o);
  s.scene.add(g);
  g.updateMatrixWorld(true);
  // Frame the figure: its height fills the picture, with a little room above and below.
  const box = new THREE.Box3().setFromObject(o),
    h = Math.max(0.5, box.max.y - box.min.y),
    mid = (box.max.y + box.min.y) / 2,
    far = (h * 0.56) / Math.tan(((s.cam.fov / 2) * Math.PI) / 180);
  s.cam.position.set(0, mid + h * 0.08, far);
  s.cam.lookAt(0, mid, 0);
  s.fig = { key, g, mixer };
  return s;
}
function render(/** @type {Stage} */ s) {
  if (s.fig) s.fig.g.rotation.y = s.yaw;
  s.ren.render(s.scene, s.cam);
}
// A still picture of champion c (a data URL), or '' while the art is loading or without 3D.
export function figPic(/** @type {Champion} */ c) {
  if (!figReady()) return '';
  const key = figKey(c);
  const had = hadPic(key);
  if (had) return had;
  // A single renderer serves portraits, champion sheets and the editor. A
  // background redraw must neither replace the draft nor steal its canvas.
  if (document.querySelector('#atelier[open]')) return '';
  try {
    // (The live figure's page may be open, or left only this moment.)
    return besideLive(() => {
      const s = pose(c),
        yaw = s.yaw;
      s.yaw = -0.35;
      render(s);
      s.yaw = yaw;
      return keepPic(key, s.ren.domElement);
    });
  } catch (e) {
    console.warn('A champion figure could not be drawn:', e);
    return '';
  }
}

// ---------- a page full of pictures ----------
// Drawing 40 figures at once held a phone up for seconds. A screen draws the first few; the others
// have an empty picture at first, which is filled in where it stands, one a frame, so that no
// button is made anew under a finger.
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==#fig-';
/** The pictures still to be drawn, by the address that stands in for each. @type {Map<string, Champion>} */
const later = new Map();
/** Figures that could not be drawn: they get no empty picture again. @type {Set<string>} */
const failed = new Set();
let count = 0, // empty pictures given out
  drew = 0, // pictures drawn at once, until none is left to fill in
  filling = 0;
/** figPic for a page with many: a picture, or an empty one that is filled in a moment later. */
export function figLater(/** @type {Champion} */ c) {
  if (!figReady()) return '';
  const key = figKey(c),
    had = hadPic(key);
  if (had) return had;
  if (failed.has(key) || document.querySelector('#atelier[open]')) return '';
  filling ||= requestAnimationFrame(fill);
  if (drew < FIG.first) {
    drew++;
    return figPic(c);
  }
  const at = EMPTY + ++count + '.'; // (closed off, or number 1 would be found in number 12 too)
  later.set(at, c);
  return at;
}
function fill() {
  filling = 0;
  for (const [at, c] of later) {
    later.delete(at);
    const spots = /** @type {NodeListOf<HTMLElement>} */ (
      document.querySelectorAll(`[src="${at}"], [style*="${at}"]`)
    );
    if (!spots.length) continue; // (its page has been drawn anew, or left)
    const url = figPic(c);
    if (url)
      for (const e of spots)
        if (e instanceof HTMLImageElement) e.src = url;
        else e.style.backgroundImage = `url(${url})`;
    // (While the editor has the stage nothing is drawn: closing it draws the page again.)
    else if (!document.querySelector('#atelier[open]')) {
      failed.add(figKey(c));
      emit('redraw');
    }
    break;
  }
  if (later.size) filling ||= requestAnimationFrame(fill);
  else drew = 0;
}
// Runs draw with the stage at the size of a picture, then puts the live figure back as it was.
function besideLive(/** @type {() => string} */ draw) {
  const s = ST;
  if (!s?.host || !s.fig) return draw();
  const { fig, cam } = s,
    { zoom, aspect } = cam,
    at = cam.position.clone(),
    turn = cam.quaternion.clone(),
    dpr = s.ren.getPixelRatio(),
    size = s.ren.getSize(new THREE.Vector2());
  s.scene.remove(fig.g);
  s.fig = null;
  s.ren.setPixelRatio(1);
  s.ren.setSize(FIG.w, FIG.h, false);
  cam.zoom = 1;
  cam.aspect = FIG.w / FIG.h;
  cam.updateProjectionMatrix();
  try {
    return draw();
  } finally {
    clear(s);
    s.fig = fig;
    s.scene.add(fig.g);
    s.ren.setPixelRatio(dpr);
    s.ren.setSize(size.x, size.y, false);
    Object.assign(cam, { zoom, aspect });
    cam.position.copy(at);
    cam.quaternion.copy(turn);
    cam.updateProjectionMatrix();
    render(s);
  }
}
// A close picture of a figure's face, as an <img> ('' without 3D); later: only one drawn before.
function close(
  /** @type {string} */ key,
  /** @type {boolean} */ later,
  /** @type {() => { s: Stage, o: any, done?: () => void }} */ put,
) {
  const had = hadPic(key),
    img = (/** @type {string} */ url) => `<img src="${url}" alt="">`;
  if (had) return img(had);
  // (Never while the stage is in use elsewhere: it is one renderer for all.)
  if (later || !figReady() || ST?.host || document.querySelector('#atelier[open]')) return '';
  try {
    const { s, o, done } = put(),
      cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o),
      h = box.max.y - box.min.y,
      at = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y - h * 0.12, 0);
    o.traverse((/** @type {any} */ x) => {
      if (x.isBone && /head$/i.test(x.name))
        x.getWorldPosition(at).add({ x: 0, y: h * 0.015, z: 0 });
    });
    cam.position.set(at.x - 0.08 * h, at.y, at.z + (h * 0.13) / Math.tan(Math.PI / 15));
    cam.lookAt(at.x, at.y, at.z);
    s.ren.setPixelRatio(1);
    s.ren.setSize(FIG.face, FIG.face, false);
    s.ren.render(s.scene, cam);
    const url = keepPic(key, s.ren.domElement);
    s.ren.setSize(FIG.w, FIG.h, false);
    done?.();
    return img(url);
  } catch (e) {
    console.warn('A face could not be drawn:', e);
    return '';
  }
}
/** Champion c's face, close up. */
export const figFace = (/** @type {Champion} */ c, later = false) =>
  close('face|' + figKey(c), later, () => {
    const s = pose(c),
      o = /** @type {Fig} */ (s.fig).g;
    o.rotation.y = 0.25;
    return { s, o };
  });
/** The face of a figure standing in town (a shopkeeper), told apart by name. */
export const figFaceOf = (/** @type {string} */ name, /** @type {any} */ who, later = false) =>
  close('face|' + name, later, () => {
    const s = stage(),
      o = THREE.cloneSkinned(who);
    // (without the blue line they stand in)
    const line = /** @type {any[]} */ ([]);
    o.traverse((/** @type {any} */ x) => isOutline(x) && line.push(x));
    line.forEach(x => x.removeFromParent());
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0.25, 0);
    if (s.fig) s.fig.g.visible = false;
    s.scene.add(o);
    return {
      s,
      o,
      done: () => {
        s.scene.remove(o);
        if (s.fig) s.fig.g.visible = true;
      },
    };
  });
// ---------- without holding anything up ----------
const PATIENCE = 60; // how often figSoon looks whether a step is done before it goes on regardless
/**
 * figPic in small steps, for a battle and for the page before it: call it again (a frame or more
 * later) while it gives null. The graphics chip builds the figure's shaders, then draws it, beside
 * the page; each step begins only once the last is done, so that nothing waits for it.
 * @param {Champion} c @returns {string | null}
 */
export function figSoon(c) {
  const key = figKey(c);
  if (!figReady() || pics.has(key) || ST?.host || document.querySelector('#atelier[open]'))
    return figPic(c);
  try {
    const s = pose(c),
      gl = s.ren.getContext();
    if (!s.soon) {
      s.soon = { drawn: null, looks: 0 };
      s.ren.compile(s.scene, s.cam);
      return null;
    }
    const now = s.soon,
      done = now.drawn
        ? gl.getSyncParameter(now.drawn, gl.SYNC_STATUS) === gl.SIGNALED
        : s.ren.info.programs.every((/** @type {any} */ p) => p.isReady());
    if (!done && ++now.looks < PATIENCE) return null;
    if (!now.drawn) {
      render(s);
      now.drawn = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (now.drawn) return null;
    }
  } catch (e) {
    console.warn('A champion figure could not be drawn ahead:', e);
  }
  return figPic(c);
}
/**
 * What draws the pictures a battle shows of these champions, for js/ahead.js: one of each, and one
 * of the first one's face close up. Those kept already are left out. (true: not done yet)
 * @param {Champion[]} team @returns {(() => boolean)[]}
 */
export function figJobs(team) {
  if (!team.length || !figReady()) return [];
  const jobs = team.filter(c => !pics.has(figKey(c))).map(c => () => figSoon(c) === null);
  if (!pics.has('face|' + figKey(team[0])))
    jobs.push(() => {
      figFace(team[0]);
      return false;
    });
  return jobs;
}
// Shows champion c's live figure in host (an element sized by the page), idling; a finger
// turns it. Gives false (and shows nothing) without 3D or before the art has loaded.
export function figMount(/** @type {HTMLElement} */ host, /** @type {Champion} */ c) {
  if (document.querySelector('#atelier[open]') && !host.closest('#atelier')) return false;
  if (!figReady()) return false;
  try {
    const s = pose(c);
    if (s.c !== c) s.yaw = -0.35;
    s.c = c;
    const wide = fill3d(s, host);
    s.cam.zoom = Math.min(1, wide / 0.52); // (a narrow place shows the arms too)
    s.cam.updateProjectionMatrix();
    return true;
  } catch (e) {
    console.warn('A champion figure could not be shown:', e);
    return false;
  }
}
// The stage's picture fills host and goes on being drawn there; gives its width over its height.
function fill3d(/** @type {Stage} */ s, /** @type {HTMLElement} */ host) {
  s.host = host;
  const cv = s.ren.domElement;
  if (cv.parentNode !== host) host.appendChild(cv);
  const r = host.getBoundingClientRect(),
    dpr = Math.min(2, window.devicePixelRatio || 1),
    w = Math.max(60, Math.round(r.width)),
    h = Math.max(90, Math.round(r.height));
  s.ren.setPixelRatio(dpr);
  s.ren.setSize(w, h, false);
  if (!s.raf) s.raf = requestAnimationFrame(tick);
  return (s.cam.aspect = w / h);
}
/**
 * Shows item it's own model in host, as large as it fits; a finger turns it. Gives false (and shows
 * nothing) if it has none, or it is not here yet. The next champion shown takes its place.
 */
export function figItem(/** @type {HTMLElement} */ host, /** @type {any} */ it) {
  if (document.querySelector('#atelier[open]') || !figReady() || !modelHere(it)) return false;
  try {
    const s = stage(),
      key = 'item|' + it.b;
    if (s.fig?.key !== key) {
      clear(s);
      const g = new THREE.Group(),
        m = itemModel(it);
      m.rotation.y = ((GEAR3D[it.b].show || 0) * Math.PI) / 2;
      m.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(m),
        size = box.getSize(new THREE.Vector3());
      m.position.sub(box.getCenter(new THREE.Vector3()));
      g.add(m);
      s.scene.add(g);
      s.fig = { key, g, size, mixer: { update() {}, stopAllAction() {} } };
      s.yaw = -0.35;
    }
    s.c = null;
    const wide = fill3d(s, host),
      { x, y, z } = s.fig?.size || new THREE.Vector3(1, 1, 1),
      // (Turned about, it needs room for its widest side.)
      far = (Math.max(y, Math.max(x, z) / wide) * 0.57) / Math.tan((s.cam.fov * Math.PI) / 360);
    s.cam.position.set(0, far * 0.06, far + Math.max(x, z) / 2);
    s.cam.lookAt(0, 0, 0);
    s.cam.zoom = 1;
    s.cam.updateProjectionMatrix();
    return true;
  } catch (e) {
    console.warn('A model could not be shown:', e);
    return false;
  }
}
// The live figure idles while it is on the page; once its page closes it stops drawing.
function tick(/** @type {number} */ now) {
  const s = ST;
  if (!s) return;
  s.raf = 0;
  if (!s.host || !s.host.isConnected || s.host.closest('[hidden]') || !s.fig || s.broken) {
    s.host = null;
    s.cam.zoom = 1;
    if (!s.c) clear(s); // (gear is not kept: the next to be shown is a champion)
    // The stage goes back to the picture size, for the cards.
    s.ren.setPixelRatio(1);
    s.ren.setSize(FIG.w, FIG.h, false);
    s.cam.aspect = FIG.w / FIG.h;
    s.cam.updateProjectionMatrix();
    return;
  }
  // The model of something they wear has come (js/wornmodels.js): they are drawn anew.
  if (s.c && s.fig.key !== figKey(s.c)) return void figMount(s.host, s.c);
  if (!turnShown() && now - s.last >= 1000 / FIG.fps - 2) {
    // Settings > Animations off: the figure stands still.
    if (SET.anim !== false) s.fig.mixer.update(Math.min(0.1, (now - s.last) / 1000));
    s.last = now;
    render(s);
    FIG_SHOWN.n++;
  }
  s.raf = requestAnimationFrame(tick);
}
// A finger (or mouse) dragged sideways over the figure turns it.
function turnable(/** @type {HTMLCanvasElement} */ cv) {
  /** @type {number | null} */
  let x0 = null;
  cv.addEventListener('pointerdown', e => {
    x0 = e.clientX;
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (x0 === null || !ST) return;
    ST.yaw += (e.clientX - x0) * FIG.turn;
    x0 = e.clientX;
  });
  const up = () => (x0 = null);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
}
