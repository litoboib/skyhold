// Building Stonebridge's scene once: the ground, the terrace and its stairs, the grey shapes, and
// the owner's models that take their places as they are downloaded (behind a loading screen).

import { streetResidents } from './square3dresidents.js';
import { streetPets } from './square3dpets.js';
import { streetTrades } from './square3dtrades.js';
import { shopShutters } from './square3dshutters.js';
import { t } from './text.js';
import { S, have } from './core.js';
import { PLACES } from './stonebridgeplaces.js';
import { ROWS, CARTS, SB, TERRACE } from './stonebridge.js';
import { DRAWN, STAIRS, heightAt, stairThere } from './stonebridgeground.js';
import { stonePlace, stoneSpots } from './stonebridgeclutter.js';
import { T3 } from './town3d.js';
import { GFX_VIEWS, gfxLight, paceRest } from './town3dgfx.js';
import { t3Free } from './town3dfree.js';
import { homeDetails, streetCargo } from './square3dworks.js';
import { nightAdd, nightClear } from './square3dnight.js';
import { placeMatrix, sbPlaces } from './square3dplaces.js';
import { SQV, SQ, sqFig } from './square3d.js';
import { KEEPERS, sqKeeper } from './square3dkeepers.js';
import {
  lambert,
  solid,
  cobbles,
  cobbleStones,
  streetWash,
  squareInlay,
} from './square3dground.js';
import { castleWall } from './square3dwall.js';
import { sqRamps } from './square3dramp.js';
import { sqTrim } from './square3dtrim.js';
import { squareSmoke } from './square3dsmoke.js';
import { ROOFED, roofPaint } from './square3droofs.js';
import { bridgeShapes, bridgesHang } from './square3dbridge.js';
import { squareLife } from './square3dlife.js';
import { streetGrass } from './square3dclutter.js';
import { UI } from './dom.js';
import { squeeze, SQUEEZE } from './squeeze3d.js';
import { standsStill } from './shade3d.js';
import { crowded, slight, crowds, crowdAdd, obstacles, registerPlace } from './square3dsight.js';

// Where a town model is downloaded from: the installable app lists its copies (with the
// champions' models), the game run from source reads them from assets/packs/, the single file
// has none.
export function townUrl(/** @type {string} */ name) {
  const w = /** @type {{ SKYHOLD_PACKS?: Record<string, string> }} */ (
    /** @type {unknown} */ (window)
  );
  if (w.SKYHOLD_PACKS) return w.SKYHOLD_PACKS['town-' + name] || null;
  if (typeof __BUILD__ !== 'undefined') return null;
  return 'assets/packs/town-' + name + '.glb';
}

// ---------- the models' files ----------
// Six come at a time, the nearest to your champion first: on a slow connection the line is all one
// has, and thirty at once kept the fountain waiting for a guild at the other end of town.
const LINES = 6;
/** @type {Record<string, Promise<ArrayBuffer>>} */
const files = {}; // those here or on their way, until the town has them
let lines = 0;
/** @type {{ far: () => number, go: () => void }[]} */
const waiting = [];
function nextFile() {
  while (lines < LINES && waiting.length) {
    let k = 0;
    waiting.forEach((w, i) => w.far() < waiting[k].far() && (k = i));
    lines++;
    waiting.splice(k, 1)[0].go();
  }
}
/**
 * One model's file, asked for once. far: how long it may wait for others, as units from your
 * champion (the champions' own models, js/town3dart.js, take their place in the same line).
 * @param {string} name @param {string} url @param {() => number} far
 */
