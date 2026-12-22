// The town's places in Stonebridge (docs/proposals/TOWN_IN_GAME.md, section 7): where each of the
// island town's places stands now, the eight building lots and what is built on them, the dungeon
// portal on the Great Square, the names over them, and which of them a tap is on. The places keep
// their island keys (plot numbers, 'lodge', 'portal', ...), so their panels, rooms and screens
// are the same as before (js/townwalk.js); only where they stand moved.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { PLACES } from './stonebridgeplaces.js';
import { BUILT, at, heightAt } from './stonebridge.js';
import { t3DrawnTex, t3Free } from './town3d.js';
import { ROOF, TPROPS, twPlaces } from './townwalk.js';

// The Stonebridge building each of the island's fixed places moved into. The Budget Inn does the
// lodge's work for now (how the inn really works is designed later).
export const MOVED = {
  chamber: 'inn',
  synth: 'enchanter',
  guard: 'town-hall',
  lodge: 'budget-inn',
  wild: 'explorers-guild',
};
// Buildings the player builds that have a building of their own in Stonebridge: the first of each
// such kind stands there (at its level); a second stays on its lot.
export const OWN = { smithy: 'blacksmith', forge: 'blacksmith', apoth: 'apothecary' };
// What a tap on the square's other things opens (as the island's props did).
const PROP_OF = {
  fountain: 'Well',
  'notice-board': 'Notice board',
  'market-stall': 'Fruit stall',
  'market-stall-herbs': 'Fruit stall',
  'market-stall-cloth': 'Cloth stall',
};
// The dungeon portal: on the Great Square's west side, facing the fountain.
export const PORTAL = { deg: 272, r: 13.5 };
// Names show over places this near your champion.
const NAME_NEAR = 17;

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
    V = THREE.Vector3,
    box = new THREE.Box3().setFromPoints(
      [0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        new V(i & 1 ? b[3] : b[0], i & 2 ? b[4] : b[1], i & 4 ? b[5] : b[2]).applyMatrix4(mat),
      ),
    ),
    front = new V((b[0] + b[3]) / 2, 0, b[5]).applyMatrix4(mat),
    f = new V(0, 0, 1).transformDirection(mat);
  return {
    box,
    door: /** @type {[number, number]} */ ([front.x + f.x * 1.1, front.z + f.z * 1.1]),
  };
}
// A name tag: words on a small dark card that always faces the camera.
function tag(/** @type {string} */ text) {
  const W = 512,
    H = 72,
    tex = t3DrawnTex(W, H, g => {
      g.font = 'bold 34px system-ui, sans-serif';
      const w = Math.min(W - 8, g.measureText(text).width + 36);
      g.fillStyle = 'rgba(18, 22, 26, 0.82)';
      g.beginPath();
      g.roundRect((W - w) / 2, 6, w, H - 12, 14);
      g.fill();
      g.strokeStyle = '#937746';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#f6e6c8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2 + 1, W - 40);
    }),
    s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }),
    );
  s.scale.set(4.6, 0.65, 1);
  s.renderOrder = 10;
  return s;
}
const mat = (/** @type {number | string} */ c) => new THREE.MeshLambertMaterial({ color: c });
function shade(/** @type {any} */ o) {
  o.traverse((/** @type {any} */ p) => {
    if (p.isMesh) p.castShadow = p.receiveShadow = true;
  });
  return o;
}
// A building on a lot until it has a model of its own: walls, a pitched roof in its colour and a
// door. A wrecked one stands low and dark.
function lotHouse(/** @type {string} */ k, /** @type {number} */ w, d, wrecked = false) {
  const g = new THREE.Group(),
    h = wrecked ? 1.4 : 3.4,
    walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wrecked ? 0x5a554d : 0xb9ab92)),
    rr = (d + 0.5) / Math.sqrt(3),
    rg = new THREE.CylinderGeometry(rr, rr, w + 0.4, 3),
    roof = new THREE.Mesh(rg, mat(wrecked ? 0x3c3934 : ROOF[k] || '#6a6058')),
    door = new THREE.Mesh(new THREE.BoxGeometry(1, 1.75, 0.08), mat(0x4a3826));
  walls.position.y = h / 2;
  rg.rotateZ(Math.PI / 2);
  rg.rotateX(-Math.PI / 2);
  roof.scale.y = 0.75;
  roof.position.y = h + (rr / 2) * 0.75;
  door.position.set(0, 0.875, d / 2 + 0.04);
  g.add(walls, door);
  if (!wrecked) g.add(roof);
  return shade(g);
}
// An empty lot: bare ground, a stake at each corner and a sign.
function lotGround(/** @type {number} */ w, /** @type {number} */ d, empty = true) {
  const g = new THREE.Group(),
    ground = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), mat(0x8a7356));
  ground.position.y = 0.03;
  ground.receiveShadow = true;
  g.add(ground);
  if (empty) {
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const stake = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), mat(0x6b5236));
      stake.position.set((sx * w) / 2, 0.3, (sz * d) / 2);
      g.add(stake);
    }
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), mat(0x6b5236)),
      board = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.06), mat(0xc9b48a));
    post.position.set(w / 2 - 0.6, 0.55, d / 2 - 0.3);
    board.position.set(w / 2 - 0.6, 1.0, d / 2 - 0.26);
    g.add(post, board);
  }
  return shade(g);
}
// The dungeon portal: a ring of dark stone on a low base, its middle a slowly turning glow.
function portal() {
  const g = new THREE.Group(),
    base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.25, 24), mat(0x4d4a52)),
    ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.18, 10, 36), mat(0x3d3946)),
    glow = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 36),
      new THREE.MeshBasicMaterial({
        color: 0x9a6cff,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
  base.position.y = 0.12;
  ring.position.y = glow.position.y = 1.45;
  g.add(shade(base), shade(ring), glow);
  g.userData.glow = glow;
  return g;
}
// A short name for a place, with its level where it has one.
function nameOf(/** @type {any} */ q) {
  if (q.empty) return t('sq.lot');
  if (q.p) return `${BLD[q.p.k].e} ${BLD[q.p.k].n} · ${q.p.l}`;
  return t('sq.place.' + q.key);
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
   * @type {{ box: any, mats: any[], hidden: boolean }[]} */
  fade: [],
};
// What the lots and places show now: a new building, a level up or a wreck draws them again.
const sigNow = () =>
  JSON.stringify([
    S.plots.map(p => (p ? [p.k, p.l, p.hp <= 0] : 0)),
    S.lodge ? S.lodge.hp <= 0 : 0,
  ]);
/**
 * Builds the places in the scene, or again when what is built has changed (cheap to ask each
 * frame). Fills BUILT (js/stonebridge.js) with what stands on the lots, for walking.
 */
export function sbPlaces(/** @type {any} */ scene) {
  const sig = sigNow();
  if (SBP.group && SBP.sig === sig && SBP.group.parent === scene) return;
  if (SBP.group) {
    SBP.group.parent?.remove(SBP.group);
    t3Free(SBP.group);
  }
  SBP.sig = sig;
  const g = new THREE.Group(),
    list = /** @type {SbPlace[]} */ ([]),
    taken = new Set();
  BUILT.length = 0;
  SBP.fade = [];
  const add = (/** @type {SbPlace} */ p, /** @type {number} */ y) => {
    p.tag.position.set((p.box.min.x + p.box.max.x) / 2, y, (p.box.min.z + p.box.max.z) / 2);
    g.add(p.tag);
    list.push(p);
  };
  // The first placement of a model.
  const placed = (/** @type {string} */ name) => {
    const m = PLACES.placed.find(p => p[0] === name);
    return m ? /** @type {number[]} */ (m.slice(1)) : null;
  };
  for (const q0 of twPlaces()) {
    const q = { ...q0, n: q0.p ? q0.n : nameOf(q0) };
    // A fixed place, in the building it moved into.
    const moved = typeof q.key === 'string' && /** @type {any} */ (MOVED)[q.key];
    if (moved) {
      const m = placed(moved);
      if (!m) continue;
      const s = modelSpot(moved, m);
      add({ q, ...s, tag: tag(nameOf(q)) }, s.box.max.y + 0.9);
      continue;
    }
    if (q.key === 'portal') {
      const [x, z] = at(PORTAL.deg, PORTAL.r),
        turn = Math.atan2(-x, -z),
        o = portal(),
        y = heightAt(x, z);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      SBP.glow = o.userData.glow;
      BUILT.push({ x, z, turn, hw: 1.9, hd: 0.9 });
      const box = new THREE.Box3(
        new THREE.Vector3(x - 1.5, y, z - 1.5),
        new THREE.Vector3(x + 1.5, y + 3, z + 1.5),
      );
      add(
        {
          q,
          box,
          door: [x + Math.sin(turn) * 2.2, z + Math.cos(turn) * 2.2],
          tag: tag(t('sq.place.portal')),
        },
        y + 3.5,
      );
      continue;
    }
    if (typeof q.key !== 'number') continue;
    // A plot: in its own Stonebridge building (the first of its kind), else on its lot.
    const own = q.p && /** @type {any} */ (OWN)[q.p.k];
    if (own && !taken.has(own)) {
      taken.add(own);
      const m = placed(own);
      if (m) {
        const s = modelSpot(own, m);
        add({ q, ...s, tag: tag(nameOf(q)) }, s.box.max.y + 0.9);
        q.inLot = false;
      }
    }
    const lot = PLACES.lots[q.key];
    if (!lot) continue;
    const [x, z, turn, w, d] = lot,
      y = heightAt(x, z),
      fx = Math.sin(turn),
      fz = Math.cos(turn),
      onLot = q.p && q.inLot !== false;
    const ground = lotGround(w, d, !q.p);
    ground.position.set(x, y, z);
    ground.rotation.y = turn;
    g.add(ground);
    // A plot whose building stands in its own Stonebridge building leaves its lot bare.
    if (q.p && !onLot) continue;
    let top = y + 1.6;
    if (onLot) {
      const wrecked = q.p.hp <= 0,
        hw = w - 1.4,
        hd = d - 1.4,
        o = lotHouse(q.p.k, hw, hd, wrecked);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      BUILT.push({ x, z, turn, hw: hw / 2 + 0.35, hd: hd / 2 + 0.35 });
      o.updateMatrixWorld(true);
      const mats = /** @type {any[]} */ ([]);
      o.traverse((/** @type {any} */ p) => p.isMesh && mats.push(p.material));
      SBP.fade.push({ box: new THREE.Box3().setFromObject(o), mats, hidden: false });
      top = y + (wrecked ? 2.2 : 6);
    }
    const box = new THREE.Box3().setFromObject(ground);
    box.max.y = top;
    add(
      {
        q,
        box,
        door: [x + fx * (d / 2 + 1.1), z + fz * (d / 2 + 1.1)],
        tag: tag(nameOf(q)),
      },
      top + 0.6,
    );
  }
  // The square's things to look at and trade at: the fountain, the notice board and the stalls.
  for (const [name, ...m] of PLACES.placed) {
    const pr = TPROPS.find(p => p.n === /** @type {any} */ (PROP_OF)[name]);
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
    const hide = !!ray.intersectBox(f.box, hit) && hit.distanceToSquared(eye) < far;
    if (f.hidden === hide) continue;
    f.hidden = hide;
    for (const m of f.mats) {
      m.transparent = hide;
      m.opacity = hide ? 0.18 : 1;
      m.depthWrite = !hide;
      m.needsUpdate = true;
    }
  }
  if (SBP.glow) {
    SBP.glow.rotation.z += dt * 0.8;
    SBP.glow.material.opacity = 0.65 + Math.sin(performance.now() / 600) * 0.15;
  }
  for (const p of SBP.list)
    if (p.tag) p.tag.visible = Math.hypot(p.tag.position.x - x, p.tag.position.z - z) < NAME_NEAR;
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
