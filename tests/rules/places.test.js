// Where Stonebridge's models stand (js/stonebridgemodels.js), written in few letters by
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
  'places of every kind and size of number come back; what cannot be kept is refused': () =>
    withGame({}, async game => {
      const flat = ['lamp', 0.6, 0, 0.8, 0, 2, 0, -0.8, 0, 0.6, 1, 2, 3],
        off = ['lamp', 0.6, 0, 0.8, 0, 2, 0, -0.8001, 0, 0.6, 1, 2, 3],
        tilted = ['lamp', 0.6, 0.1, 0.8, 0, 2, 0, -0.8, 0, 0.6, 1, 2, 3],
        far = ['lamp', 0, 0, -1, 0, 0.0001, 0, 1, 0, 0, -58.9999, -0.0001, 1234.5678],
        // (where a number grows by a letter: 44 halves of a ten-thousandth, and 44 times that)
        steps = [-0.0023, -0.0022, -0.0021, 0.0021, 0.0022, 0.0023, 0.0967, 0.0968, 0.0969].map(
          v => ['lamp', 1, 0, 0, 0, 1, 0, 0, 0, 1, v, 0, -v],
        ),
        all = [flat, off, tilted, far, ...steps, tilted, flat],
        { lamp } = packPlaces(all);
      const back = await game.evaluate(text => JSON.parse(JSON.stringify(modelPlaces(text))), lamp);
      eq(
        back,
        all.map(p => p.slice(1)),
      );
      eq(lamp.split('!').length, 4, 'only those not simply turned keep all 12');
      const said = placed => {
        try {
          packPlaces(placed);
        } catch (e) {
          return e.message;
        }
        return '';
      };
      ok(/not sorted/.test(said([flat, ['barrel', ...flat.slice(1)], flat])), 'names out of order');
      ok(/four decimals/.test(said([['lamp', 0.60001, ...flat.slice(2)]])), 'a finer number');
    }),
};
