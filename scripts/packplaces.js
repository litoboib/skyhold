// How js/stonebridgemodels.js, where Stonebridge's models stand, is written in few numbers, a line for
// each model, so that a building moved changes only its own line. (js/stonebridgeplaces.js reads it.)
//
// Where a model stands is a matrix of 12 numbers, by columns: how it is turned and sized, then x, y, z.
// One that is only turned on its foot and sized (nearly all of them) has its turn in there twice, and
// zeros: [c, 0, s, 0, h, 0, -s, 0, c, x, y, z]. It is written [c, s, h, x, y, z]. Any other (tilted, or
// a hair off by rounding) keeps its 12. Nothing is rounded here.

/** @typedef {[string, ...number[]]} Placed */
/** @param {number[]} m */
const few = m => {
  const [c, a, s, b, h, d, back, e, same, x, y, z] = m;
  return !a && !b && !d && !e && c === same && s === 0 - back ? [c, s, h, x, y, z] : m;
};
/** The models by name, each with its places in the order they had. @param {Placed[]} placed */
function packPlaces(placed) {
  const by = /** @type {Record<string, number[][]>} */ ({});
  let last = '';
  for (const [name, ...m] of placed) {
    // (The reader gives them back name by name: a name in two stretches would change the order.)
    if (name !== last && by[name]) throw new Error('not sorted by name: ' + name);
    (by[(last = name)] ||= []).push(few(m));
  }
  return by;
}
/** The file js/stonebridgemodels.js, before it is laid out (prettier).
 * @param {{ models: object, placed: Placed[], lots: number[][] }} places */
const placesFile = ({ models, placed, lots }) =>
  `// Which model stands where in Stonebridge's Great Square district (within 52 of the middle),
// made by scripts/stonebridgedata.mjs from the grey box: do not edit by hand, run that again.
// Read it through PLACES (js/stonebridgeplaces.js), which says what each part is; how \`stands\` is
// written: scripts/packplaces.js.
/** @type {{ models: Record<string, { box: number[], tint: number }>, stands: Record<string, number[][]>, lots: number[][] }} */
export const TOWN_MODELS = ${JSON.stringify({ models, stands: packPlaces(placed), lots })};
`;
module.exports = { packPlaces, placesFile };
