// The installable app (dist/app, made by npm run build): it has what a phone needs to install
// it, and once opened it plays with no connection. The single file plays straight from disk.
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const { newContext, newGame, ok, eq, ROOT, started, reloadWith } = require('./lib');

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
  },
  'the installed app really gets the newest version, on a weak signal too': async () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    const server = require('../scripts/serve.js')(0, true);
    // The website, with a newer page once `answers` is set: so many answers, then only silence.
    const [usual] = /** @type {any[]} */ (server.listeners('request')),
      page2 = fs
        .readFileSync(path.join(ROOT, 'dist/app/index.html'), 'utf8')
        .replace(/commit:(["'`])\w+\1/g, 'commit:"0000000"')
        .replace('<body', '<body data-newest="1"');
    let answers = -1;
    server.removeAllListeners('request');
    server.on('request', (q, a) => {
      if (answers < 0 || !/\/dist\/app\/(index\.html)?(\?|$)/.test(q.url || '')) return usual(q, a);
      if (answers-- > 0) a.writeHead(200, { 'Content-Type': 'text/html' }).end(page2);
      answers = Math.max(answers, 0);
    });
    const ctx = await newContext({ viewport: { width: 844, height: 390 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`http://localhost:${server.address().port}/dist/app/`);
      await started(page);
      await page.evaluate(() => navigator.serviceWorker.ready);
      const raw = await page.evaluate(() => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.v += 1;
        return JSON.stringify(s) + ' ';
      });
      await reloadWith(page, raw);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      const newest = () => page.evaluate(() => document.body.dataset.newest || '');
      await page.click('#newest');
      await page.waitForFunction(() =>
        /newest version the website has/.test(byId('lnote').textContent),
      );
      eq(await newest(), '', 'the website has nothing newer: it says so');
      // The website has a newer page, but falls silent before the game opens it.
      answers = 1;
      await page.click('#newest');
      await page.waitForFunction(() => document.body?.dataset.newest === '1', null, {
        timeout: 30000,
      });
      await started(page);
      eq(await page.evaluate(() => localStorage.getItem('skyhold')), raw, 'byte for byte');
      await ctx.setOffline(true);
      await page.click('#newest');
      await page.waitForFunction(() => /No connection/.test(byId('lnote').textContent));
    } finally {
      await ctx.close();
      server.closeAllConnections();
      server.close();
    }
  },
  'an update shows the next time the app opens, and one that breaks off does not stop it':
    async () => {
      execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
      const server = require('../scripts/serve.js')(0, true);
      // The website as GitHub Pages serves it: the browser may keep every file for 10 minutes.
      // `version` is the one it has now; `cut` breaks the page off partway.
      const [usual] = /** @type {any[]} */ (server.listeners('request')),
        built = f => fs.readFileSync(path.join(ROOT, 'dist/app', f), 'utf8'),
        html = built('index.html'),
        helper = built('sw.js');
      let version = 1,
        cut = false;
      server.removeAllListeners('request');
      server.on('request', (q, a) => {
        const file = /\/dist\/app\/(index\.html|sw\.js)?(\?|$)/.exec(q.url || '');
        if (!file) return usual(q, a);
        const js = file[1] === 'sw.js',
          body = js
            ? helper.replace(/VERSION = '/, `VERSION = '${version}-`)
            : html.replace('<body', `<body data-version="${version}"`);
        a.writeHead(200, {
          'Content-Type': js ? 'text/javascript' : 'text/html; charset=utf-8',
          'Content-Length': Buffer.byteLength(body),
          'Cache-Control': 'max-age=600',
        });
        if (js || !cut) return a.end(body);
        a.write(body.slice(0, 300000), () => setTimeout(() => q.socket.destroy(), 100));
      });
      const ctx = await newContext({ viewport: { width: 844, height: 390 } });
      // Opens the app as a tap on its icon does, and gives the version that plays.
      const opens = async () => {
        const page = await ctx.newPage();
        await page.goto(`http://localhost:${server.address().port}/dist/app/`, {
          waitUntil: 'commit',
        });
        await started(page);
        await page.evaluate(() => navigator.serviceWorker.ready);
        const plays = await page.evaluate(() => document.body.dataset.version);
        await page.close();
        return plays;
      };
      try {
        eq([await opens(), await opens()], ['1', '1'], 'installed');
        version = 2;
        eq(await opens(), '2', 'the update, minutes after the last time it was opened');
        version = 3;
        cut = true;
        ok(
          ['1', '2'].includes((await opens()) || ''),
          'the update breaks off: the kept copy opens',
        );
        cut = false;
        eq(await opens(), '3', 'the connection is back');
      } finally {
        await ctx.close();
        server.closeAllConnections();
        server.close();
      }
    },
  'an open app offers the new version on the start screen, never in a battle or on a trip':
    async () => {
      execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
      const server = require('../scripts/serve.js')(0, true);
      const [usual] = /** @type {any[]} */ (server.listeners('request')),
        built = f => fs.readFileSync(path.join(ROOT, 'dist/app', f), 'utf8'),
        html = built('index.html'),
        helper = built('sw.js'),
        commit = /** @type {RegExpExecArray} */ (/commit:"([0-9a-f]+)"/.exec(html))[1];
      // The website's page and helper, each as the version it has now.
      let page = 1,
        sw = 1;
      server.removeAllListeners('request');
      server.on('request', (q, a) => {
        const file = /\/dist\/app\/(index\.html|sw\.js)?(\?|$)/.exec(q.url || '');
        if (!file) return usual(q, a);
        const js = file[1] === 'sw.js',
          body = js
            ? helper.replace(/VERSION = '/, `VERSION = '${sw}-`)
            : html.replaceAll(commit, 'build-' + page);
        a.writeHead(200, { 'Content-Type': js ? 'text/javascript' : 'text/html; charset=utf-8' });
        a.end(body);
      });
      const ctx = await newContext({ viewport: { width: 640, height: 360 }, hasTouch: true });
      try {
        const app = await ctx.newPage(),
          button = app.locator('#update'),
          // The player comes back to the app, a while after it last looked.
          back = () =>
            app.evaluate(() => {
              const now = performance.now.bind(performance);
              performance.now = () => now() + 12e4;
              document.dispatchEvent(new Event('visibilitychange'));
            }),
          looked = () => app.evaluate(() => updateLook(0));
        await app.goto(`http://localhost:${server.address().port}/dist/app/`);
        await started(app);
        await app.waitForFunction(() => !!navigator.serviceWorker.controller);
        await newGame(app, 2);
        await app.evaluate(() => {
          UI.view = 'lobby';
          draw();
        });
        await looked();
        ok(await button.isHidden(), 'nothing newer: no message');
        page = sw = 2;
        await back();
        await button.waitFor();
        const apart = await app.evaluate(() => {
          const box = q => document.querySelector(q).getBoundingClientRect(),
            u = box('#update');
          return ['#town', '#lset', '.lnav', '#lsay', '#lres'].filter(q => {
            const b = box(q);
            return u.left < b.right && b.left < u.right && u.top < b.bottom && b.top < u.bottom;
          });
        });
        eq(apart, [], 'the message lies over nothing');
        ok((await button.innerText()).includes('New version ready'), 'it says so');
        const hid = await app.evaluate(() => {
          const shown = () => (draw(), !document.getElementById('update').hidden),
            out = [shown()];
          UI.busy = true;
          out.push(shown());
          UI.busy = false;
          out.push(shown());
          return out;
        });
        eq(hid, [true, false, true], 'not in a battle');
        await app.evaluate(() => {
          S.res.wood = 73;
        });
        await Promise.all([app.waitForNavigation(), button.tap()]);
        await started(app);
        eq(
          await app.evaluate(() => [BUILD.commit, S.res.wood]),
          ['build-2', 73],
          'the new version plays, and the town was saved',
        );
        await looked();
        ok(await button.isHidden(), 'the newest plays: no message');
        // A release half out: the website gives the new page, and still the old helper.
        page = 3;
        await app.reload();
        await started(app);
        await looked();
        ok(await button.isHidden(), 'this page is the newer one: no message');
        // One more while the app is open, and this time a party sets out.
        page = sw = 4;
        await back();
        await button.waitFor();
        if (process.env.UPDATE_SHOT) await app.screenshot({ path: process.env.UPDATE_SHOT });
        await app.evaluate(() => {
          UI.view = 'game';
          SET.town = 'map';
          act('openwild');
        });
        await app.click('[data-act="mist"]');
        const out = await app.evaluate(() => {
          tripLeave();
          UI.view = 'lobby';
          draw();
          return [!!trip(), document.getElementById('lobby').hidden];
        });
        eq(out, [true, false], 'the party is out, the start screen shows');
        ok(await button.isHidden(), 'not on a trip');
      } finally {
        await ctx.close();
        server.closeAllConnections();
        server.close();
      }
    },
  'the single file says it cannot update itself when its town is from a newer version':
    async () => {
      execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
      const ctx = await newContext({ viewport: { width: 640, height: 360 } });
      try {
        const page = await ctx.newPage(),
          raw = '{"v":10000,"world":"different"}';
        await page.addInitScript(r => localStorage.setItem('skyhold', r), raw);
        await page.goto('file://' + path.join(ROOT, 'dist/skyhold.html'));
        await started(page);
        ok(
          /this file cannot update itself/.test((await page.textContent('#lnote')) || ''),
          'words',
        );
        ok(!(await page.isVisible('#newest')) && !(await page.isVisible('#town')), 'no button');
        eq(await page.evaluate(() => localStorage.getItem('skyhold')), raw, 'left alone');
      } finally {
        await ctx.close();
      }
    },
  // The single file opens straight from disk (no server), plays, and keeps its save.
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
