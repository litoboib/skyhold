// Where the town's places stand in Stonebridge (docs/proposals/TOWN_IN_GAME.md, section 7): each
// building, lot and the portal, the outline of a placed model, and the spot before each door.

import { PLACES } from './stonebridgeplaces.js';
import { at } from './stonebridge.js';

// The places keep their island keys (plot numbers, 'lodge', 'portal', ...), so their panels,
// rooms and screens stay the same; only where they stand moved. The 3D town (js/square3dplaces.js)
// and the map (js/sbmap.js) both read this, so the two always agree.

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
// Until one of them is built, such a building stands waiting: a place of its own under its
// model's name, which says what to build to put it to work (the owner, 25 December 2026: "Where's
// the blacksmith?").
export const WAITS = /** @type {Record<string, string>} */ ({
  blacksmith: 'smithy',
  apothecary: 'apoth',
});
// The dungeon portal: on the Great Square's west side, turned from facing the fountain towards the
// usual camera (south of it), which would see the ring edge on and its glow hardly at all.
export const PORTAL = { deg: 272, r: 13.5, turn: -0.8 };

/** The owner's small models that stand along the streets (js/stonebridgedress.js), by name... */
export const SMALL =
  /^(bench|lamp|lantern-post|broken-fence|mossy-stone|flower-box|barrel|trough|flower-bush|pennants|crystal-lamp|picket|cat-bench|baskets|potted-shrub|wood-shed|goods-cart|rowing-boat|rose-gate|sack|ladder|flat-rock|tall-rock|milestone|mooring-post)$/;
/** ...and those that hang overhead: nobody walks into them. */
export const HUNG = /^(sign-|wall-lamp$)/;

/** The first placement of a model in the town (its 12 matrix numbers), or null. */
export function placedAt(/** @type {string} */ name) {
  const m = PLACES.placed.find(p => p[0] === name);
  return m ? /** @type {number[]} */ (m.slice(1)) : null;
}
/**
 * A placed model seen from above: its four corners [x, z], its middle, and the way its front
 * faces (a unit [x, z]). m is its 12 matrix numbers (by columns, the last row left out).
 * @param {string} name @param {number[]} m
 */
export function outline(name, m) {
  const b = PLACES.models[name].box,
    // A point in the model's own space, in the town's (x and z only).
    pt = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) =>
      /** @type {[number, number]} */ ([
        m[0] * x + m[3] * y + m[6] * z + m[9],
        m[2] * x + m[5] * y + m[8] * z + m[11],
      ]),
    y = (b[1] + b[4]) / 2,
    corners = [pt(b[0], y, b[2]), pt(b[3], y, b[2]), pt(b[3], y, b[5]), pt(b[0], y, b[5])],
    mid = pt((b[0] + b[3]) / 2, y, (b[2] + b[5]) / 2),
    fx = m[6],
    fz = m[8],
    l = Math.hypot(fx, fz) || 1;
  return { corners, mid, face: /** @type {[number, number]} */ ([fx / l, fz / l]) };
}
/**
 * Where each place stands, for the plots as built now: in a Stonebridge building of its own
 * (model, m), on its lot (lot: [x, z, turn, w, d]), or for the portal at its spot. A plot whose
 * building moved into its own Stonebridge building still has its lot, left bare.
 * @param {({ k: string } | null)[]} plots
 * @returns {Record<string, { model?: string, m?: number[], lot?: number[], at: [number, number] }>}
 */
export function placeSpots(plots) {
  /** @type {Record<string, { model?: string, m?: number[], lot?: number[], at: [number, number] }>} */
  const out = {};
  for (const [key, model] of Object.entries(MOVED)) {
    const m = placedAt(model);
    if (m) out[key] = { model, m, at: outline(model, m).mid };
  }
  out.portal = { at: at(PORTAL.deg, PORTAL.r) };
  const taken = new Set();
  plots.forEach((p, i) => {
    const lot = PLACES.lots[i];
    if (!lot) return;
    const own = p && /** @type {Record<string, string>} */ (OWN)[p.k],
      m = own && !taken.has(own) ? placedAt(own) : null;
    if (own && m) {
      taken.add(own);
      out[i] = { model: own, m, lot, at: outline(own, m).mid };
    } else out[i] = { lot, at: [lot[0], lot[1]] };
  });
  for (const model in WAITS) {
    const m = taken.has(model) ? null : placedAt(model);
    if (m) out[model] = { model, m, at: outline(model, m).mid };
  }
  return out;
}
/**
 * Where a champion stands to use a place, a step in front of its front, and the way that front
 * faces (fx, fz).
 * @param {ReturnType<typeof placeSpots>[string]} spot
 */
export function placeDoor(spot) {
  if (spot.model && spot.m) {
    const o = outline(spot.model, spot.m),
      [fx, fz] = o.face,
      [, , c, d] = o.corners;
    return { x: (c[0] + d[0]) / 2 + fx * 1.1, z: (c[1] + d[1]) / 2 + fz * 1.1, fx, fz };
  }
  if (spot.lot) {
    const [x, z, turn, , d] = spot.lot,
      fx = Math.sin(turn),
      fz = Math.cos(turn),
      out = d / 2 + 1.1;
    return { x: x + fx * out, z: z + fz * out, fx, fz };
  }
  // The portal: in front of its steps.
  const [x, z] = spot.at,
    turn = Math.atan2(-x, -z) + PORTAL.turn,
    fx = Math.sin(turn),
    fz = Math.cos(turn);
  return { x: x + fx * 2.2, z: z + fz * 2.2, fx, fz };
}
