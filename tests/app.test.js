// The installable app (dist/app, made by npm run build): it has what a phone needs to install
// it, and once opened it plays with no connection. The single file plays straight from disk.
const { execFileSync } = require('child_process'),
  path = require('path');
const { newContext, newGame, ok, eq, ROOT, started } = require('./lib');

module.exports = {
  'the app installs and opens offline': async () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    const server = require('../scripts/serve.js')(0, true);
    const ctx = await newContext({ viewport: { width: 400, height: 820 } });
    try {
      const page = await ctx.newPage(),
        url = `http://localhost:${server.address().port}/dist/app/`;
      // Seed a cache for a neighbor and another for an older build in this scope.
      await page.goto(url + 'manifest.webmanifest');
      const prefix = 'skyhold:' + encodeURIComponent(url) + ':';
      await page.evaluate(async prefix => {
        await caches.open('other-app');
        await caches.open('skyhold:another-scope:1');
        await caches.open(prefix + 'old');
      }, prefix);
      await page.goto(url);
      const man = await page.evaluate(async () => {
        const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
        return [m.name, m.display, m.icons.map(i => i.sizes)];
      });
      eq(man, ['Skyhold', 'standalone', ['192x192', '512x512']], 'manifest');
      // Wait until the offline helper is installed and looks after the page.
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const names = await page.evaluate(() => caches.keys());
      ok(
        names.includes('other-app') && names.includes('skyhold:another-scope:1'),
        'neighbor caches survive',
      );
      ok(!names.includes(prefix + 'old'), 'old build removed');
      const own = names.filter(n => n.startsWith(prefix));
      eq(own.length, 1, 'one current cache');
      const paths = await page.evaluate(
        async key => (await (await caches.open(key)).keys()).map(r => r.url),
        own[0],
      );
      eq(
        paths.filter(p => p === url || p === url + 'index.html'),
        [url + 'index.html'],
        'one offline game copy',
      );
      await page.evaluate(() => {
        S.res.wood = 71;
        save();
      });
      await ctx.setOffline(true);
      await page.reload();
      await started(page);
      ok(await page.locator('#lobby').isVisible(), 'the game opens offline');
      ok(await page.evaluate(() => typeof S === 'object' && !!S), 'the game runs offline');
      await page.goto(url + 'index.html?launch=offline');
      await started(page);
      eq(await page.evaluate(() => S.res.wood), 71, 'saved island opens offline');
    } finally {
      await ctx.close();
      server.close();
    }
  }, // The single file opens straight from disk (no server), plays, and keeps its save.
  'the single file plays from disk and keeps its save': async () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    const ctx = await newContext({ viewport: { width: 400, height: 820 } });
    try {
      const page = await ctx.newPage(),
        errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('file://' + path.join(ROOT, 'dist/skyhold.html'));
      await started(page);
      await newGame(page, 2);
      const n = await page.evaluate(() => {
        save();
        return S.champs.length;
      });
      await page.waitForTimeout(500);
      // From disk, Chromium itself opens about one reload in ten with an empty storage, and has it
      // all back at the next one (a page of two lines with no game in it does the same; pages from
      // a server never do). Such a reload says nothing about the game: go again. A save the game
      // did not keep is missing every time.
      await page.addInitScript(() => (window.hadSave = localStorage.getItem('skyhold') !== null));
      for (let go = 0; go < 5; go++) {
        await page.reload();
        await started(page);
        if (await page.evaluate(() => window.hadSave)) break;
      }
      eq(await page.evaluate(() => S.champs.length), n, 'champions after a reload');
      eq(errors, [], 'page errors');
    } finally {
      await ctx.close();
    }
  },
};
