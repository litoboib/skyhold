// Stonebridge, the town (docs/proposals/TOWN_IN_GAME.md, section 7): the Great Square district in
// 3D, shown in the Town's street view (js/townwalk.js) whenever the 3D view can run, and walked by
// your champion with the town's own rules (js/stonebridgewalk.js). Its places, lots and portal are in
// js/square3dplaces.js; a tap on one walks there and opens its panel. The owner's models
// (scripts/townpacks.mjs) are downloaded by the installable app behind a loading screen; the
// single-file game has none of them and shows grey shapes in their places. Beside it:
// js/square3dbuild.js (building the scene), js/square3dground.js, js/square3dlife.js,
// js/square3dkeepers.js, js/square3dsight.js (what is drawn or fades) and js/square3dview.js (the
// camera's buttons, pinch and taps).
import { roadGate, trail } from './road.js';
import { LANDMARKS as gatePoints } from './stonebridgelanes.js';
import { t } from './text.js';
import { allC, have } from './core.js';
import { SET } from './settings.js';
import { edgeLeft, heightAt } from './stonebridgeground.js';
import { route } from './stonebridgeroute.js';
import { steer, walk } from './stonebridgewalk.js';
import { T3, t3Ensure, t3Verify } from './town3d.js';
import { CAM3, camAim, t3Fit } from './town3dcam.js';
import { t3Free } from './town3dfree.js';
import { GROWN } from './stonebridge.js';
import { d3Suit } from './delve3dpaint.js';
import { t3Man, t3Pace, t3Stale, townTall } from './town3dfig.js';
import { shadeBody, shadeFor } from './shade3d.js';
import { TW, twStop } from './townwalk.js';
import { twPanel, twReach } from './townwalkpanel.js';
import { sqWorks } from './square3dworks.js';
import { sqNight } from './square3dnight.js';
import { folkStep } from './townsfolk.js';
import { sqFolk, sqFolkAt, sqFolkMove, sqFootShade, sqOverlay } from './square3dfolk.js';
import { talkView } from './square3doutline.js';
import { sbPick, sbPlaces, sbPlacesStep } from './square3dplaces.js';
import { animateSquare, sqBuild, sqLoadShow } from './square3dbuild.js';
import { sqKeepers } from './square3dkeepers.js';
import { lens, controls } from './square3dview.js';
import { crowdDraw, clearSight } from './square3dsight.js';

// How fast your champion runs (units a second), where they start: just south of the fountain; and
// how long the loading screen waits for the models at most (ms), and how near they must stand for it
// to wait for them (units): further than the camera sees as the town opens.
export const SQV = { speed: 4.5, start: [0, 11], wait: 20000, near: 22 };
/**
 * Stonebridge's view. open: it is the town's view; host: the street view it draws in; dir: the
 * stick's or the arrow keys' direction (x, z), or null; path: corners to walk to after a tap;
 * arrive: a place was tapped, and its panel opens when your champion gets there; slip: the way
 * round something small they are on while steered (steer(), js/stonebridgewalk.js).
 * @type {{ open: boolean, host: HTMLElement | null, arrive: boolean, dir: number[] | null,
 *   path: [number, number][], x: number, z: number,
 *   scene: any, cam: any, sun: any, fig: any, look: any, raf: number, last: number,
 *   loading: number, loaded: number, near: number, nearLoaded: number, steps: any, standIns: Record<string, any>, yaw: number,
 *   mv: boolean, stuck: boolean, slip: import('./stonebridgewalk.js').Slip | null, keepers: any[] }}
 */
