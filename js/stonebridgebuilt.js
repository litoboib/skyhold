// What stands on Stonebridge's building lots and where the portal is, for walking: worked out from
// what is built (the save's plots), with no picture needed. The town view asks for it whenever it
// builds its places again (sbPlaces in js/square3dplaces.js).
import { BUILT, STAKED } from './stonebridgeblock.js';
import { PORTAL, placeSpots } from './stonebridgespots.js';

/** How much narrower and shallower than its lot a building on it is. */
export const LOT_MARGIN = 1.4;
/**
 * Fills BUILT (the boxes nobody walks through) and STAKED (the lots still empty) of
 * js/stonebridgeblock.js from the plots.
 * @param {any[]} plots
 */
export function standing(plots) {
  const spots = placeSpots(plots);
  BUILT.length = 0;
  plots.forEach((p, i) => {
    const spot = spots[i];
    if (!spot || !spot.lot) return;
    const [x, z, turn, w, d] = spot.lot;
    STAKED[i] = !p;
    // A plot whose building stands in its own Stonebridge building leaves its lot bare.
    if (!p || (spot.model && spot.m)) return;
    BUILT.push({ x, z, turn, hw: (w - LOT_MARGIN) / 2 + 0.35, hd: (d - LOT_MARGIN) / 2 + 0.35 });
  });
  const gate = spots.portal;
  if (gate && !(gate.model && gate.m)) {
    const [x, z] = gate.at;
    BUILT.push({ x, z, turn: Math.atan2(-x, -z) + PORTAL.turn, hw: 1.9, hd: 0.9 });
  }
}
