// Telling a damaged save from a good one (js/savecheck.js). Coming back to the page with one is in
// tests/recovery.test.js.
const { withGame, eq } = require('./lib');

module.exports = {
  'structural damage does not become the recovery copy': () =>
    withGame(async game => {
      const failures = await game.evaluate(() => {
        S.res.wood = 17;
        save();
        const samples = [
          { res: null },
          { res: { wood: 1 } },
          { unlocked: 1e9 },
          { v: -1 },
          { v: 0.5 },
          { bench: [null] },
          { plots: [{ k: 'forge', l: 1, w: 3 }] },
          { stash: [null] },
          { lodge: { lv: 1e9, rooms: [], chefs: [] } },
          { def: { guards: [null] } },
          { exp: { team: 42 } },
          { firstDone: {} },
        ];
        return samples.filter(patch => {
          const bad = JSON.stringify({ ...fresh(), ...patch });
          localStorage.setItem('skyhold', bad);
          setS(load() || fresh());
          finishLoad();
          return (
            saveProblem !== 'restored' ||
            S.res.wood !== 17 ||
            JSON.parse(localStorage.getItem('skyhold-good')).res.wood !== 17 ||
            localStorage.getItem('skyhold-broken') !== bad
          );
        });
      });
      eq(failures, [], 'all structural errors recovered');
    }),
  'a recovery copy from a newer version is left alone, and so is the older town beside it': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        S.manaCrystals = 17;
        save();
        const town = localStorage.getItem('skyhold') + ' ',
          copy = JSON.stringify({ ...JSON.parse(town), v: SAVE_V + 1 }) + ' ';
        localStorage.setItem('skyhold', town);
        localStorage.setItem('skyhold-good', copy);
        setS(load() || fresh());
        finishLoad();
        const saved = save();
        return [
          saveProblem,
          saved,
          localStorage.getItem('skyhold') === town,
          localStorage.getItem('skyhold-good') === copy,
        ];
      });
      eq(r, ['newer', false, true, true], 'both as they were');
    }),
};