export const SQ = {
  open: false,
  host: null,
  arrive: false,
  dir: null,
  path: [],
  x: SQV.start[0],
  z: SQV.start[1],
  scene: null,
  cam: null,
  sun: null,
  fig: null,
  look: null,
  raf: 0,
  last: 0,
  loading: 0,
  loaded: 0,
  near: 0,
  nearLoaded: 0,
  steps: null,
  standIns: {},
  yaw: Math.PI,
  mv: false,
  stuck: false,
  slip: null,
  keepers: [],
};
// Your champion: the one you walk as (js/townwalk.js), drawn again when you choose another.
export function sqFig() {
  const c = (TW && TW.you && TW.you.c) || allC()[0];
  if (!c || (SQ.fig && !t3Stale(SQ.fig, c))) return;
  if (SQ.fig) {
    SQ.scene.remove(SQ.fig.g);
    t3Free(SQ.fig.g);
  }
  const f = t3Man({ c, x: 0, y: 0 }, SQ.scene);
  d3Suit(f.o, c, true); // (what they wear is one thing to draw, as with everyone in the street)
  townTall(f);
  shadeBody(f.g);
  f.ring.material.color.set('#ffd34d');
  SQ.fig = f;
}
// ---------- open and close ----------
/**
 * Puts Stonebridge in the street view (host, js/townwalk.js): true when it can be shown there (the
 * 3D view runs), else false and the flat streets are drawn instead. Its scene is built once, when
 * the 3D art is ready, and kept while you are elsewhere in the game.
 */
export function sqMount(/** @type {HTMLElement} */ host) {
  if (!t3Ensure()) return (SQ.open = false);
  have(T3);
  SQ.open = true;
  SQ.host = host;
  const cv = T3.ren.domElement;
  if (cv.parentNode !== host) host.prepend(cv);
  if (controls.parentNode !== host) host.append(controls);
  if (!SQ.scene && !T3.ready) {
    SQ.loading = SQ.near = 1;
    SQ.loaded = SQ.nearLoaded = 0;
  }
  sqLoadShow();
  return true;
}
// ---------- every frame (from the street view's loop) ----------
export function sqFrame(/** @type {number} */ dt) {
  have(T3);
  if (!SQ.scene) {
    if (!T3.ready) return;
    sqBuild();
  }
  sqStep(dt);
  // Your champion as the rest of the town sees them (js/townsfolk.js).
  Object.assign(TW.you, { x: SQ.x, z: SQ.z, mv: SQ.mv });
  folkStep(dt);
  sqDraw(dt);
}
/** Stands your champion at a spot at once (walking as someone else, who is already there). */
export function sqStand(/** @type {number} */ x, /** @type {number} */ z) {
  Object.assign(SQ, { x, z, path: [], arrive: false, stuck: false, slip: null });
}
/**
 * Goes to a place (a tap on it, its button when near, the Enter key): walks to its front, where
 * its panel opens.
 * @param {import('./square3dplaces.js').SbPlace} place
 */
export function sqGo(place, guided = false) {
  if (TW) {
    TW.sel = place.q ? { q: place.q } : { pr: place.pr };
    TW.sel.door = place.door;
    const { min, max } = place.box;
    TW.sel.mid = [(min.x + max.x) / 2, (min.z + max.z) / 2];
  }
  followDoor(place.door, place.q?.n || place.pr?.n, guided);
}
export function sqLandmark(
  /** @type {typeof import('./stonebridgelanes.js').LANDMARKS[number]} */ point,
) {
  if (!TW || !SQ.open) return;
  TW.sel = { landmark: point.key, door: point.door };
  followDoor(point.door, t(point.key), true);
}
function followDoor(door, name, guided) {
  if (TW) {
    TW.guide = false;
    TW.pickWho = false;
    TW.msg = guided
      ? `<span class="sqWalking"><span>${t('walk.heading', { name })}<small id="sqTime"></small></span><button class="cta" data-ta="stop">${t('walk.stop')}</button></span>`
      : '';
    twPanel();
  }
  SQ.stuck = false;
  SQ.arrive = true;
  SQ.path = route(SQ.x, SQ.z, door[0], door[1]);
  if (!SQ.path.length) sqArrive();
  else if (guided) updateWalkTime();
}
// Count the actual route around walls, including every remaining corner.
export function walkSeconds(/** @type {[number,number][]} */ path) {
  let x = SQ.x,
    z = SQ.z,
    total = 0;
  for (const [tx, tz] of path) {
    total += Math.hypot(tx - x, tz - z);
    x = tx;
    z = tz;
  }
  return Math.max(1, Math.ceil(total / SQV.speed));
}
function updateWalkTime() {
  const label = document.getElementById('sqTime');
  if (!label) return;
  const seconds = walkSeconds(SQ.path);
  if (label.dataset.seconds !== String(seconds)) {
    label.dataset.seconds = String(seconds);
    label.textContent = t('walk.time', { seconds });
  }
}
/**
 * Goes to someone in town: they stop and wait, and the talk panel opens beside them.
 * @param {import('./townsfolk.js').Folk} m
 */
