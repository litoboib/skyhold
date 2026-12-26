// Stonebridge after dark: windows light up at dusk, pools of light lie under the lamps and before
// the doors, and late at night most houses go dark while the inns, the tavern and the shops stay
// lit. The panes are a second picture in each building's file (scripts/townwindows.mjs).
import { S } from './core.js';
import { wxNow } from './weather.js';
import { t3DrawnTex } from './town3dkit.js';
import { PLACES } from './stonebridgeplaces.js';
import { LANTERN, crystalAt } from './square3dlife.js';
import { heightAt } from './stonebridgeground.js';
import { placeDoor, placeSpots } from './stonebridgespots.js';
import { ROWS } from './stonebridge.js';
import { boarded, homeFronts } from './square3dworks.js';
import { tfxOn } from './townfx.js';

export const GLOW = {
  // How far the lights are up in each part of the day.
  phase: /** @type {Record<string, number>} */ ({ night: 1, dusk: 0.75, dawn: 0.5, day: 0 }),
  // How bright they are when all the way up: the panes, and the pools on the ground.
  // (the owner asked for warmer evenings, 26 December 2026: 1.25 and 0.5 before)
  pane: 1.6,
  pool: 0.68,
  // The share of homes still lit: until 11 at night, and from then until people get up at 5.
  evening: 0.85,
  late: 0.3,
};
// The light that falls out of each kind of building's door (its colour).
const DOOR = /** @type {Record<string, number>} */ ({
  inn: 0xffb060,
  'budget-inn': 0xffb060,
  tavern: 0xffa850,
  'town-hall': 0xffc078,
  'explorers-guild': 0xffb060,
  apothecary: 0xe8c060,
  blacksmith: 0xff7a30,
  bank: 0x58d8e8,
  enchanter: 0xa070ff,
});
/**
 * The buildings with windows. house: a home, which may go dark at night (when it does: 0 to 1);
 * model: the building's model, or null for one on a lot.
 * @type {{ list: { mats: any[], house: number | null, row: number, model: string | null }[], pools: any,
 *   level: number, sig: string }}
 */
export const SQN = { list: [], pools: null, level: -1, sig: '' };

/** Starts over, for a scene built again. */
export function nightClear() {
  market = null;
  Object.assign(SQN, { list: [], pools: null, level: -1, sig: '' });
}
// Always the same homes stay up late, chosen by where they stand.
function bedtime(/** @type {number} */ x, /** @type {number} */ z) {
  const at = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return at - Math.floor(at);
}
/**
 * A building whose windows light up (its parts with a glowing picture, or `panes` of their own).
 * Drop the ones of a building taken down with nightDrop().
 */
export function nightAdd(
  /** @type {any} */ o,
  /** @type {string | null} */ model,
  /** @type {any[]} */ panes = [],
) {
  const mats = [...panes];
  if (model)
    o.traverse((/** @type {any} */ p) => {
      if (p.isMesh && p.material.emissiveMap) mats.push(p.material);
    });
  if (!mats.length) return;
  const e = o.matrix.elements,
    house = model?.startsWith('house') ? bedtime(e[12], e[14]) : null,
    // These are the same translations used by sqBuild when it places the six homes.
    row = model === 'house-a' ? ROWS.findIndex(([x, z]) => x === e[12] && z === e[14]) : -1;
  SQN.list.push({ mats, house, row, model });
  SQN.sig = '';
}
/** The buildings on lots were taken down (js/square3dplaces.js builds them again). */
export function nightDrop() {
  SQN.list = SQN.list.filter(b => b.model);
}
/** A material for lit panes that have no picture (the buildings on lots). */
export const paneMat = () =>
  new THREE.MeshLambertMaterial({ color: 0x27303c, emissive: 0xffac52, emissiveIntensity: 0 });

