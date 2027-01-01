// Which model stands where in Stonebridge's Great Square district: the table js/stonebridgemodels.js
// (made by scripts/stonebridgedata.mjs), its places written out in full.
// models: each model's box as loaded (min x, y, z, max x, y, z) and its tint (a colour scale);
// placed: [model, then the matrix from the model's own space to the town's, by columns, its
// last row (0, 0, 0, 1) left out]; lots: the building lots in plot order, each [x, z, turn,
// width, depth] (its front, +z before the turn, faces the square).
import { TOWN_MODELS } from './stonebridgemodels.js';

/** One model's places, each in full: its 12 numbers. (scripts/packplaces.js says how they are written.)
 * @param {string} text */
export function modelPlaces(text) {
  const { letters } = TOWN_MODELS,
    half = letters.length / 2,
    out = /** @type {number[][]} */ ([]);
  let i = 0;
  const number = () => {
      let n = 0;
      for (let by = 1; ; by *= half) {
        const d = letters.indexOf(text[i++]);
        n += (d % half) * by;
        if (d < half) break;
      }
      return n % 2 ? (1 - n) / 2e4 : n / 2e4;
    },
    numbers = (/** @type {number} */ many) => Array.from({ length: many }, number);
  while (i < text.length) {
    if (text[i] === '!') {
      i++;
      out.push(numbers(12));
      continue;
    }
    const [c, s, h, x, y, z] = numbers(6);
    out.push([c, 0, s, 0, h, 0, 0 - s, 0, c, x, y, z]);
  }
  return out;
}
/** @type {{ models: Record<string, { box: number[], tint: number }>, placed: [string, ...number[]][], lots: number[][] }} */
export const PLACES = {
  models: TOWN_MODELS.models,
  placed: Object.entries(TOWN_MODELS.stands).flatMap(([name, all]) =>
    modelPlaces(all).map(m => /** @type {[string, ...number[]]} */ ([name, ...m])),
  ),
  lots: TOWN_MODELS.lots,
};
