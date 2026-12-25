// The town's places in Stonebridge (docs/proposals/TOWN_IN_GAME.md, section 7): where each place
// stands, the eight building lots and what is built on them, the dungeon portal on the Great
// Square, the names over them, and which of them a tap is on. The places keep their island keys
// (plot numbers, 'lodge', 'portal', ...), so their panels, rooms and screens are as before.
import { tfxOn } from './townfx.js';
import { t } from './text.js';
import { S } from './core.js';
import { PLACES } from './stonebridgeplaces.js';
import { BUILT, STAKED } from './stonebridgeblock.js';
import { PORTAL, placeDoor, placeSpots } from './stonebridgespots.js';
import { heightAt } from './stonebridgeground.js';
import { t3Free } from './town3dfree.js';
import { TPROPS, twPlaces } from './townwalk.js';
import { nightAdd, nightDrop } from './square3dnight.js';
import { barracks, lotGround, lotHouse, pavingTexture } from './square3dlots.js';
import { portal } from './square3dportal.js';
import { buildingTag, nameOf, placeNames, tag } from './square3dnames.js';

// (As before the lots, the portal and the names had files of their own.)
export { portal } from './square3dportal.js';
export { claim, fits, sbDoorName } from './square3dnames.js';

// What a tap on the square's other things opens (as the island's props did).
const PROP_OF = {
  fountain: 'fountain',
  'notice-board': 'board',
  'market-stall': 'fruit',
  'market-stall-herbs': 'herbs',
  'market-stall-cloth': 'cloth',
};
/**
 * A place in Stonebridge: its island place (q) or prop (pr), the box a tap finds it by, the spot
 * in front of it where your champion stands to use it, and its name tag.
 * @typedef {{ q?: any, pr?: any, box: any, door: [number, number], tag: any }} SbPlace
 */

