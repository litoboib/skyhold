// How js/stonebridgemodels.js, where Stonebridge's models stand, is written in few letters, a line for
// each model, so that a building moved changes only its own line. (js/stonebridgeplaces.js reads it.)
//
// Where a model stands is a matrix of 12 numbers, by columns: how it is turned and sized, then x, y, z.
// One that is only turned on its foot and sized (nearly all of them) has its turn in there twice, and
// zeros: [c, 0, s, 0, h, 0, -s, 0, c, x, y, z]. Of it [c, s, h, x, y, z] is kept. Any other (tilted, or
// a hair off by rounding) keeps its 12, behind a '!'.
//
// A number has at most four decimals, so it is kept as a whole number of ten-thousandths, twice that,
// and one more when it is below zero. That is written in LETTERS, lowest first: one of the first
// half ends the number, one of the second half says that more follows. Nothing is rounded here.
const LETTERS =
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&()*+,-./:;=>?@[]^_{|}~',
  HALF = LETTERS.length / 2;

/** @typedef {[string, ...number[]]} Placed */
/** @param {number[]} m */
const few = m => {
  const [c, a, s, b, h, d, back, e, same, x, y, z] = m;
  return !a && !b && !d && !e && c === same && s === 0 - back ? [c, s, h, x, y, z] : m;
};
/** @param {number} v */
function sign(v) {
  const whole = Math.round(v * 1e4);
  if (whole / 1e4 !== v) throw new Error('more than four decimals: ' + v);
  let n = Math.abs(whole) * 2 + (whole < 0 ? 1 : 0),
    out = '';
  for (; n >= HALF; n = Math.floor(n / HALF)) out += LETTERS[HALF + (n % HALF)];
  return out + LETTERS[n];
}
/** The models by name, each with its places in the order they had. @param {Placed[]} placed */
function packPlaces(placed) {
  const by = /** @type {Record<string, string>} */ ({});
  let last = '';
  for (const [name, ...m] of placed) {
    // (The reader gives them back name by name: a name in two stretches would change the order.)
    if (name !== last && by[name]) throw new Error('not sorted by name: ' + name);
    const kept = few(m);
    by[(last = name)] = (by[name] || '') + (kept.length > 6 ? '!' : '') + kept.map(sign).join('');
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
/** @type {{ models: Record<string, { box: number[], tint: number }>, letters: string, stands: Record<string, string>, lots: number[][] }} */
export const TOWN_MODELS = ${JSON.stringify({ models, letters: LETTERS, stands: packPlaces(placed), lots })};
`;
module.exports = { packPlaces, placesFile };
