// The trial of a much bigger land in 3D (js/bigland3d.js): it opens only when asked for, its pieces
// are ready before the party comes to them, and its graphics memory stays the same however far they
// walk. (The built game has no such land: tests/dev.test.js.)
const { withPage, newGame, wait3d, shows, ok, eq } = require('./lib');
const PHONE = { viewport: { width: 640, height: 360 }, touch: true, seed: 'bigland' };
const source = fn => () => (process.env.TEST_DIST ? undefined : fn());

// The trial, opened over a town in 3D, with the pictures asked for by the test one by one.
async function opened(page) {
  await newGame(page, 4);
  await page.evaluate(() => {
    SET.town = 'walk';
    UI.busy = false;
    draw();
  });
  await wait3d(page);
  await page.evaluate(async () => {
    (await import('/js/bigland3d.js')).openBigLand(1);
    cancelAnimationFrame(R.raf);
    R.speed = 0;
    d3Draw();
  });
}

module.exports = {
  'the address opens the trial, and leaves the saved town alone': source(() =>
    withPage(PHONE, async page => {
      await newGame(page, 2);
      const was = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      ok(was && !(await page.evaluate(() => !!R)), 'no trial unless asked for');
      await page.goto(page.url().split('?')[0] + '?land=big&seed=2');
      await shows(page, () => R && R.map.land && D3 && D3.land, 'the trial opens');
      eq(await page.evaluate(() => R.map.land.seed), 2, 'the seed asked for');
      // (the town itself was saved once more as its page closed, with a later time of day)
      const [before, after] = await page.evaluate(() => {
        const was = localStorage.getItem('skyhold');
        save();
        return [was, localStorage.getItem('skyhold')];
      });
      ok(after === before, 'saving writes nothing during the trial');
      eq(JSON.parse(after).champs, JSON.parse(was).champs, 'the champions in the saved town');
    }),
  ),
  'every piece is ready before it is on the screen, at twice a walking pace': source(() =>
    withPage(PHONE, async page => {
      await opened(page);
      const r = await page.evaluate(() => {
        // The camera alone, 30 pictures a second: up the land and across it, corner to corner.
        const { step, stats } = D3.land,
          at = { x: 67, z: 168 },
          pace = (2 * 85) / 40 / 30,
          first = stats.painted;
        step(at, 640, 360);
        const was0 = stats.late,
          where = [];
        let most = 0;
        for (const [x, z] of [
          [67, 5],
          [130, 5],
          [5, 165],
        ])
          while (Math.hypot(x - at.x, z - at.z) > pace) {
            const d = Math.hypot(x - at.x, z - at.z),
              was = stats.painted + stats.stood;
            at.x += ((x - at.x) / d) * pace;
            at.z += ((z - at.z) / d) * pace;
            step(at, 640, 360);
            if (stats.late > was0 + where.length) where.push([Math.round(at.x), Math.round(at.z)]);
            most = Math.max(most, stats.painted + stats.stood - was);
          }
        return { late: where, most, made: stats.painted - first };
      });
      ok(r.made > 100, `only ${r.made} pieces were made`);
      eq(r.late, [], 'pieces that were not ready in time');
      eq(r.most, 1, 'the most work done in one picture');
    }),
  ),
  'its graphics memory stays the same however far the party goes': source(() =>
    withPage(PHONE, async page => {
      await opened(page);
      // To every place in the land, there and back: what has been seen once must cost nothing more.
      const tour = () =>
        page.evaluate(async () => {
          const { landRest } = await import('/js/biglandway.js');
          for (const s of R.map.land.sites) {
            R.units.forEach((u, i) => Object.assign(u, { x: s.x + i * 20, y: s.y + 60 }));
            landRest(R);
            D3.look = null;
            d3Draw();
          }
          const { geometries, textures } = T3.ren.info.memory;
          return { geometries, textures, calls: T3.ren.info.render.calls };
        });
      await tour();
      const was = await tour(),
        now = await tour();
      for (const k of ['geometries', 'textures'])
        ok(now[k] - was[k] <= 1, `${k}: ${was[k]}, then ${now[k]}`);
      // Closed, all that was the land's own is given back.
      const left = await page.evaluate(() => {
        raidFinish(false, true);
        document.querySelector('#rdone').click();
        return { d3: !!D3, geometries: T3.ren.info.memory.geometries };
      });
      ok(!left.d3 && left.geometries < now.geometries, JSON.stringify([left, now]));
    }),
  ),
};
