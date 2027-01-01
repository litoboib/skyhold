// How a grid of open and solid squares is written into js/stonebridgesolids.js: few signs, and a line
// for every few rows, so that a building moved changes only the lines of the rows it stands on.
// (solidGrid in js/stonebridgeblock.js reads it again.)
//
// A row is a list of run lengths that alternate open, solid, open...; open squares at its end are left
// out. A run is one sign, its place in LETTERS, when it is short; a longer one is two: how many times
// all the letters go into it, counted from the last ones, then what is left over. Rows are parted by
// a space.
const LETTERS =
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!#$%&()*+,-./:;=>?@[]^_{|}~',
  ROWS = 8; // rows on a line

/** @param {ArrayLike<number>} grid 1 where solid, row by row @param {number} size squares in a row */
function packGrid(grid, size) {
  const n = LETTERS.length,
    short = n - Math.floor(size / n) - 1, // runs below this are one sign
    sign = (/** @type {number} */ run) =>
      run < short ? LETTERS[run] : LETTERS[short + Math.floor(run / n)] + LETTERS[run % n],
    lines = [];
  for (let from = 0; from < size; from += ROWS) {
    const rows = [];
    for (let r = from; r < Math.min(size, from + ROWS); r++) {
      let row = '',
        run = 0,
        on = 0;
      for (let i = 0; i < size; i++) {
        if ((grid[r * size + i] ? 1 : 0) !== on) {
          row += sign(run);
          run = 0;
          on ^= 1;
        }
        run++;
      }
      rows.push(on ? row + sign(run) : row);
    }
    lines.push(rows.join(' '));
  }
  return { letters: LETTERS, short, lines };
}
/** The file js/stonebridgesolids.js. @param {ArrayLike<number>} grid @param {number} size @param {number} cell */
function solidsFile(grid, size, cell) {
  const { letters, short, lines } = packGrid(grid, size);
  return `// Where in Stonebridge a champion cannot stand (buildings, stalls, trees, lamps...), made by
// scripts/stonebridgedata.mjs from the grey box: do not edit by hand, run that again.
// A grid of ${size} by ${size} squares, ${cell} across, from the north-west corner of the
// town wall (-88, -88), row by row (north to south, each west to east), ${ROWS} rows on a line. How a row
// is written: scripts/packgrid.js; it is read by solidGrid in js/stonebridgeblock.js.
export const SOLIDS = {
  cell: ${cell},
  size: ${size},
  letters:
    '${letters}',
  short: ${short},
  lines: [
${lines.map(l => `    '${l}',`).join('\n')}
  ],
};
`;
}
/** A short name for exactly these squares: one square changed gives another.
 * @param {ArrayLike<number>} grid */
const fingerprint = grid =>
  require('crypto').createHash('sha256').update(Uint8Array.from(grid)).digest('hex').slice(0, 16);
module.exports = { packGrid, solidsFile, fingerprint };
