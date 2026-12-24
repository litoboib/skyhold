// The looks being tried for the menus (js/looks.js, docs/proposals/MENU_LOOKS.md): worn only when
// the address asks, and never part of the built game.
const fs = require('fs'),
  path = require('path');
const { withPage, started, eq, ok, ROOT } = require('./lib');

const worn = page =>
  page.evaluate(() => [
    document.documentElement.dataset.look || '',
    document.querySelectorAll('link[href*="css/looks/"]').length,
  ]);

module.exports = {
  'the menus keep their look unless the address asks for another': () =>
    withPage(async page => {
      eq(await worn(page), ['', 0], 'as it is');
      for (const [asked, look] of [
        ['iron', 'iron'],
        ['leather', 'leather'],
        ['ember', 'ember'],
        ['../x', ''],
      ]) {
        const at = new URL(page.url());
        at.searchParams.set('look', asked);
        await page.goto(at.href);
        await started(page);
        // (The built game wears none, whatever the address says.)
        const want = process.env.TEST_DIST ? '' : look;
        eq(await worn(page), [want, want ? 2 : 0], `?look=${asked}`);
      }
    }),
  // Checked on the built game (npm run test:dist builds it first).
  'the built game has none of the looks': () => {
    if (!process.env.TEST_DIST) return;
    const html = fs.readFileSync(path.join(ROOT, 'dist/skyhold.html'), 'utf8');
    for (const s of ['data-look', 'css/looks', '--slab-ink', 'dataset.look'])
      ok(!html.includes(s), `the built file contains "${s}"`);
  },
};
