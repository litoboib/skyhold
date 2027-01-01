// Where Stonebridge's models stand (js/stonebridgemodels.js), written in few numbers by
// scripts/packplaces.js and read again as PLACES (js/stonebridgeplaces.js).
const { withGame, eq, ok } = require('./lib');
const { packPlaces } = require('../../scripts/packplaces.js');
const { fingerprint } = require('../../scripts/packgrid.js');

// All 515 models, every number, and the lots, as they were when each matrix stood written in full.
// After a building is moved on purpose, scripts/stonebridgedata.mjs says the new one.
const TOWN = 'd5bc84941b606a0c';
const mark = places => fingerprint(Buffer.from(JSON.stringify(places)));
const read = game => game.evaluate(() => JSON.parse(JSON.stringify(PLACES)));

module.exports = {
  'every model of the town stands where it stood before the table was packed': () =>
    withGame({}, async game => {
      const places = await read(game);
      eq(places.placed.length, 515);
      ok(
        places.placed.every(p => p.length === 13 && p.slice(1).every(Number.isFinite)),
        'a name and 12 numbers each',
      );
      eq(mark(places), TOWN);
      places.placed[200][10] += 0.0001;
      ok(mark(places) !== TOWN, 'one model moved by a hair is noticed');
    }),
  'the packer writes the table that is there': () =>
    withGame({}, async game => {
      const { placed } = await read(game);
      eq(
        packPlaces(placed),
        await game.evaluate(() => JSON.parse(JSON.stringify(TOWN_MODELS.stands))),
      );
    }),
  'a tilted model keeps all its numbers, and names out of order are refused': () => {
    const flat = ['lamp', 0.6, 0, 0.8, 0, 2, 0, -0.8, 0, 0.6, 1, 2, 3],
      off = ['lamp', 0.6, 0, 0.8, 0, 2, 0, -0.8001, 0, 0.6, 1, 2, 3],
      tilted = ['lamp', 0.6, 0.1, 0.8, 0, 2, 0, -0.8, 0, 0.6, 1, 2, 3];
    eq(packPlaces([flat, off, tilted]), {
      lamp: [[0.6, 0.8, 2, 1, 2, 3], off.slice(1), tilted.slice(1)],
    });
    let said = '';
    try {
      packPlaces([flat, ['barrel', ...flat.slice(1)], flat]);
    } catch (e) {
      said = e.message;
    }
    ok(/not sorted/.test(said), said);
  },
};
