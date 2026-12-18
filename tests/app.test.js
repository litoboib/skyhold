// The installable app (dist/app, made by npm run build): it has what a phone needs to install
// it, and once opened it plays with no connection. The single file plays straight from disk.
const { execFileSync, spawn } = require('child_process'),
  path = require('path');
const { getBrowser, newGame, ok, eq, ROOT, started } = require('./lib');

module.exports = {
  'the app installs and opens offline': async () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    const port = 8700 + Math.floor(Math.random() * 200),
      server = spawn('node', [path.join(ROOT, 'scripts/serve.js')], {
        env: { ...process.env, PORT: String(port) },
        stdio: 'ignore',
      });
    const ctx = await (await getBrowser()).newContext({ viewport: { width: 400, height: 820 } });
    try {
      const page = await ctx.newPage(),
        url = `http://localhost:${port}/dist/app/`;
      for (let i = 0; i < 40; i++) {
        try {
          await page.goto(url);
          break;
        } catch (e) {
          await page.waitForTimeout(100);
        }
      }
      const man = await page.evaluate(async () => {
        const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
        return [m.name, m.display, m.icons.map(i => i.sizes)];
      });
      eq(man, ['Skyhold', 'standalone', ['192x192', '512x512']], 'manifest');
      // Wait until the offline helper is installed and looks after the page.
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await ctx.setOffline(true);
      await page.reload();
      await started(page);
      ok(await page.locator('#lobby').isVisible(), 'the game opens offline');
      ok(await page.evaluate(() => typeof S === 'object' && !!S), 'the game runs offline');
    } finally {
      await ctx.close();
      server.kill();
    }
  }, // The single file opens straight from disk (no server), plays, and keeps its save.
  'the single file plays from disk and keeps its save': async () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    const ctx = await (await getBrowser()).newContext({ viewport: { width: 400, height: 820 } });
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
      await page.reload();
      await started(page);
      eq(await page.evaluate(() => S.champs.length), n, 'champions after a reload');
      eq(errors, [], 'page errors');
    } finally {
      await ctx.close();
    }
  },
};
