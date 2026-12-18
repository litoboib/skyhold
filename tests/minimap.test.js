// The mini-map in a battle: a small button opens the level's layout, showing only what the party
// has explored, and more of it as they go.
const { withPage, newGame, ok } = require('./lib');

module.exports = {
  'the mini-map shows only what the party has explored, and grows': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => startDungeon(3));
      await page.waitForFunction(() => window.R && R.fog && !byId('rmapb').hidden);
      ok(await page.isHidden('#rmini'), 'closed at the start');
      await page.click('#rmapb');
      ok(await page.isVisible('#rmini'), 'opens');
      const seen = () =>
        page.evaluate(() => {
          const g = R.map.grid,
            all = g.reduce((a, v) => a + v, 0),
            s = R.fog.seen.reduce((a, v, i) => a + (v && g[i] ? 1 : 0), 0);
          // The canvas has something drawn on it.
          const cv = byId('rmcv'),
            px = ctx2d(cv).getImageData(0, 0, cv.width, cv.height).data,
            drawn = px.some((v, i) => i % 4 === 3 && v > 0);
          return { s, all, drawn };
        });
      const a = await seen();
      ok(a.drawn, 'the map is drawn');
      ok(a.s > 0 && a.s < a.all / 2, `only the start is known (${a.s} of ${a.all})`);
      // The party reaches a room further in: what they see there is added.
      await page.evaluate(() => {
        const r = R.map.rooms[2];
        R.units.forEach(u => {
          u.x = r.x + r.w / 2;
          u.y = r.y + r.h / 2;
        });
      });
      await page.waitForFunction(
        n => R.fog.seen.reduce((a, v, i) => a + (v && R.map.grid[i] ? 1 : 0), 0) > n,
        a.s,
      );
      const b = await seen();
      ok(b.s > a.s, `more is known after exploring (${a.s} → ${b.s})`);
      await page.click('#rmini');
      ok(await page.isHidden('#rmini'), 'a tap on the map closes it');
    }),
};