export function sqMeet(m) {
  TW.sel = { m };
  TW.guide = false;
  TW.pickWho = false;
  TW.msg = '';
  twPanel();
  const d = Math.hypot(SQ.x - m.x, SQ.z - m.z),
    k = 0.95 / (d || 1);
  SQ.stuck = false;
  SQ.arrive = true;
  SQ.path = d < 1.3 ? [] : route(SQ.x, SQ.z, m.x + (SQ.x - m.x) * k, m.z + (SQ.z - m.z) * k);
  if (!SQ.path.length) sqArrive();
}
// At a tapped place: its panel opens (js/townwalk.js).
function sqArrive() {
  if (!SQ.arrive) return;
  SQ.arrive = false;
  // An empty route can mean either arrival or failure. Never open a
  // destination remotely when the approach was blocked.
  const door = TW?.sel?.door;
  if (door && Math.hypot(SQ.x - door[0], SQ.z - door[1]) > 1.3) {
    TW.sel = null;
    TW.msg = t('walk.noPath');
    return twPanel();
  }
  // Turned to whoever you came to talk to, or to the place you came to.
  const m = TW?.sel?.m,
    [mx, mz] = m ? [m.x, m.z] : TW?.sel?.mid || [];
  if (mx !== undefined) SQ.yaw = Math.atan2(mx - SQ.x, mz - SQ.z);
  twReach();
}
// Your champion walks: the stick or the keys steer, else they follow the corners of a tap's way.
export function sqStep(/** @type {number} */ dt) {
  const x0 = SQ.x,
    z0 = SQ.z,
    sp = SQV.speed * dt;
  if (!SQ.dir) SQ.slip = null;
  if (SQ.dir) {
    SQ.path = [];
    // Steering also dismisses Walk as when no destination is selected.
    if (TW && (TW.sel || TW.pickWho || TW.guide)) {
      SQ.arrive = false;
      TW.sel = null;
      TW.guide = false;
      TW.pickWho = false;
      TW.msg = '';
      twPanel();
    }
    const [dx, dz] = SQ.dir,
      c = Math.cos(lens.angle),
      s = Math.sin(lens.angle);
    const p = steer(SQ.x, SQ.z, (dx * c + dz * s) * sp, (dz * c - dx * s) * sp, SQ.slip);
    SQ.slip = p.slip;
    SQ.x = p.x;
    SQ.z = p.z;
  } else if (SQ.path.length) {
    const left = () => Math.hypot(SQ.path[0][0] - SQ.x, SQ.path[0][1] - SQ.z);
    // At a corner: on towards the next one in this same step, never standing still for it.
    while (SQ.path.length && left() < 0.12) SQ.path.shift();
    if (!SQ.path.length) sqArrive();
    else {
      const [tx, tz] = SQ.path[0],
        d = left();
      const k = Math.min(d, sp) / d,
        p = walk(SQ.x, SQ.z, (tx - SQ.x) * k, (tz - SQ.z) * k);
      // Stopped short (nudged off the way): look for a way again from here, once.
      if (Math.hypot(p.x - SQ.x, p.z - SQ.z) < 1e-4) {
        const goal = SQ.path[SQ.path.length - 1];
        SQ.path = SQ.stuck ? [] : route(SQ.x, SQ.z, goal[0], goal[1]);
        SQ.stuck = true;
        if (!SQ.path.length) sqArrive();
      } else SQ.stuck = false;
      SQ.x = p.x;
      SQ.z = p.z;
    }
  }
  if (SQ.arrive && SQ.path.length && TW?.sel?.door) updateWalkTime();
  const dx = SQ.x - x0,
    dz = SQ.z - z0;
  SQ.mv = Math.hypot(dx, dz) > 1e-4;
  if (SQ.mv) SQ.yaw = Math.atan2(dx, dz);
}
function sqDraw(/** @type {number} */ dt) {
  have(T3);
  const host = SQ.host;
  if (!host || !host.isConnected) return;
  // Back from a room or a battle, which drew in the same 3D view: take it back.
  if (T3.ren.domElement.parentNode !== host) host.prepend(T3.ren.domElement);
  sqFig();
  sbPlaces(SQ.scene);
  sqWorks(SQ.scene);
  sqNight(SQ.scene, dt);
  const W = host.clientWidth,
    H = host.clientHeight,
    f = SQ.fig;
  if (!W || !H || !f) return;
  t3Fit(W, H);
  const y = heightAt(SQ.x, SQ.z);
  f.g.position.set(SQ.x, y, SQ.z);
  let turn = SQ.yaw - f.o.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  f.o.rotation.y += turn * Math.min(1, dt * 12);
  t3Pace(f, SQ.mv ? 'run' : 'idle');
  if (SET.anim !== false) f.mixer.update(dt);
  sqFolk(SQ.scene, dt);
  // The camera eases after your champion, up and down the stairs too.
  const look = SQ.look,
    k = Math.min(1, dt * 5);
  look.x += (SQ.x - look.x) * k;
  look.y += (y - look.y) * k;
  look.z += (SQ.z - look.z) * k;
  // At the same part of your champion's body as in a battle, however the view is turned.
  const aim = look.clone();
  aim.y += CAM3.body * 1.3 * GROWN;
  camAim(SQ.cam, W, H, aim);
  // As far back as the zoom says. Tap rays use this same camera.
  const offset = SQ.cam.position.sub(aim).multiplyScalar(lens.distance);
  offset.x = offset.z * Math.sin(lens.angle);
  offset.z *= Math.cos(lens.angle);
  offset.add(aim);
  SQ.cam.lookAt(aim);
  talkView(SQ.cam, W, H, dt);
  SQ.cam.updateMatrixWorld();
  SQ.sun.position.set(look.x - 9, look.y + 22, look.z + 12);
  SQ.sun.target.position.copy(look);
  shadeFor(SQ.sun, SQ.cam);
  sqFolkMove();
  sqKeepers(dt);
  sqFootShade(SQ.scene, f.g, SQ.keepers);
  clearSight(SQ.cam, y);
  crowdDraw();
  sbPlacesStep(dt, SQ.x, y, SQ.z, SQ.cam);
  animateSquare?.(dt);
  T3.ren.render(SQ.scene, SQ.cam);
  sqOverlay(SQ.cam, W, H, SQ.arrive && TW?.sel?.door ? SQ.path : []);
  // The Mist closes in at the edge of the district.
  host.classList.toggle('mistEdge', edgeLeft(SQ.x, SQ.z) < 1);
  // A picture that stays blank turns 3D off (js/town3d.js).
  t3Verify();
}
// A tap on the view: on someone or on a place, walk to them.
export function sqTap(/** @type {number} */ px, /** @type {number} */ py) {
  if (!SQ.open || !SQ.cam) return;
  const r = /** @type {HTMLElement} */ (SQ.host).getBoundingClientRect(),
    ray = new THREE.Raycaster();
  const who = sqFolkAt(px - r.left, py - r.top);
  if (who) return sqMeet(who);
  ray.setFromCamera(
    new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1),
    SQ.cam,
  );
  const gate = gatePoints.find(p => p.key === 'sbm.gate.' + trail.gate);
  if (gate && roadGate(trail.gate) && Math.hypot(SQ.x - gate.door[0], SQ.z - gate.door[1]) < 18) {
    const [x, z] = gate.door;
    if (
      ray.ray.intersectsBox(
        new THREE.Box3(new THREE.Vector3(x - 2, -1, z), new THREE.Vector3(x + 2, 5, z + 3)),
      )
    )
      return sqLandmark(gate);
  }
  // A place (a building, a lot, the portal, a stall): walk to its front, and open its panel there.
  const place = sbPick(ray.ray);
  if (place) return sqGo(place);
  // Open ground: nothing to go to (the stick walks, js/stick.js), as in the town before; an open
  // panel closes.
  twStop();
}
