// The developer panel (js/dev.js): it works when asked for from source, and the built game
// never has it, so players cannot use it to undo a loss.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, ok, eq, ROOT } = require('./lib');

const asked = () => localStorage.setItem('skyhold-dev', '1');

module.exports = {
  'the developer panel works when asked for, and only then': async () => {
    if (process.env.TEST_DIST) return; // the built game has none (next case)
    await withPage(async page => {
      await newGame(page);
      ok(!(await page.$('#devp')), 'no panel unless asked for');
    });
    await withPage({ init: asked }, async page => {
      await newGame(page);
      await page.click('#devp [data-dv="open"]');
      const had = await page.evaluate(() => [S.res.wood, S.manaCrystals || 0]);
      await page.click('#devp [data-dv="Resources +500"]');
      eq(
        await page.evaluate(() => [S.res.wood, S.manaCrystals]),
        [had[0] + 500, had[1] + 10000],
        'resources',
      );
      const n = await page.evaluate(() => allC().length);
      await page.click('#devp [data-dv="Summon a champion"]');
      eq(await page.evaluate(() => allC().length), n + 1, 'a summon');
    });
  },
  // Checked on the built game (npm run test:dist builds it first).
  'the built game has no developer panel and no trial land': async () => {
    if (!process.env.TEST_DIST) return;
    const html = fs.readFileSync(path.join(ROOT, 'dist/skyhold.html'), 'utf8');
    for (const s of ['skyhold-dev', 'Resources +500', 'devp', 'land=big', 'The Broken Keep'])
      ok(!html.includes(s), `the built file contains "${s}"`);
    await withPage({ init: asked }, async page => {
      await newGame(page);
      ok(!(await page.$('#devp')), 'no panel in the built game');
    });
  },
};
