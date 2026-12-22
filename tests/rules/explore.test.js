// What an expedition brings back (js/wildgate.js).
const { withGame, ok } = require('./lib');

module.exports = {
  'every expedition area brings back fitting ingredients': () =>
    withGame(async game => {
      await game.found(4);
      const bad = await game.evaluate(() => {
        const b = [];
        for (const z of ALLZ) {
          const se = SEASONS.find(s => s.z.includes(z)).n;
          S.ing = {};
          S.exp = {
            team: S.bench.slice(0, 3).map(c => c.name),
            z: z.id,
            start: worldNow() - 6 * HR,
            end: worldNow() - 1,
          };
          expTick();
          const got = Object.keys(S.ing);
          if (!got.length) b.push(z.n + ' found nothing');
          got.forEach(k => {
            const I = INGREDIENTS[k];
            if ((I.land && I.land !== z.land) || (I.season && !I.season.includes(se)))
              b.push(z.n + ' found ' + k);
          });
          if (!/Ingredients:/.test(S.lastExp)) b.push(z.n + ' report');
        }
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
};
