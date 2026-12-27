// The goblin town's props (js/goblinprops.js): what stands on each closed spot of its map, and that
// the made ruins stay where the models never come.
const { withPage, eq, noErrors } = require('./lib'),
  { party } = require('./party');

module.exports = {
  'the ruins, tents and camps come in place of the made ruins, each on its own closed ground': () =>
    withPage(
      {
        viewport: { width: 844, height: 390 },
        init: "window.SKYHOLD_PACKS = Object.fromEntries(['ruin','tent','loot','banner','campfire','barricade','throne','greatbanner','drum'].map(n => ['goblin-' + n, '/assets/packs/goblin-' + n + '.glb']))",
      },
      async page => {
        await page.evaluate(p => {
          eval(`(${p})(1, 1)`);
          startDungeon(1);
          R.speed = 0;
        }, String(party));
        if (process.env.TEST_DIST) return noErrors(page); // (the single file has no models beside it)
        await page.waitForFunction(() => D3?.props);
        await page.evaluate(() => {
          cancelAnimationFrame(R.raf);
          d3Draw(); // (the camera behind the party)
          d3Draw();
        });
        const seen = await page.evaluate(() => {
          const m = R.map,
            homes = goblinHomes(m.houses),
            fires = goblinFires(m),
            near = (p, h) => Math.hypot(p.x - h.x, p.y - h.y) <= Math.hypot(h.w, h.h) / 2 + 1;
          return {
            old: D3.ruins,
            // Only those in view are drawn, each kind in one go.
            few: D3.props.every(p => p.mesh.count < p.all.length),
            some: D3.props.some(p => p.mesh.count > 0),
            kinds: [...new Set(homes.map(h => h.kind))].sort(),
            // Every house has something standing on it.
            bare: m.houses.filter(
              h =>
                !D3.props.some(p =>
                  p.all.some(o => near({ x: o.ball.center.x / T3S, y: o.ball.center.z / T3S }, h)),
                ),
            ).length,
            // Each fire burns on the ground of its own house, and the map's own have not moved.
            stray: fires.filter((f, i) => !inHouse(m.houses[i >> 1], f.x, f.y)).length,
            same: fires.length === m.fires.length && fires.some((f, i) => f !== m.fires[i]),
            drawn: D3.fires.length === fires.length,
          };
        });
        eq(seen, {
          ...{ old: null, few: true, some: true },
          kinds: ['heap', 'ruin', 'tent', 'yard'],
          ...{ bare: 0, stray: 0, same: true, drawn: true },
        });
        noErrors(page);
      },
    ),
  'without the models the made ruins stay': () =>
    withPage({ init: 'window.SKYHOLD_PACKS = {}' }, async page => {
      await page.evaluate(p => {
        eval(`(${p})(1, 1)`);
        startDungeon(1);
        R.speed = 0;
      }, String(party));
      await page.waitForFunction(() => D3?.figs.size > 0);
      eq(await page.evaluate(() => [!!D3.ruins?.parent, !!D3.props]), [true, false], 'made ruins');
      noErrors(page);
    }),
};