// Models whose place in the game lies in ruins: nobody is in, so they stay dark.
function ruined() {
  const out = new Set();
  if (!(S.lodge && S.lodge.hp <= 0) && !S.plots.some(p => p && p.hp <= 0)) return out;
  const spots = placeSpots(S.plots);
  S.plots.forEach((p, i) => {
    if (p && p.hp <= 0 && spots[i]?.model) out.add(spots[i].model);
  });
  if (S.lodge && S.lodge.hp <= 0 && spots.lodge?.model) out.add(spots.lodge.model);
  return out;
}
// A painted trade emblem hangs from each stall. All of them are one picture, side by side, so that
// the graphics chip draws every sign of the square in one go.
const TRADES = ['market-stall', 'market-stall-cloth', 'market-stall-herbs'];
function tradeSigns() {
  const map = t3DrawnTex(128 * TRADES.length, 160, g =>
      TRADES.forEach((trade, i) => {
        g.save();
        g.translate(128 * i, 0);
        tradeSign(g, trade);
        g.restore();
      }),
    ),
    paint = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5 });
  // (trade: which of them this board shows)
  paint.onBeforeCompile = (/** @type {any} */ sh) => {
    sh.vertexShader =
      'attribute float trade;\n' +
      sh.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>\nvMapUv.x = (vMapUv.x + trade) / ${TRADES.length}.;`,
      );
  };
  return paint;
}
function tradeSign(/** @type {CanvasRenderingContext2D} */ g, /** @type {string} */ trade) {
  const herbs = trade.endsWith('herbs'),
    cloth = trade.endsWith('cloth');
  g.beginPath();
  g.moveTo(5, 5);
  g.lineTo(123, 5);
  g.lineTo(123, 119);
  g.lineTo(64, 154);
  g.lineTo(5, 119);
  g.closePath();
  g.fillStyle = herbs ? '#126556' : cloth ? '#374887' : '#992e32';
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#ecc27d';
  g.stroke();
  g.fillStyle = g.strokeStyle = '#fff1be';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.beginPath();
  if (herbs) {
    g.moveTo(64, 119);
    g.lineTo(64, 55);
    g.stroke();
    for (const [x, y, r] of [
      [64, 41, 0],
      [40, 62, -0.85],
      [88, 62, 0.85],
      [40, 95, -0.85],
      [88, 95, 0.85],
    ]) {
      g.beginPath();
      g.ellipse(x, y, 10, 20, r, 0, Math.PI * 2);
      g.fill();
    }
  } else if (cloth) {
    g.translate(64, 70);
    g.rotate(0.35);
    for (const y of [-42, 42]) g.fillRect(-36, y - 5, 72, 10);
    for (let y = -22; y <= 32; y += 13) {
      g.moveTo(-24, y);
      g.lineTo(24, y - 10);
    }
    g.stroke();
  } else {
    g.ellipse(64, 34, 9, 19, 0.95, 0, Math.PI * 2);
    g.fill();
    for (const x of [49, 79]) {
      g.beginPath();
      g.ellipse(x, 83, 24, 34, (x - 64) * 0.017, 0, Math.PI * 2);
      g.fill();
    }
  }
}
// Puts a sign's board where it hangs now, in the one mesh all the stalls share.
function hang(/** @type {{ board: any, mesh: any, i: number }} */ { board, mesh, i }) {
  board.scale.setScalar(board.visible ? 1 : 0);
  board.updateMatrix();
  mesh.setMatrixAt(i, board.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}
function marketSigns(/** @type {any} */ scene) {
  const signs = /** @type {{ board: any, mesh: any, i: number }[]} */ ([]),
    timber = [],
    lights = [],
    stalls = PLACES.placed.filter(([n]) => n.startsWith('market-stall')),
    mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.66, 0.825).translate(0, -0.41, 0),
      tradeSigns(),
      stalls.length,
    );
  mesh.name = 'market-signs';
  mesh.frustumCulled = false; // (its bounds are one sign's)
  mesh.geometry.setAttribute(
    'trade',
    new THREE.InstancedBufferAttribute(
      Float32Array.from(stalls, ([n]) => Math.max(0, TRADES.indexOf(n))),
      1,
    ),
  );
  scene.add(mesh);
  for (const [model, ...m] of stalls) {
    const { x, z, fx, fz } = placeDoor({ model, m, at: [m[9], m[11]] });
    const px = x - fx * 0.99 + fz * 0.92,
      pz = z - fz * 0.99 - fx * 0.92,
      base = heightAt(px, pz),
      yaw = Math.atan2(fx, fz);
    timber.push(new THREE.BoxGeometry(0.08, 3.12, 0.08).translate(px, base + 1.56, pz));
    timber.push(
      new THREE.BoxGeometry(0.96, 0.075, 0.075)
        .rotateY(yaw)
        .translate(px - fz * 0.36, base + 3, pz + fx * 0.36),
    );
    timber.push(new THREE.ConeGeometry(0.2, 0.15, 6).translate(px, base + 3.47, pz));
    timber.push(new THREE.BoxGeometry(0.26, 0.075, 0.26).translate(px, base + 3.06, pz));
    lights.push(
      new THREE.SphereGeometry(0.14, 5, 3).scale(1, 1.55, 1).translate(px, base + 3.22, pz),
    );
    const board = new THREE.Group();
    board.position.set(px - fz * 0.45, base + 2.98, pz + fx * 0.45);
    board.rotation.order = 'YXZ';
    board.rotation.y = yaw;
    signs.push({ board, mesh, i: signs.length });
  }
  const caps = new THREE.MeshBasicMaterial();
  scene.add(
    new THREE.Mesh(
      THREE.mergeGeometries(timber),
      new THREE.MeshLambertMaterial({ color: 0x77432a }),
    ),
    new THREE.Mesh(THREE.mergeGeometries(lights), caps),
  );
  for (const g of [...timber, ...lights]) g.dispose();
  return { signs, caps, time: 0 };
}
let market = /** @type {ReturnType<typeof marketSigns>|null} */ (null);

// The pools: soft round patches just above the ground, all one mesh, brightened as light is.
function pools(/** @type {any} */ scene) {
  const geos = [],
    doorways = [],
    color = new THREE.Color();
  const add = (
    /** @type {number} */ x,
    /** @type {number} */ z,
    /** @type {number} */ r,
    /** @type {number} */ hex,
    yaw = 0,
    width = r,
  ) => {
    const g = new THREE.PlaneGeometry(width * 2, r * 2);
    g.rotateX(-Math.PI / 2).rotateY(yaw);
    g.translate(x, heightAt(x, z) + 0.05, z);
    color.set(hex);
    const c = new Float32Array(16);
    for (let i = 0; i < 4; i++) c.set([color.r, color.g, color.b, 1], i * 4);
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
    geos.push(g);
  };
  // The first six quads belong to the Inn Quarter, in house order. Cast a
  // short oval of light past each rush mat, along the way the door faces.
  for (const [x, z, yaw, scale] of ROWS) {
    const d = PLACES.models['house-a'].box[5] * scale + 0.45;
    add(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.35, 0xffa043, yaw, 0.91);
  }
  for (const [name, ...m] of PLACES.placed) {
    if (name === 'lamp') add(m[9], m[11], 3.1, 0xffa04a);
    const [cx, , cz] = crystalAt(name, m) || [];
    if (cx !== undefined) add(cx, cz, name === 'wall-lamp' ? 1.7 : 3.1, 0x4aa8ff);
    if (name === 'lantern-post')
      add(m[9] + m[0] * LANTERN[0], m[11] + m[2] * LANTERN[0], 2.6, 0xffa04a);
    if (name.startsWith('market-stall')) {
      const d = placeDoor({ model: name, m, at: [m[9], m[11]] });
      add(d.x - d.fx * 0.55, d.z - d.fz * 0.55, 2.35, name.endsWith('herbs') ? 0xffd892 : 0xff993e);
    }
    if (!(name in DOOR)) continue;
    const d = placeDoor({ model: name, m, at: [m[9], m[11]] });
    // Cast light along the door normal, leaving the cold paving to either side.
    doorways.push({ name, row: geos.length });
    add(d.x + d.fx * 0.35, d.z + d.fz * 0.35, 3.15, DOOR[name], Math.atan2(d.fx, d.fz), 1.63);
  }
  const map = t3DrawnTex(64, 64, g => {
      const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, '#ffffffff');
      fade.addColorStop(0.4, '#ffffff88');
      fade.addColorStop(1, '#ffffff00');
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
    }),
    o = new THREE.Mesh(
      THREE.mergeGeometries(geos),
      new THREE.MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
  geos.forEach(g => g.dispose());
  o.userData.doorways = doorways;
  o.renderOrder = 1;
  scene.add(o);
  return o;
}

// Hide dark doorsteps with alpha so even fog can't brighten them. The shared
// material handles the dusk fade without changing the vertices each frame.
function lightSteps(/** @type {boolean[]} */ lit, /** @type {Set<string>} */ dark) {
  const colors = SQN.pools.geometry.attributes.color;
  const set = (row, alpha) => {
    const first = row * 4;
    if (colors.getW(first) === alpha) return;
    for (let i = first; i < first + 4; i++) colors.setW(i, alpha);
    colors.needsUpdate = true;
  };
  lit.forEach((on, row) => set(row, on ? 0.75 : 0));
  for (const { name, row } of SQN.pools.userData.doorways) set(row, dark.has(name) ? 0 : 1);
}
/** Each frame: the lights go up at dusk and down at dawn, over a few seconds. */
export function sqNight(/** @type {any} */ scene, /** @type {number} */ dt) {
  const { phase, h } = wxNow(),
    want = GLOW.phase[phase],
    step = dt * 0.35,
    // At once on opening, and when moving things are turned off.
    level =
      SQN.level < 0 || !tfxOn()
        ? want
        : SQN.level + Math.max(-step, Math.min(step, want - SQN.level)),
    late = h >= 23 || h < 5,
    dark = ruined(),
    fronts = homeFronts(),
    sig = [level.toFixed(3), late, [...dark].join(), fronts].join('|');
  if (!market) market = marketSigns(scene);
  const wind = tfxOn();
  market.time += wind ? dt : 0;
  for (const sign of market.signs) {
    const { x, z } = sign.board.position;
    sign.board.rotation.x = wind
      ? 0.095 * Math.sin(market.time * 2.3 + x * 0.7 + z * 0.4) +
        0.035 * Math.sin(market.time * 4 + z)
      : 0;
    hang(sign);
  }
  market.caps.color.setRGB(1, 0.41 + 0.33 * level, 0.07 + 0.2 * level);
  SQN.level = level;
  if (sig === SQN.sig) return;
  SQN.sig = sig;
  // Decide once for panes and doorsteps, even before the house models arrive.
  const share = late ? GLOW.late : GLOW.evening,
    homes = ROWS.map(([x, z], i) => {
      const up = bedtime(x, z) < share;
      return fronts ? fronts[i] !== '0' && (!late || up) : up && !boarded(i, fronts);
    });
  for (const b of SQN.list) {
    const lit = b.row >= 0 ? homes[b.row] : b.house === null || b.house < share,
      on = lit && !(b.model && dark.has(b.model));
    for (const m of b.mats) m.emissiveIntensity = on ? level * GLOW.pane : 0;
  }
  if (!SQN.pools) SQN.pools = pools(scene);
  lightSteps(homes, dark);
  SQN.pools.visible = level > 0;
  SQN.pools.material.opacity = level * GLOW.pool;
}

// The stall itself fades when the camera crosses it. Keep its hanging sign
// clear of the champion as well, including while rotating the view.
export function clearSigns(/** @type {any} */ ray) {
  if (!market) return;
  const center = new THREE.Vector3();
  for (const sign of market.signs) {
    center.copy(sign.board.position);
    center.y -= 0.41;
    sign.board.visible = ray.distanceToPoint(center) > 1.05;
    hang(sign);
  }
}