function artFile(name, url, far) {
  return (files[name] ||= new Promise((ok, no) => {
    waiting.push({
      far,
      go: async () => {
        const free = () => {
          free.done ||= (lines--, nextFile(), true);
        };
        free.done = false;
        // (a file that hangs does not keep the others waiting)
        setTimeout(free, SQV.wait);
        try {
          const r = await fetch(url);
          if (!r.ok) throw new Error('status ' + r.status);
          ok(await r.arrayBuffer());
        } catch (e) {
          delete files[name]; // (asked for again the next time)
          no(e);
        }
        free();
      },
    });
    queueMicrotask(nextFile); // (once all that are wanted now are in line)
  }));
}
/** The same, for whoever uses it now: it is not held any longer. */
export async function takeFile(
  /** @type {string} */ name,
  /** @type {string} */ url,
  /** @type {() => number} */ far,
) {
  const file = await artFile(name, url, far);
  delete files[name];
  return file;
}
// Which models stand where, by kind (js/stonebridgeplaces.js, and the houses in rows).
function townKinds() {
  const byKind = /** @type {Record<string, number[][]>} */ ({});
  for (const [name, ...m] of PLACES.placed) (byKind[name] = byKind[name] || []).push(m);
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k,
      y = -PLACES.models['house-a'].box[1] * k;
    byKind['house-a'].push([c, 0, -s, 0, k, 0, s, 0, c, x, y, z]);
  }
  byKind['mossy-stone'] = stoneSpots().map(stonePlace);
  return byKind;
}
const FIXTURES = ['portal', 'barracks'];
// How far a model's nearest copy stands from your champion now.
function farFrom(/** @type {string} */ name, /** @type {Record<string, number[][]>} */ byKind) {
  if (name === 'portal') return 0;
  if (name === 'barracks') return S.plots?.some(p => p && p.k === name) ? 0 : Infinity;
  const keeper = KEEPERS.find(k => k.model === name),
    at = keeper?.at || name;
  if (keeper?.stand) return Math.hypot(keeper.stand[0] - SQ.x, keeper.stand[1] - SQ.z);
  return Math.min(...byKind[at].map(m => Math.hypot(m[9] - SQ.x, m[11] - SQ.z)));
}
/** Fetches the town's models while the player is still on the start screen. */
export async function townAhead() {
  const byKind = townKinds(),
    names = [...Object.keys(byKind), ...FIXTURES, ...KEEPERS.flatMap(k => k.model || [])].filter(
      townUrl,
    );
  // (A town that is open already has asked for them all.)
  if (!SQ.scene)
    await Promise.allSettled(
      names.map(n =>
        artFile('town-' + n, /** @type {string} */ (townUrl(n)), () => farFrom(n, byKind)),
      ),
    );
  // The app's helper starts its own work now, no longer in the way (scripts/build.js).
  window.dispatchEvent(new Event('skyhold:models'));
}

