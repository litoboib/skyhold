// The developer panel (js/dev.js): it works when asked for from source, and the built game
// never has it, so players cannot use it to undo a loss.
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const { withPage, newGame, shows, ok, eq, ROOT } = require('./lib');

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
  // The owner's trial of the big land is a build of its own (npm run build:bigland).
  'the trial file opens in the big land, and a saved town beside it is never touched': async () => {
    if (!process.env.TEST_DIST) return;
    const own = fs.mkdtempSync(path.join(ROOT, 'dist/try-'));
    try {
      execFileSync('node', ['scripts/build.js'], {
        cwd: ROOT,
        env: { ...process.env, BIGLAND: '1', SKYHOLD_DIST: path.relative(ROOT, own) },
      });
      eq(fs.readdirSync(own), ['skyhold-bigland.html'], 'what that build makes');
      const html = fs.readFileSync(path.join(own, 'skyhold-bigland.html'), 'utf8');
      ok(!/localStorage|indexedDB/.test(html), 'nothing in it reaches a store');
      await withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page);
        await page.evaluate(() => save());
        const was = await page.evaluate(() => localStorage.getItem('skyhold'));
        await page.route('**/*', r => r.fulfill({ contentType: 'text/html', body: html }));
        // (the town saves itself once more as its page closes)
        await page.goto(page.url());
        const kept = await page.evaluate(() => localStorage.getItem('skyhold'));
        eq(JSON.parse(kept).champs, JSON.parse(was).champs, 'the saved town');
        await shows(page, () => R && R.map.land && D3 && D3.land, 'the land');
        eq(await page.evaluate(() => (save(), R.units.length)), 3, 'the party');
        const now = await page.evaluate(() => localStorage.getItem('skyhold'));
        ok(now === kept, 'the saved town after the trial saved');
      });
    } finally {
      fs.rmSync(own, { recursive: true, force: true });
    }
  },
};
