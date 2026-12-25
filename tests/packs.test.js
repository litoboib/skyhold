// Models kept as files of their own (scripts/packs.mjs, js/packs.js): the game run from source
// and the installable app download them; the single file plays without them. The model here is
// tests/fixtures/packs/test-rig.glb (Quaternius' imp, CC0, shrunk by node scripts/packs.mjs
// --one).
const { execFile } = require('child_process'),
  { promisify } = require('util'),
  path = require('path');
const { newContext, withPage, newGame, wait3d, started, ok, eq, ROOT } = require('./lib');

const town = async page => {
  await newGame(page);
  await page.evaluate(() => {
    SET.town = 'walk';
    draw();
  });
  await wait3d(page);
};

module.exports = {
  'a model kept as its own file loads into the 3D view; a missing one changes nothing': () =>
    withPage(
      {
        // Before the game starts: two separate models, one of which does not exist.
        init: () => {
          window.SKYHOLD_PACKS = {
            'test-rig': '/tests/fixtures/packs/test-rig.glb',
            gone: '/tests/fixtures/packs/not-there.glb',
          };
        },
        // The browser reports the missing file; nothing else may go wrong (checked below).
        allowErrors: true,
      },
      async page => {
        await town(page);
        const r = await page.evaluate(() => ({
          rig: !!(T3.rigs && T3.rigs['test-rig'] && T3.rigs['test-rig'].scene),
          gone: !!(T3.rigs && T3.rigs.gone),
          ready: T3.ready,
        }));
        ok(r.rig, 'the model arrived and was set up');
        eq([r.gone, r.ready], [false, true], 'the missing model was skipped, the town still drew');
        eq(
          page.errors.filter(e => !/404/.test(e)),
          [],
          'no errors but the missing file',
        );
      },
    ),
  'mages share the battle mage models, each keeping the one their name picks': () =>
    withPage(
      {
        // (The names are dealt by the dice: about once in 500 games all of them pick one model.)
        seed: 'mages',
        init: () => {
          window.SKYHOLD_PACKS = {
            battlemage: '/assets/packs/battlemage.glb',
            'battlemage-petite': '/assets/packs/battlemage-petite.glb',
          };
        },
      },
      async page => {
        await newGame(page, 10);
        await page.evaluate(() => t3Ensure());
        await page.waitForFunction(
          () => T3 && T3.rigs && T3.rigs.battlemage && T3.rigs['battlemage-petite'],
        );
        const r = await page.evaluate(() => {
          const ms = allC().map(c => ({ ...c, role: 'damage', cls: 'Mage', look: undefined }));
          return {
            all: ms.every(c => /^battlemage/.test(t3CustomOf(c) || '')),
            kinds: new Set(ms.map(c => t3CustomOf(c))).size,
            listed: Object.values(MODELS).every(l => l.every(k => PACKS[k])),
          };
        });
        eq(
          r,
          { all: true, kinds: 2, listed: true },
          'every mage has a battle mage model, both used',
        );
        // A summoned mage keeps their model in the save, even when the list grows.
        const kept = await page.evaluate(() => {
          const c = { name: 'Lirel', role: 'damage', cls: 'Mage', star: 1, tier: 1, lv: 1 };
          addCls(c);
          const first = c.model;
          MODELS.Mage.push('another-mage');
          addCls(c);
          MODELS.Mage.pop();
          return [!!first, c.model === first, t3CustomOf(c) === first];
        });
        eq(kept, [true, true, true], 'the model is kept with the champion');
      },
    ),
  'the app keeps its models for offline play, and the single file plays without them': async () => {
    // A build of its own (dist-test/), with the test model as its only separate model. (Not
    // execFileSync: until the build was done that would hold up every other case running now, and
    // the server they load the game from.)
    await promisify(execFile)('node', [path.join(ROOT, 'scripts/build.js')], {
      env: { ...process.env, SKYHOLD_DIST: 'dist-test', SKYHOLD_PACKS: 'tests/fixtures/packs' },
    });
    const server = require('../scripts/serve.js')(0, true);
    const ctx = await newContext({ viewport: { width: 400, height: 820 } });
    try {
      const page = await ctx.newPage(),
        url = `http://localhost:${server.address().port}/dist-test/app/`,
        store = 'skyhold-packs:' + encodeURIComponent(url);
      // A model an older version listed, which this one does not.
      await page.goto(url + 'manifest.webmanifest');
      await page.evaluate(async store => {
        const c = await caches.open(store);
        await c.put(new URL('packs/old.0000.glb', location.href).href, new Response('old'));
      }, store);
      await page.goto(url);
      await page.evaluate(() => navigator.serviceWorker.ready);
      // A game still open when the helper updates itself keeps its models (the website no longer
      // has them); they go the next time the app opens.
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const older = () => page.evaluate(async () => (await fetch('packs/old.0000.glb')).text());
      eq(await older(), 'old', 'the open game keeps its models');
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const kept = await page.evaluate(
        async store => (await (await caches.open(store)).keys()).map(r => r.url.split('/').pop()),
        store,
      );
      eq(kept.length, 1, 'one model kept: ' + kept.join(', '));
      ok(/^test-rig\.[0-9a-f]{8}\.glb$/.test(kept[0]), 'the current model, by fingerprint');
      // Offline, the model still loads.
      await ctx.setOffline(true);
      await page.reload();
      await started(page);
      await town(page);
      ok(await page.evaluate(() => !!(T3.rigs && T3.rigs['test-rig'])), 'the model loads offline');
      await ctx.setOffline(false);
      // The single file lists no separate models.
      await page.goto(`http://localhost:${server.address().port}/dist-test/skyhold.html`);
      await started(page);
      eq(await page.evaluate(() => packUrls()), {}, 'the single file has no separate models');
    } finally {
      await ctx.close();
      server.close();
    }
  },
};