// Moves the square's water and light, once it is built (squareLife, js/square3dlife.js).
export let animateSquare;
export function sqBuild() {
  have(T3);
  const scene = new THREE.Scene(),
    // How far out the ground reaches (the district's places are within 52 of the middle).
    R = DRAWN[0].r,
    sky = 0x798a98;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 19, 49);
  const hemi = new THREE.HemisphereLight(0xcbdfff, 0x665544, 1.65),
    sun = new THREE.DirectionalLight(0xffe0b3, 2.15);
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
  const stones = cobbleStones();
  const ground = solid(new THREE.CircleGeometry(R, 64), cobbles(R * 2, 0xbdbbb6, stones), false);
  ground.rotation.x = -Math.PI / 2;
  const square = solid(new THREE.CircleGeometry(20, 64), cobbles(40, 0xdad9d6, stones), false);
  square.rotation.x = -Math.PI / 2;
  square.position.y = 0.01;
  streetWash(scene, R);
  squareInlay(scene);
  const life = squareLife(scene, hemi, sun),
    smoke = squareSmoke(scene),
    grass = streetGrass(scene);
  const T = TERRACE,
    span = (((T.to - T.from) % 360) + 360) % 360,
    deg = Math.PI / 180,
    top = solid(
      new THREE.RingGeometry(T.edge, R, 64, 1, (90 - T.to) * deg, span * deg),
      cobbles(R * 2, 0xbdbbb6, stones),
      false,
    ),
    // As dark as the stone wall that stands before it: paler, it showed through every gap.
    stone = lambert(0x45433f);
  top.rotation.x = -Math.PI / 2;
  top.position.y = T.height + 0.01;
  stone.side = THREE.DoubleSide;
  const front = new THREE.CylinderGeometry(
    T.edge,
    T.edge,
    T.height,
    64,
    1,
    true,
    (180 - T.to) * deg,
    span * deg,
  )
    .toNonIndexed()
    .translate(0, T.height / 2, 0);
  // The ground last of all that is solid, the highest first: what stands on it hides much of it, and
  // the chip then never paints the dots behind (before the line round whom you talk to, at 1).
  [top, square, ground].forEach((o, i) => (o.renderOrder = 0.5 + i / 10));
  scene.add(ground, square, top);
  // The terrace's front and side walls and the walls under the sloping streets: one shape.
  const walls = [front, ...sqRamps(scene, R, stones)];
  for (const b of [T.from, T.to])
    // (open where the ring road slopes through)
    for (const [r0, r1] of [
      [T.edge, SB.ring - SB.street / 2 - 0.7],
      [SB.ring + SB.street / 2 + 0.7, R],
    ]) {
      const mid = (r0 + r1) / 2;
      walls.push(
        new THREE.BoxGeometry(0.3, T.height, r1 - r0)
          .toNonIndexed()
          .rotateY(-b * deg)
          .translate(Math.sin(b * deg) * mid, T.height / 2, -Math.cos(b * deg) * mid),
      );
    }
  scene.add(solid(THREE.mergeGeometries(walls), stone), sqTrim());
  // The stairs, as plain steps (hidden once the stair models have come).
  const steps = [];
  for (const s of STAIRS) {
    if (Math.hypot(s.x, s.z) > R || s.kind === 'ramp' || !stairThere(s)) continue;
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
  const byKind = townKinds(),
    small = /** @type {any[]} */ ([]);
  streetCargo(scene, CARTS);
  homeDetails(scene, ROWS);
  for (const [name, list] of Object.entries(byKind)) {
    // (nor stones: grey boxes all along the walls would look like nothing)
    if (/^(stair-|mossy-stone)/.test(name)) continue;
    const b = PLACES.models[name].box,
      geos = list.map(m => {
        const g = new THREE.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
        g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
        return g.applyMatrix4(placeMatrix(m));
      });
    // (benches, lamps, posts and fences whose models never come, in the single file, are one shape)
    if (slight(name) && !townUrl(name)) {
      small.push(...geos);
      continue;
    }
    const o = solid(THREE.mergeGeometries(geos), lambert(0x9a9890));
    SQ.standIns[name] = o;
    scene.add(o);
    // The grey shapes of a kind fade together when any of them stands between the camera and
    // your champion (the single file has only these, so they must not hide you).
    if (!slight(name))
      obstacles.push({
        boxes: geos.map(g => {
          g.computeBoundingBox();
          const b = g.boundingBox;
          have(b);
          return b.clone();
        }),
        mats: [o.material],
        hidden: false,
        root: o,
      });
  }
  if (small.length) {
    SQ.standIns.slight = solid(THREE.mergeGeometries(small), lambert(0x9a9890));
    scene.add(SQ.standIns.slight);
  }
  bridgeShapes(scene);
  const ramparts = castleWall(scene, R);
  const streets = [
    streetResidents(scene),
    streetPets(scene),
    streetTrades(scene),
    shopShutters(scene),
  ];
  animateSquare = dt => {
    smoke(dt);
    grass();
    // Even at full zoom out the central streets cannot see the walls.
    // Very wide displays may see further out to the sides.
    const { look, cam } = SQ;
    ramparts.visible = cam.aspect > 2.8 || Math.hypot(look.x, look.z) > R - 34;
    life(dt);
    for (const update of streets) update(dt);
  };
  // A change of graphics quality reaches Stonebridge's sun and scene too (registered here, not
  // as the file loads: js/town3dart.js and this file load each other).
  if (!GFX_VIEWS.some(v => v.id === 'sq'))
    GFX_VIEWS.push({ id: 'sq', light: () => SQ.sun, scene: () => SQ.scene });
  // The town's places, its building lots and the portal.
  nightClear();
  crowds.length = 0;
  sbPlaces(scene);
  SQ.scene = scene;
  sqFig();
  SQ.sun = sun;
  SQ.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 120);
  SQ.look = new THREE.Vector3(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
  sqModels(byKind);
}
// Downloads the owner's models (where there are any) and puts each in all its places.
function sqModels(/** @type {Record<string, number[][]>} */ byKind) {
  const names = Object.keys(byKind).filter(n => townUrl(n)),
    fixtures = FIXTURES.filter(n => townUrl(n)),
    keepers = KEEPERS.filter(k => k.model && townUrl(k.model) && (k.stand || byKind[k.at || '']));
  SQ.loading = names.length + keepers.length + fixtures.length;
  SQ.loaded = SQ.near = SQ.nearLoaded = 0;
  if (!SQ.loading) return sqLoadShow();
  const loader = new THREE.GLTFLoader();
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  // Pictures through image elements, as for the champions' models (js/town3dart.js).
  loader.register(p => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'skyhold_image_textures' };
  });
  const scene = SQ.scene,
    // The stair models still to come (a kind with no copy in the drawn town is not waited for).
    stairs = new Set(Object.keys(PLACES.models).filter(n => /^stair-/.test(n))),
    done = (/** @type {boolean} */ near) => {
      SQ.loaded++;
      if (near) SQ.nearLoaded++;
      sqLoadShow();
    };
  // One model a frame: packing its pictures (js/squeeze3d.js) takes a moment, and many at once would
  // hold the town's own picture up. (Out of sight a page has no frames: then a tenth of a second. A
  // device that does not pack them need not wait.)
  let queue = Promise.resolve();
  const turn = () =>
    (queue = queue.then(
      () =>
        new Promise(ok => {
          const go = () => {
            if (SQUEEZE.why) return ok();
            // (In a battle the phone has enough to do, and nobody sees the town: it waits.)
            if (UI.busy) return void setTimeout(go, 250);
            requestAnimationFrame(() => ok());
            setTimeout(ok, 100);
          };
          go();
        }),
    ));
  // The loading screen waits for each model that can be seen from where your champion stands, but not
  // for ever: one that is late (a slow connection) takes its grey shape's place whenever it comes, as
  // do those further off.
  const fetchIn = (/** @type {string} */ name, /** @type {(g: any) => void} */ put) => {
    const far = () => farFrom(name, byKind),
      near = far() < SQV.near;
    if (near) SQ.near++;
    return Promise.race([
      takeFile('town-' + name, /** @type {string} */ (townUrl(name)), far)
        .then(file => loader.parseAsync(file, ''))
        .then(async (/** @type {any} */ g) => {
          await turn();
          if (SQ.scene === scene) put(g);
          paceRest(); // (the wait for it says nothing about the device)
        })
        .catch((/** @type {any} */ e) =>
          console.warn('Town model ' + name + ' failed to load:', e),
        ),
      new Promise(ok => setTimeout(ok, SQV.wait)),
    ]).then(() => done(near));
  };
  for (const name of [...names, ...fixtures])
    fetchIn(name, g => {
      const fixture = fixtures.includes(name);
      const tint = fixture ? 1 : PLACES.models[name].tint;
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        // (The portal and the Barracks are freed and used again, so they keep their pictures' bytes.)
        const { map, emissiveMap } = o.material,
          once = !fixture;
        o.material = new THREE.MeshLambertMaterial({ map: squeeze(map, { once }) });
        o.material.color.setScalar(tint);
        if (ROOFED.test(name)) roofPaint(o.material);
        // Its lit windows, dark until dusk (js/square3dnight.js).
        if (emissiveMap) {
          o.material.emissiveMap = squeeze(emissiveMap, { once });
          o.material.emissive.set(0xffffff);
          o.material.emissiveIntensity = 0;
        }
        o.castShadow = o.receiveShadow = true;
      });
      // The portal and building lots are rebuilt together when a plot changes.
      if (fixture) {
        scene.userData[name] = g.scene;
        sbPlaces(scene);
        return;
      }
      const placed = [];
      for (const m of byKind[name]) {
        const o = g.scene.clone();
        o.matrixAutoUpdate = false;
        o.matrix.copy(placeMatrix(m));
        o.matrixWorldNeedsUpdate = true;
        scene.add(o);
        standsStill(o);
        registerPlace(o, name);
        nightAdd(o, name);
        placed.push(o);
      }
      if (crowded(name))
        // (Its pictures go to the graphics chip now, one model a frame: sent on the first step into a
        // street, those of every kind of house would hold up the same picture.)
        for (const { material: paint } of crowdAdd(scene, g.scene, placed, name))
          for (const pic of [paint.map, paint.emissiveMap]) if (pic) T3?.ren.initTexture(pic);
      if (name === 'house-b') bridgesHang(scene, g.scene);
      const s = SQ.standIns[name];
      if (s) {
        const k = obstacles.findIndex(o => o.root === s);
        if (k >= 0) obstacles.splice(k, 1);
        scene.remove(s);
        t3Free(s);
        delete SQ.standIns[name];
      }
      if (stairs.delete(name) && !stairs.size) SQ.steps.visible = false;
    });
  for (const k of keepers)
    fetchIn(/** @type {string} */ (k.model), g => sqKeeper(k, g, byKind[k.at || '']?.[0] || []));
  sqLoadShow(); // (how many it waits for is known only now)
}
// The loading screen: shown until every model near your champion has come (or been given up on).
export function sqLoadShow() {
  const box = SQ.host && SQ.host.querySelector('#sqload');
  if (!box) return;
  const wait = SQ.nearLoaded < SQ.near;
  box.hidden = !wait;
  if (!wait) return;
  /** @type {HTMLElement} */ (box.querySelector('#sqloadn')).textContent = t('sq.loaded', {
    n: SQ.nearLoaded,
    all: SQ.near,
  });
  /** @type {HTMLElement} */ (box.querySelector('s')).style.width =
    Math.round((SQ.nearLoaded / SQ.near) * 100) + '%';
}
