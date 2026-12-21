// A preview of Stonebridge in the game (docs/proposals/TOWN_IN_GAME.md, step 4): the Great
// Square district in 3D, walked by your champion with the town's own rules (js/stonebridge.js).
// Turned on in Settings; the Town's streets keep a button for it. The owner's models
// (scripts/townpacks.mjs) are downloaded by the installable app behind a loading screen; the
// single-file game has none of them and shows grey shapes in their places. Nothing here
// changes the save: it is a walk only.
import { t } from './text.js';
import { allC, have } from './core.js';
import { byId } from './dom.js';
import { SET } from './settings.js';
import { PLACES } from './stonebridgeplaces.js';
import { STAIRS, TERRACE, heightAt, route, walk } from './stonebridge.js';
import { PACK_WAIT, T3, camAim, gfxLight, gfxSkip, t3DrawnTex, t3Free, t3Fit } from './town3d.js';
import { t3Man } from './town3dfig.js';
import { TW } from './townwalk.js';
import { draw } from './ui.js';

// How far out the district reaches (its places are within 52 of the middle), how fast your
// champion runs (units a second) and where they start: just south of the fountain.
const SQV = { reach: 58, speed: 4.5, start: [0, 11] };
// The people who keep the shops: their model (assets/packs/town-<model>.glb), the building they
// stand in, where in it (across and along its open front, as parts of its half-width and
// half-depth: 0, 0 is its middle, 0, 1 its front edge), the animation they stand with and the one
// they greet with when your champion comes within greet units.
export const KEEPERS = [
  {
    model: 'npc-blacksmith',
    at: 'blacksmith',
    spot: [-0.3, 0.72],
    idle: 'idle',
    hello: 'agree',
    greet: 4,
  },
];
/**
 * The preview while open. dir: the stick's or the arrow keys' direction (x, z), or null; path:
 * corners to walk to after a tap.
 * @type {{ open: boolean, dir: number[] | null, path: [number, number][], x: number, z: number,
 *   scene: any, cam: any, sun: any, fig: any, look: any, raf: number, last: number,
 *   loading: number, loaded: number, steps: any, standIns: Record<string, any>, yaw: number,
 *   mv: boolean, stuck: boolean, keepers: any[] }}
 */
export const SQ = {
  open: false,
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
  steps: null,
  standIns: {},
  yaw: Math.PI,
  mv: false,
  stuck: false,
  keepers: [],
};
// The preview can be offered: turned on in Settings, with the 3D town running.
export const sqAvail = () => SET.sq === true && !!T3 && T3.ready;

// Where a town model is downloaded from: the installable app lists its copies (with the
// champions' models), the game run from source reads them from assets/packs/, the single file
// has none.
function townUrl(/** @type {string} */ name) {
  const w = /** @type {{ SKYHOLD_PACKS?: Record<string, string> }} */ (
    /** @type {unknown} */ (window)
  );
  if (w.SKYHOLD_PACKS) return w.SKYHOLD_PACKS['town-' + name] || null;
  if (typeof __BUILD__ !== 'undefined') return null;
  return 'assets/packs/town-' + name + '.glb';
}
// A place's matrix (js/stonebridgeplaces.js keeps 12 numbers, the last row left out).
function placeMatrix(/** @type {number[]} */ m) {
  return new THREE.Matrix4().fromArray([
    m[0],
    m[1],
    m[2],
    0,
    m[3],
    m[4],
    m[5],
    0,
    m[6],
    m[7],
    m[8],
    0,
    m[9],
    m[10],
    m[11],
    1,
  ]);
}
const lambert = (/** @type {number} */ c, /** @type {any} */ map = null) =>
  new THREE.MeshLambertMaterial({ color: c, map });
