// Which model stands where in Stonebridge's Great Square district: the table js/stonebridgemodels.js
// (made by scripts/stonebridgedata.mjs), its places written out in full.
// models: each model's box as loaded (min x, y, z, max x, y, z) and its tint (a colour scale);
// placed: [model, then the matrix from the model's own space to the town's, by columns, its
// last row (0, 0, 0, 1) left out]; lots: the building lots in plot order, each [x, z, turn,
// width, depth] (its front, +z before the turn, faces the square).
import { TOWN_MODELS } from './stonebridgemodels.js';

/** A model's place in full: most are written in 6 numbers (scripts/packplaces.js says how).
 * @param {number[]} m */
const full = m => {
  if (m.length > 6) return m;
  const [c, s, h, x, y, z] = m;
  return [c, 0, s, 0, h, 0, 0 - s, 0, c, x, y, z];
};
/** @type {{ models: Record<string, { box: number[], tint: number }>, placed: [string, ...number[]][], lots: number[][] }} */
export const PLACES = {
  models: TOWN_MODELS.models,
  placed: Object.entries(TOWN_MODELS.stands).flatMap(([name, all]) =>
    all.map(m => /** @type {[string, ...number[]]} */ ([name, ...full(m)])),
  ),
  lots: TOWN_MODELS.lots,
};
