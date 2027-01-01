// Where nobody can walk in Stonebridge (js/stonebridgesolids.js), written in few signs by
// scripts/packgrid.js and read again by solidGrid (js/stonebridgeblock.js).
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');
const { packGrid, solidsFile, fingerprint } = require('../../scripts/packgrid.js');

// Every square of the town's grid as it was when each number still stood apart, 36 KB of them. After
// a building is moved on purpose, scripts/stonebridgedata.mjs says the new one.
const TOWN = '7728079c2be4e83b';

module.exports = {
  'the walking map is the same as before it was packed, square for square': () =>
    withGame({}, async game => {
      const { grid, size, cell } = await game.evaluate(() => ({
        grid: Array.from(solidGrid()),
        size: SOLIDS.size,
        cell: SOLIDS.cell,
      }));
      eq([size, cell, grid.length], [704, 0.25, 704 * 704]);
      eq(fingerprint(grid), TOWN);
      const was = fingerprint(grid);
      grid[300 * size + 300] ^= 1;
      ok(fingerprint(grid) !== was, 'one square changed is noticed');
    }),
  'the file is what the packer writes for that map': () =>
    withGame({}, async game => {
      const grid = await game.evaluate(() => Array.from(solidGrid()));
      eq(
        fs.readFileSync(path.join(__dirname, '../../js/stonebridgesolids.js'), 'utf8'),
        solidsFile(grid, 704, 0.25),
      );
    }),
  'every length of run comes back, open or solid, to the very edge': () =>
    withGame({}, async game => {
      // Row n: n open squares, then solid to the end; and the other way round.
      const size = 704;
      for (const flip of [0, 1]) {
        const grid = Array.from({ length: size * size }, (_, k) =>
            k % size < Math.floor(k / size) ? flip : 1 - flip,
          ),
          packed = packGrid(grid, size);
        const back = await game.evaluate(
          ({ size, letters, short, lines }) => {
            const kept = { ...SOLIDS };
            Object.assign(SOLIDS, { size, letters, short, lines });
            const out = Array.from(solidGrid());
            Object.assign(SOLIDS, kept);
            return out;
          },
          { size, ...packed },
        );
        ok(
          back.every((v, k) => v === grid[k]),
          'came back changed, flip ' + flip,
        );
      }
    }),
};