function solid(geo, mat, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
// Cobbles: one tile of rounded stones, repeated over the ground.
function cobbles(/** @type {number} */ across, /** @type {number} */ tint) {
  const tex = t3DrawnTex(
    128,
    128,
    g => {
      let seed = 7;
      const r = () => (seed = (seed * 9301 + 49297) % 233280) / 233280,
        s = 16;
      g.fillStyle = '#6f6a61';
      g.fillRect(0, 0, 128, 128);
      for (let row = 0; row < 8; row++)
        for (let col = -1; col < 8; col++) {
          const x = (col + (row % 2) * 0.5) * s + s / 2,
            y = row * s + s / 2,
            v = 128 + Math.floor(r() * 30);
          for (const dx of [0, 128, -128]) {
            g.fillStyle = `rgb(${v},${v + 1},${v - 4})`;
            g.beginPath();
            g.ellipse(x + dx, y, s * 0.47, s * 0.45, (r() - 0.5) * 0.6, 0, Math.PI * 2);
            g.fill();
          }
        }
    },
    { sharp: true },
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(across / 2, across / 2);
  return lambert(tint, tex);
}
// ---------- building the district ----------
function sqBuild() {
  have(T3);
  const scene = new THREE.Scene(),
    R = SQV.reach,
    sky = 0x9fb4c8;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 30, 66);
  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a3c2c, 1.2),
    sun = new THREE.DirectionalLight(0xffe6c0, 2.3);
  gfxLight(sun, 2048);
  Object.assign(sun.shadow.camera, {
    left: -18,
    right: 18,
    top: 18,
    bottom: -18,
    near: 1,
    far: 70,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);
  // The ground, the square's paving and the north terrace (its top, its front and its sides).
  const ground = solid(new THREE.CircleGeometry(R, 64), cobbles(R * 2, 0xa8a294), false);
  ground.rotation.x = -Math.PI / 2;
  const square = solid(new THREE.CircleGeometry(20, 64), cobbles(40, 0xc2bcae), false);
  square.rotation.x = -Math.PI / 2;
  square.position.y = 0.01;
  const T = TERRACE,
    span = (((T.to - T.from) % 360) + 360) % 360,
    deg = Math.PI / 180,
    top = solid(
      new THREE.RingGeometry(T.edge, R, 64, 1, (90 - T.to) * deg, span * deg),
      cobbles(R * 2, 0xa8a294),
      false,
    ),
    stone = lambert(0x8b867c);
  top.rotation.x = -Math.PI / 2;
  top.position.y = T.height + 0.01;
  stone.side = THREE.DoubleSide;
  const front = solid(
    new THREE.CylinderGeometry(
      T.edge,
      T.edge,
      T.height,
      64,
      1,
      true,
      (180 - T.to) * deg,
      span * deg,
    ),
    stone,
  );
  front.position.y = T.height / 2;
  scene.add(ground, square, top, front);
  for (const b of [T.from, T.to]) {
    const len = R - T.edge,
      side = solid(new THREE.BoxGeometry(0.3, T.height, len), stone),
      mid = T.edge + len / 2;
    side.position.set(Math.sin(b * deg) * mid, T.height / 2, -Math.cos(b * deg) * mid);
    side.rotation.y = -b * deg;
    scene.add(side);
  }
  // The stairs, as plain steps (hidden once the stair models have come).
  const steps = [];
  for (const s of STAIRS) {
    if (Math.hypot(s.x, s.z) > R) continue;
    const h = s.top - s.bottom,
      n = Math.round(Math.abs(h) / s.rise),
      run = s.len / n;
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * run,
        tall = h - i * (h / n),
        g = new THREE.BoxGeometry(s.width, tall, run);
      g.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(s.x + s.dx * d, s.bottom + tall / 2, s.z + s.dz * d),
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            Math.atan2(-s.dx, -s.dz),
          ),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      steps.push(g);
    }
  }
  SQ.steps = solid(THREE.mergeGeometries(steps), lambert(0xa29c90));
  scene.add(SQ.steps);
  // Every building, stall, tree and lamp: a grey shape the size of its model until the model
  // arrives (one shape a kind, so each can go when its model comes).
  SQ.standIns = {};
  const byKind = /** @type {Record<string, number[][]>} */ ({});
  for (const [name, ...m] of PLACES.placed) (byKind[name] = byKind[name] || []).push(m);
  for (const [name, list] of Object.entries(byKind)) {
    if (/^stair-/.test(name)) continue;
    const b = PLACES.models[name].box,
      geos = list.map(m => {
        const g = new THREE.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
        g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
        return g.applyMatrix4(placeMatrix(m));
      });
    const o = solid(THREE.mergeGeometries(geos), lambert(0x9a9890));
    SQ.standIns[name] = o;
    scene.add(o);
  }
  // Your champion.
  const c = (TW && TW.you && TW.you.c) || allC()[0],
    f = t3Man({ c, x: 0, y: 0 }, scene);
  f.ring.material.color.set('#ffd34d');
  SQ.fig = f;
  SQ.scene = scene;
  SQ.sun = sun;
  SQ.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 120);
  SQ.look = new THREE.Vector3(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
  sqModels(byKind);
}
// Downloads the owner's models (where there are any) and puts each in all its places.
function sqModels(/** @type {Record<string, number[][]>} */ byKind) {
  const names = Object.keys(byKind).filter(n => townUrl(n)),
    keepers = KEEPERS.filter(k => townUrl(k.model) && byKind[k.at]);
  SQ.loading = names.length + keepers.length;
  SQ.loaded = 0;
  sqLoadShow();
  if (!names.length) return;
  const loader = new THREE.GLTFLoader();
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  // Pictures through image elements, as for the champions' models (js/town3d.js).
  loader.register(p => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'skyhold_image_textures' };
  });
  const scene = SQ.scene,
    stairs = { 'stair-grand': false, 'stair-small': false },
    done = () => {
      SQ.loaded++;
      sqLoadShow();
    };
  for (const name of names)
    Promise.race([
      loader.loadAsync(/** @type {string} */ (townUrl(name))),
      new Promise(ok => setTimeout(ok, PACK_WAIT)),
    ])
      .then(g => {
        if (!g || SQ.scene !== scene) return;
        const tint = PLACES.models[name].tint;
        g.scene.traverse(o => {
          if (!o.isMesh) return;
          o.material = new THREE.MeshLambertMaterial({ map: o.material.map });
          o.material.color.setScalar(tint);
          o.castShadow = o.receiveShadow = true;
        });
        for (const m of byKind[name]) {
          const o = g.scene.clone();
          o.matrixAutoUpdate = false;
          o.matrix.copy(placeMatrix(m));
          o.matrixWorldNeedsUpdate = true;
          scene.add(o);
        }
        const s = SQ.standIns[name];
        if (s) {
          scene.remove(s);
          t3Free(s);
          delete SQ.standIns[name];
        }
        if (name in stairs) {
          stairs[name] = true;
          if (stairs['stair-grand'] && stairs['stair-small']) SQ.steps.visible = false;
        }
      })
      .catch(e => console.warn('Town model ' + name + ' failed to load:', e))
      .finally(done);
  for (const k of keepers)
    Promise.race([
      loader.loadAsync(/** @type {string} */ (townUrl(k.model))),
      new Promise(ok => setTimeout(ok, PACK_WAIT)),
    ])
      .then(g => {
        if (g && SQ.scene === scene) sqKeeper(k, g, byKind[k.at][0]);
      })
      .catch(e => console.warn('Town model ' + k.model + ' failed to load:', e))
      .finally(done);
}
// A shopkeeper in their building, facing out of its front, as tall as your champion.
function sqKeeper(
  /** @type {typeof KEEPERS[number]} */ k,
  /** @type {any} */ g,
  /** @type {number[]} */ place,
) {
  const m = placeMatrix(place),
    box = PLACES.models[k.at].box,
    local = new THREE.Vector3(
      (box[0] + box[3]) / 2 + ((box[3] - box[0]) / 2) * k.spot[0],
      0,
      (box[2] + box[5]) / 2 + ((box[5] - box[2]) / 2) * k.spot[1],
    ).applyMatrix4(m),
    front = new THREE.Vector3(0, 0, 1).transformDirection(m),
    o = g.scene;
  o.traverse((/** @type {any} */ p) => {
    if (!p.isMesh) return;
    p.material = new THREE.MeshLambertMaterial({ map: p.material.map });
    p.castShadow = p.receiveShadow = true;
    p.frustumCulled = false;
  });
  o.updateMatrixWorld(true);
  const own = new THREE.Box3().setFromObject(o),
    tall = new THREE.Box3().setFromObject(SQ.fig ? SQ.fig.g : o),
    h = tall.isEmpty() ? 1.75 : tall.max.y - tall.min.y,
    holder = new THREE.Group();
  o.scale.setScalar(h / (own.max.y - own.min.y || 1));
  o.position.y = -own.min.y * o.scale.y;
  holder.add(o);
  holder.position.set(local.x, heightAt(local.x, local.z), local.z);
  holder.rotation.y = Math.atan2(front.x, front.z);
  SQ.scene.add(holder);
  const mixer = new THREE.AnimationMixer(o),
    clip = (/** @type {string} */ n) =>
      g.animations.find((/** @type {any} */ a) => a.name === n) || g.animations[0],
    act = {
      idle: g.animations.length ? mixer.clipAction(clip(k.idle)) : null,
      hello: g.animations.length ? mixer.clipAction(clip(k.hello)) : null,
    };
  if (act.idle) act.idle.play();
  if (act.hello) {
    act.hello.setLoop(THREE.LoopOnce, 1);
    act.hello.clampWhenFinished = false;
    // Back to standing once the greeting is done.
    mixer.addEventListener('finished', () => {
      if (act.idle) act.idle.reset().fadeIn(0.3).play();
      if (act.hello) act.hello.fadeOut(0.3);
    });
  }
  SQ.keepers.push({ k, holder, mixer, act, near: false });
}
// Each shopkeeper stands; one greets your champion as they come up to the shop.
function sqKeepers(/** @type {number} */ dt) {
  for (const p of SQ.keepers) {
    const near =
      Math.hypot(p.holder.position.x - SQ.x, p.holder.position.z - SQ.z) < p.k.greet + 0.5;
    if (near && !p.near && p.act.hello && p.act.idle) {
      p.act.hello.reset().fadeIn(0.3).play();
      p.act.idle.fadeOut(0.3);
    }
    p.near = near;
    if (SET.anim !== false) p.mixer.update(dt);
  }
}
// The loading screen: shown until every model has come (or given up on).
function sqLoadShow() {
  const box = byId('sqload'),
    waiting = SQ.loaded < SQ.loading;
  box.hidden = !waiting;
  if (!waiting) return;
  byId('sqloadn').textContent = t('sq.loaded', { n: SQ.loaded, all: SQ.loading });
  /** @type {HTMLElement} */ (box.querySelector('s')).style.width =
    Math.round((SQ.loaded / SQ.loading) * 100) + '%';
}
// ---------- open and close ----------
export function sqOpen() {
  if (!sqAvail() || SQ.open) return;
  have(T3);
  const host = byId('sqv');
  SQ.open = true;
  SQ.dir = null;
  SQ.path = [];
  host.hidden = false;
  host.prepend(T3.ren.domElement);
  sqBuild();
  SQ.last = 0;
  SQ.raf = requestAnimationFrame(sqLoop);
  byId('sqback').focus();
}
export function sqClose() {
  if (!SQ.open) return;
  SQ.open = false;
  cancelAnimationFrame(SQ.raf);
  byId('sqv').hidden = true;
  if (SQ.scene) t3Free(SQ.scene);
  SQ.scene = SQ.fig = SQ.steps = null;
  SQ.standIns = {};
  SQ.keepers = [];
  draw();
}
// ---------- every frame ----------
function sqLoop(/** @type {number} */ now) {
  if (!SQ.open) return;
  SQ.raf = requestAnimationFrame(sqLoop);
  if (gfxSkip(now, SQ.last) || document.hidden) return;
  const dt = Math.min(0.05, SQ.last ? (now - SQ.last) / 1000 : 0);
  SQ.last = now;
  sqStep(dt);
  sqDraw(dt);
}
// Your champion walks: the stick or the keys steer, else they follow the corners of a tap's way.
export function sqStep(/** @type {number} */ dt) {
  const x0 = SQ.x,
    z0 = SQ.z,
    sp = SQV.speed * dt;
  if (SQ.dir) {
    SQ.path = [];
    const p = walk(SQ.x, SQ.z, SQ.dir[0] * sp, SQ.dir[1] * sp);
    SQ.x = p.x;
    SQ.z = p.z;
  } else if (SQ.path.length) {
    const [tx, tz] = SQ.path[0],
      d = Math.hypot(tx - SQ.x, tz - SQ.z);
    if (d < 0.12) SQ.path.shift();
    else {
      const k = Math.min(d, sp) / d,
        p = walk(SQ.x, SQ.z, (tx - SQ.x) * k, (tz - SQ.z) * k);
      // Stopped short (nudged off the way): look for a way again from here, once.
      if (Math.hypot(p.x - SQ.x, p.z - SQ.z) < 1e-4) {
        const goal = SQ.path[SQ.path.length - 1];
        SQ.path = SQ.stuck ? [] : route(SQ.x, SQ.z, goal[0], goal[1]);
        SQ.stuck = true;
      } else SQ.stuck = false;
      SQ.x = p.x;
      SQ.z = p.z;
    }
  }
  const dx = SQ.x - x0,
    dz = SQ.z - z0;
  SQ.mv = Math.hypot(dx, dz) > 1e-4;
  if (SQ.mv) SQ.yaw = Math.atan2(dx, dz);
}
function sqDraw(/** @type {number} */ dt) {
  have(T3);
  const host = byId('sqv'),
    W = host.clientWidth,
    H = host.clientHeight,
    f = SQ.fig;
  if (!W || !H || !f) return;
  t3Fit(W, H);
  const y = heightAt(SQ.x, SQ.z);
  f.g.position.set(SQ.x, y, SQ.z);
  let turn = SQ.yaw - f.o.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  f.o.rotation.y += turn * Math.min(1, dt * 12);
  const want = SQ.mv ? 'run' : 'idle';
  if (want !== f.cur) {
    f.act[want].reset().fadeIn(0.15).play();
    f.act[f.cur].fadeOut(0.15);
    f.cur = want;
  }
  if (SET.anim !== false) f.mixer.update(dt);
  sqKeepers(dt);
  // The camera eases after your champion, up and down the stairs too.
  const look = SQ.look,
    k = Math.min(1, dt * 5);
  look.x += (SQ.x - look.x) * k;
  look.y += (y - look.y) * k;
  look.z += (SQ.z - look.z) * k;
  camAim(SQ.cam, W, H, look);
  SQ.sun.position.set(look.x - 9, look.y + 22, look.z + 12);
  SQ.sun.target.position.copy(look);
  T3.ren.render(SQ.scene, SQ.cam);
}
// A tap on the view: walk there, round whatever is in the way.
export function sqTap(/** @type {number} */ px, /** @type {number} */ py) {
  if (!SQ.open || !SQ.cam) return;
  const r = byId('sqv').getBoundingClientRect(),
    ray = new THREE.Raycaster(),
    flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    hit = new THREE.Vector3();
  ray.setFromCamera(
    new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1),
    SQ.cam,
  );
  // The ground at the height found there (twice, so a tap on the terrace lands on its top).
  let y = heightAt(SQ.x, SQ.z);
  for (let i = 0; i < 3; i++) {
    flat.constant = -y;
    if (!ray.ray.intersectPlane(flat, hit)) return;
    y = heightAt(hit.x, hit.z);
  }
  SQ.path = route(SQ.x, SQ.z, hit.x, hit.z);
  SQ.stuck = false;
}
byId('sqback').onclick = sqClose;
byId('sqv').addEventListener('pointerdown', e => {
  if (/** @type {Element} */ (e.target).tagName === 'CANVAS') sqTap(e.clientX, e.clientY);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && SQ.open) sqClose();
});
