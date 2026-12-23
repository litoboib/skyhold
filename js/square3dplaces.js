// The town's places in Stonebridge (docs/proposals/TOWN_IN_GAME.md, section 7): where each of the
// island town's places stands now, the eight building lots and what is built on them, the dungeon
// portal on the Great Square, the names over them, and which of them a tap is on. The places keep
// their island keys (plot numbers, 'lodge', 'portal', ...), so their panels, rooms and screens
// are the same as before (js/townwalk.js); only where they stand moved.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { PLACES } from './stonebridgeplaces.js';
import { BUILT, heightAt, placeDoor, placeSpots } from './stonebridge.js';
import { t3DrawnTex, t3Free } from './town3d.js';
import { TPROPS, twPlaces } from './townwalk.js';
import { nightAdd, nightDrop, paneMat } from './square3dnight.js';

// The roof colour of each building on a lot.
const ROOF = /** @type {Record<string, string>} */ ({
  forge: '#8a4a3a',
  barracks: '#56636e',
  workshop: '#7a5a3a',
  farm: '#c4a256',
  garden: '#6f8f4a',
  quarry: '#7d7a74',
  smithy: '#4e4440',
  apoth: '#4f6b5a',
  watch: '#6a6058',
  memorial: '#5a5670',
  tower: '#4b4875',
});

// What a tap on the square's other things opens (as the island's props did).
const PROP_OF = {
  fountain: 'Well',
  'notice-board': 'Notice board',
  'market-stall': 'Fruit stall',
  'market-stall-herbs': 'Fruit stall',
  'market-stall-cloth': 'Cloth stall',
};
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
// A shape in one flat colour, to be joined with others into one thing to draw.
function painted(/** @type {any} */ g, /** @type {number | string} */ c) {
  const color = new THREE.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return g;
}
function joined(/** @type {any[]} */ parts, /** @type {any} */ material) {
  const o = new THREE.Mesh(THREE.mergeGeometries(parts), material);
  parts.forEach(g => g.dispose());
  return o;
}
// A building on a lot until it has a model of its own: walls, a pitched roof in its colour, a
// door and windows that light up at dusk (js/square3dnight.js). A wrecked one stands low and dark.
function lotHouse(/** @type {string} */ k, /** @type {number} */ w, d, wrecked = false) {
  const g = new THREE.Group(),
    h = wrecked ? 1.4 : 3.4,
    rr = (d + 0.5) / Math.sqrt(3),
    box = (
      /** @type {[number, number, number]} */ size,
      /** @type {[number, number, number]} */ at,
    ) => new THREE.BoxGeometry(...size).translate(...at),
    parts = [
      painted(box([w, h, d], [0, h / 2, 0]), wrecked ? 0x5a554d : 0xb9ab92),
      painted(box([1, 1.75, 0.08], [0, 0.875, d / 2 + 0.04]), 0x4a3826),
    ];
  if (!wrecked) {
    const roof = new THREE.CylinderGeometry(rr, rr, w + 0.4, 3);
    roof.rotateZ(Math.PI / 2);
    roof.rotateX(-Math.PI / 2);
    roof.scale(1, 0.75, 1);
    roof.translate(0, h + (rr / 2) * 0.75, 0);
    parts.push(painted(roof, ROOF[k] || '#6a6058'));
  }
  // Either side of the door, above it, and on both ends: a dark frame with the pane in it.
  const panes = /** @type {any[]} */ ([]);
  if (!wrecked)
    for (const [x, y, z] of /** @type {[number, number, number][]} */ ([
      [-w * 0.32, 1.5, d / 2],
      [w * 0.32, 1.5, d / 2],
      [0, 2.65, d / 2],
      [-w / 2, 1.8, 0],
      [w / 2, 1.8, 0],
    ])) {
      const add = (/** @type {number} */ wide, /** @type {number} */ tall, deep = 0.1) =>
        box(z ? [wide, tall, deep] : [deep, tall, wide], [x, y, z]);
      parts.push(painted(add(0.86, 0.96), 0x4a3826));
      panes.push(add(0.66, 0.76, 0.14));
    }
  g.add(
    shade(joined(parts, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))),
  );
  if (panes.length) {
    const glass = joined(panes, paneMat());
    glass.receiveShadow = true;
    g.add(glass);
    g.userData.panes = [glass.material];
  }
  return g;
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

// Keep the panel name unchanged. Its repair message already says what happened.
function buildingTag(/** @type {any} */ q) {
  const building = q.key === 'lodge' ? S.lodge : q.p;
  if (building && building.hp <= 0) {
    const name = q.p ? BLD[q.p.k].n : t('map.lodge');
    return tag(t('sq.wrecked', { name }));
  }
  return tag(nameOf(q));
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
    list = /** @type {SbPlace[]} */ ([]);
  BUILT.length = 0;
  SBP.fade = [];
  nightDrop();
  const add = (/** @type {SbPlace} */ p, /** @type {number} */ y) => {
    p.tag.position.set((p.box.min.x + p.box.max.x) / 2, y, (p.box.min.z + p.box.max.z) / 2);
    g.add(p.tag);
    list.push(p);
  };
  const spots = placeSpots(S.plots);
  for (const q0 of twPlaces()) {
    const q = { ...q0, n: q0.p ? q0.n : nameOf(q0) },
      spot = spots[q.key];
    if (!spot) continue;
    const door = placeDoor(q.p && spot.lot ? { lot: spot.lot, at: spot.at } : spot);
    // A fixed place, in the building it moved into.
    if (typeof q.key === 'string' && spot.model && spot.m) {
      const s = modelSpot(spot.model, spot.m);
      add({ q, ...s, tag: buildingTag(q) }, s.box.max.y + 0.9);
      continue;
    }
    if (q.key === 'portal') {
      const [x, z] = spot.at,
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
    }
    const lot = spot.lot;
    if (!lot) continue;
    const [x, z, turn, w, d] = lot,
      y = heightAt(x, z),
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