// A place's matrix (js/stonebridgeplaces.js keeps 12 numbers, the last row left out).
export function placeMatrix(/** @type {number[]} */ m) {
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
// Where a placed model stands: its box in the town, and the spot a step in front of its front.
function modelSpot(/** @type {string} */ name, /** @type {number[]} */ m) {
  const mat = placeMatrix(m),
    b = PLACES.models[name].box,
    d = placeDoor({ model: name, m, at: [0, 0] });
  return {
    box: new THREE.Box3().setFromPoints(
      [0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        new THREE.Vector3(
          i & 1 ? b[3] : b[0],
          i & 2 ? b[4] : b[1],
          i & 4 ? b[5] : b[2],
        ).applyMatrix4(mat),
      ),
    ),
    door: /** @type {[number, number]} */ ([d.x, d.z]),
  };
}
/** The places as built now, the group that draws the lots and the portal, and what they show. */
export const SBP = {
  /** @type {SbPlace[]} */
  list: [],
  /** @type {any} */
  group: null,
  /** @type {any} */
  glow: null,
  sig: '',
  /** The buildings on lots, which fade when they stand between the camera and your champion.
   * @type {{ box: any, inverse: any, mats: any[], hidden: boolean }[]} */
  fade: [],
};
// What the lots and places show now: a new building, a level up or a wreck draws them again.
const sigNow = () =>
  JSON.stringify([
    S.plots.map(p => (p ? [p.k, p.l, p.hp <= 0] : 0)),
    S.lodge ? S.lodge.hp <= 0 : 0,
  ]);
const LOT_MARGIN = 1.4;
const portalTurn = (/** @type {number} */ x, /** @type {number} */ z) =>
  Math.atan2(-x, -z) + PORTAL.turn;

// A map preview can run before the street scene exists, or after building on the map.
// Use the same stakes and padded footprints in both views, without creating meshes.
export function syncFootprints(spots = placeSpots(S.plots)) {
  BUILT.length = 0;
  STAKED.fill(true);
  S.plots.forEach((plot, i) => {
    const spot = spots[i];
    if (!plot || !spot?.lot) return;
    STAKED[i] = false;
    if (spot.model && spot.m) return; // The first of its kind occupies an existing building.
    const [x, z, turn, w, d] = spot.lot;
    BUILT.push({ x, z, turn, hw: (w - LOT_MARGIN) / 2 + 0.35, hd: (d - LOT_MARGIN) / 2 + 0.35 });
  });
  const [x, z] = spots.portal.at;
  BUILT.push({ x, z, turn: portalTurn(x, z), hw: 1.9, hd: 0.9 });
}

/**
 * Builds the places in the scene, or again when what is built has changed (cheap to ask each
 * frame). Fills BUILT (js/stonebridgeblock.js) with what stands on the lots, for walking.
 */
export function sbPlaces(/** @type {any} */ scene) {
  const sig = sigNow() + Number(!!scene.userData.portal) + Number(!!scene.userData.barracks);
  if (SBP.group && SBP.sig === sig && SBP.group.parent === scene) return;
  if (SBP.group) {
    SBP.group.parent?.remove(SBP.group);
    t3Free(SBP.group);
  }
  SBP.sig = sig;
  const g = new THREE.Group(),
    list = /** @type {SbPlace[]} */ ([]);
  SBP.fade = [];
  nightDrop();
  const add = (/** @type {SbPlace} */ p, /** @type {number} */ y) => {
    p.tag.position.set((p.box.min.x + p.box.max.x) / 2, y, (p.box.min.z + p.box.max.z) / 2);
    g.add(p.tag);
    list.push(p);
  };
  const spots = placeSpots(S.plots),
    paving = pavingTexture();
  syncFootprints(spots);
  for (const q0 of twPlaces()) {
    const q = { ...q0, n: q0.p ? q0.n : nameOf(q0) },
      spot = spots[q.key];
    if (!spot) continue;
    const door = placeDoor(q.p && spot.lot ? { lot: spot.lot, at: spot.at } : spot);
    // A fixed place, in the building it moved into.
    if (typeof q.key === 'string' && spot.model && spot.m) {
      const s = modelSpot(spot.model, spot.m);
      q.model = spot.model;
      add({ q, ...s, tag: buildingTag(q) }, s.box.max.y + 0.9);
      continue;
    }
    if (q.key === 'portal') {
      const [x, z] = spot.at,
        turn = portalTurn(x, z),
        o = portal(scene.userData.portal),
        y = heightAt(x, z);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      SBP.glow = o.userData.glow;
      const box = new THREE.Box3(
        new THREE.Vector3(x - 1.5, y, z - 1.5),
        new THREE.Vector3(x + 1.5, y + 3, z + 1.5),
      );
      add(
        {
          q,
          box,
          door: [door.x, door.z],
          tag: tag(t('sq.place.portal')),
        },
        y + 3.5,
      );
      continue;
    }
    if (typeof q.key !== 'number') continue;
    // A plot: in its own Stonebridge building (the first of its kind), else on its lot.
    if (q.p && spot.model && spot.m) {
      const s = modelSpot(spot.model, spot.m);
      add({ q, ...s, tag: buildingTag(q) }, s.box.max.y + 0.9);
      q.inLot = false;
      q.model = spot.model;
    }
    const lot = spot.lot;
    if (!lot) continue;
    const [x, z, turn, w, d] = lot,
      y = heightAt(x, z),
      onLot = q.p && q.inLot !== false;
    const ground = lotGround(w, d, paving, !q.p);
    ground.position.set(x, y, z);
    ground.rotation.y = turn;
    g.add(ground);
    // A plot whose building stands in its own Stonebridge building leaves its lot bare.
    if (q.p && !onLot) continue;
    let top = y + 1.6;
    if (onLot) {
      const wrecked = q.p.hp <= 0,
        hw = w - LOT_MARGIN,
        hd = d - LOT_MARGIN,
        model = !wrecked && q.p.k === 'barracks' && scene.userData.barracks,
        o = model ? barracks(model, hw, hd) : lotHouse(q.p.k, hw, hd, wrecked);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      o.updateMatrixWorld(true);
      const mats = /** @type {any[]} */ ([]);
      o.traverse((/** @type {any} */ p) => p.isMesh && mats.push(p.material));
      // A world-aligned box on a diagonal plot can contain its own front
      // door. Test the camera in the house's local coordinates instead.
      SBP.fade.push({
        box: new THREE.Box3(
          new THREE.Vector3(-hw / 2 - 0.1, 0, -hd / 2 - 0.1),
          new THREE.Vector3(hw / 2 + 0.1, wrecked ? 1.4 : 5.65, hd / 2 + 0.1),
        ),
        inverse: o.matrixWorld.clone().invert(),
        mats,
        hidden: false,
      });
      nightAdd(o, null, o.userData.panes);
      top = y + (wrecked ? 2.2 : 6);
    }
    const box = new THREE.Box3().setFromObject(ground);
    box.max.y = top;
    add(
      {
        q,
        box,
        door: [door.x, door.z],
        tag: buildingTag(q),
      },
      top + 0.6,
    );
  }
  // The square's things to look at and trade at: the fountain, the notice board and the stalls.
  for (const [name, ...m] of PLACES.placed) {
    const pr = TPROPS.find(p => p.k === /** @type {any} */ (PROP_OF)[name]);
    if (!pr) continue;
    const s = modelSpot(name, m);
    list.push({ pr, ...s, tag: null });
  }
  scene.add(g);
  SBP.group = g;
  SBP.list = list;
}
// Each frame: the portal's glow turns and breathes, names show only near your champion, and a
// building on a lot between the camera and your champion (standing at x, y, z) fades.
export function sbPlacesStep(
  /** @type {number} */ dt,
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ z,
  /** @type {any} */ cam,
) {
  const eye = new THREE.Vector3(x, y + 1, z),
    dir = cam.position.clone().sub(eye),
    far = dir.lengthSq(),
    ray = new THREE.Raycaster(eye, dir.normalize()).ray,
    hit = new THREE.Vector3();
  for (const f of SBP.fade) {
    const local = ray.clone().applyMatrix4(f.inverse);
    const hide = !!local.intersectBox(f.box, hit) && hit.distanceToSquared(local.origin) < far;
    if (f.hidden === hide) continue;
    f.hidden = hide;
    for (const m of f.mats) {
      m.transparent = hide;
      m.opacity = hide ? 0.18 : 1;
      m.depthWrite = !hide;
      m.needsUpdate = true;
    }
  }
  if (SBP.glow && tfxOn()) {
    SBP.glow.rotation.z += dt * 0.42;
    SBP.glow.material.opacity = 0.92 + Math.sin(SBP.glow.rotation.z * 4) * 0.08;
  }
  if (cam.isPerspectiveCamera) placeNames(cam, eye, SBP.list);
}

// The place a tap's ray meets first, or null.
export function sbPick(/** @type {any} */ ray) {
  let best = /** @type {SbPlace | null} */ (null),
    near = Infinity;
  const hit = new THREE.Vector3();
  for (const p of SBP.list)
    if (ray.intersectBox(p.box, hit)) {
      const d = hit.distanceTo(ray.origin);
      // Buildings before the square's small things, when a tap meets both.
      const k = d + (p.pr ? 3 : 0);
      if (k < near) {
        near = k;
        best = p;
      }
    }
  return best;
}
