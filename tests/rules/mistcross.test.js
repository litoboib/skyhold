// The Mist's one map, from the woods in the west to the frozen east (js/mist.js), by the rules alone.
const { withGame, eq, ok } = require('./lib');
module.exports = {
  'Connected map keeps time, regional gathering, bosses and weather': () =>
    withGame({ seed: 'pass' }, async game => {
      await game.found(0);
      const a = await game.evaluate(() => {
        fight(1, true);
        R.speed = 0;
        const m = R.mist;
        R.t = 5 * m.hour; // it rains from the fifth hour
        m.rollAt = 1e9;
        const bosses = R.gobs.filter(g => g.boss);
        const old = bosses.map(g => g.y);
        const visit = site => {
          Object.assign(R.lead, { x: site.x, y: site.y });
          raidStep(0.05);
          return [m.region, m.weather, m.wood, m.stone, R.mon];
        };
        const west = visit(R.map.chests[0]);
        const gain = m.fatigue;
        const east = visit(R.map.chests.find(c => c.x > R.map.divide));
        return [
          west,
          east,
          m.fatigue > 2 * gain,
          bosses.length,
          bosses.every((g, i) => g.y !== old[i]),
          R.t > 750 && R.t < 751,
        ];
      });
      eq(a[0], ['woods', 'Rain', 3, 2, 'Thornbound'], 'west');
      eq(a[1], ['frost', 'Blizzard', 4, 6, 'Frostborn'], 'east');
      ok(
        a[2] && a[3] === 2 && a[4] && a[5],
        'both bosses patrol while the clock and weather continue',
      );
    }),
};
