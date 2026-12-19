// The mini-map in a battle: a small button opens the level's layout, showing only what the party
// has explored, and more of it as they go.
const { withPage, newGame, ok } = require('./lib');

module.exports = {
  'the mini-map shows only what the party has explored, and grows': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => startDungeon(1));
      await page.waitForFunction(() => window.R && R.fog && !byId('rmapb').hidden);
      ok(await page.isHidden('#rmini'), 'closed at the start');
      await page.click('#rmapb');
      ok(await page.isVisible('#rmini'), 'opens');
      const seen = () =>
        page.evaluate(() => {
          const all = R.fog.seen.length,
            s = R.fog.seen.reduce((a, v) => a + (v ? 1 : 0), 0);
          // The canvas has something drawn on it.
          const cv = byId('rmcv'),
            px = ctx2d(cv).getImageData(0, 0, cv.width, cv.height).data,
            drawn = px.some((v, i) => i % 4 === 3 && v > 0);
          return { s, all, drawn };
        });
      const a = await seen();
      ok(a.drawn, 'the map is drawn');
      ok(a.s > 0 && a.s < a.all / 2, `only the start is known (${a.s} of ${a.all})`);
      // The party reaches the far end of the goblin town: what they see there is added.
      await page.evaluate(() => {
        const k = R.map.camps[R.map.camps.length - 1];
        R.units.forEach(u => {
          u.x = k.x;
          u.y = k.y;
        });
      });
      await page.waitForFunction(n => R.fog.seen.reduce((a, v) => a + (v ? 1 : 0), 0) > n, a.s);
      const b = await seen();
      ok(b.s > a.s, `more is known after exploring (${a.s} → ${b.s})`);
      await page.click('#rmini');
      ok(await page.isHidden('#rmini'), 'a tap on the map closes it');
    }),
};
