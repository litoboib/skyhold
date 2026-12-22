// Stonebridge after dark: windows light up at dusk, pools of light lie under the lamps and before
// the doors, and late at night most houses go dark while the inns, the tavern and the shops stay
// lit. The panes are a second picture in each building's file (scripts/townwindows.mjs).
import { S } from './core.js';
import { wxNow } from './weather.js';
import { t3DrawnTex } from './town3d.js';
import { PLACES } from './stonebridgeplaces.js';
import { heightAt, placeDoor, placeSpots } from './stonebridge.js';
import { tfxOn } from './townfx.js';

export const GLOW = {
  // How far the lights are up in each part of the day.
  phase: /** @type {Record<string, number>} */ ({ night: 1, dusk: 0.75, dawn: 0.5, day: 0 }),
  // How bright they are when all the way up: the panes, and the pools on the ground.
  pane: 1.15,
  pool: 0.5,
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
 * @type {{ list: { mats: any[], house: number | null, model: string | null }[], pools: any,
 *   level: number, sig: string }}
 */
export const SQN = { list: [], pools: null, level: -1, sig: '' };

/** Starts over, for a scene built again. */
export function nightClear() {
  Object.assign(SQN, { list: [], pools: null, level: -1, sig: '' });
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
  // Always the same homes stay up late: chosen by where they stand.
  const e = o.matrix.elements,
    at = Math.sin(e[12] * 12.9898 + e[14] * 78.233) * 43758.5453,
    home = !!model && model.startsWith('house');
  SQN.list.push({ mats, house: home ? at - Math.floor(at) : null, model });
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
// The pools: soft round patches just above the ground, all one mesh, brightened as light is.
function pools(/** @type {any} */ scene) {
  const geos = [],
    color = new THREE.Color();
  const add = (
    /** @type {number} */ x,
    /** @type {number} */ z,
    /** @type {number} */ r,
    /** @type {number} */ hex,
  ) => {
    const g = new THREE.PlaneGeometry(r * 2, r * 2);
    g.rotateX(-Math.PI / 2);
    g.translate(x, heightAt(x, z) + 0.05, z);
    color.set(hex);
    const c = new Float32Array(12);
    for (let i = 0; i < 4; i++) c.set([color.r, color.g, color.b], i * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    geos.push(g);
  };
  for (const [name, ...m] of PLACES.placed) {
    if (name === 'lamp') add(m[9], m[11], 2.7, 0xffa550);
    if (!(name in DOOR)) continue;
    const d = placeDoor({ model: name, m, at: [m[9], m[11]] });
    add(d.x + d.fx * 0.4, d.z + d.fz * 0.4, 2.9, DOOR[name]);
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
  o.renderOrder = 1;
  scene.add(o);
  return o;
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
    sig = [level.toFixed(3), late, [...dark].join()].join('|');
  SQN.level = level;
  if (sig === SQN.sig) return;
  SQN.sig = sig;
  for (const b of SQN.list) {
    const up = b.house === null || b.house < (late ? GLOW.late : GLOW.evening),
      on = up && !(b.model && dark.has(b.model));
    for (const m of b.mats) m.emissiveIntensity = on ? level * GLOW.pane : 0;
  }
  if (!SQN.pools) SQN.pools = pools(scene);
  SQN.pools.visible = level > 0;
  SQN.pools.material.opacity = level * GLOW.pool;
}
