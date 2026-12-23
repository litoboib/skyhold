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
};
