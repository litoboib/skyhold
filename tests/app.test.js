// The installable app (dist/app, made by npm run build): it has what a phone needs to install
// it, and once opened it plays with no connection. The single file plays straight from disk.
const fs = require('fs'),
  path = require('path');
const {
  newContext,
  newGame,
  ok,
  eq,
  ROOT,
  started,
  shows,
  reloadWith,
  buildOnce,
} = require('./lib');

// The app's website as GitHub Pages serves it: the browser may keep every file for 10 minutes.
// `version` is the one it has now (each is a build of its own), and `cut` breaks the page off
// partway.
function website() {
  buildOnce();
  const server = require('../scripts/serve.js')(0, true),
    [usual] = /** @type {any[]} */ (server.listeners('request')),
    built = f => fs.readFileSync(path.join(ROOT, 'dist/app', f), 'utf8'),
    html = built('index.html'),
    helper = built('sw.js'),
    artName = /art\.\w+\.js/.exec(html)?.[0] || '',
    site = {
      version: 1,
      cut: false,
      down: false, // nothing can be had
      age: 'max-age=600', // how long the browser may keep the art
      art: true, // the newest version's 3D art can be had (a file of its own, new with each version)
      url: `http://localhost:${/** @type {any} */ (server.address()).port}/dist/app/`,
      close() {
        server.closeAllConnections();
        server.close();
      },
    };
  server.removeAllListeners('request');
  server.on('request', (q, a) => {
    if (site.down) return q.socket.destroy();
    const file = /\/dist\/app\/(index\.html|sw\.js)?(\?|$)/.exec(q.url || ''),
      art = /art\.v(\d+)\.js$/.exec(q.url || '');
    if (art) {
      if (+art[1] === site.version && !site.art) return q.socket.destroy();
      a.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': site.age });
      return a.end(built(artName));
    }
    if (!file) return usual(q, a);
    const js = file[1] === 'sw.js',
      body = js
        ? helper
            .replace(/VERSION = '/, `VERSION = '${site.version}-`)
            .replace(artName, `art.v${site.version}.js`)
        : html
            .replace(artName, `art.v${site.version}.js`)
            .replace('<body', `<body data-version="${site.version}"`)
            .replace(/commit:(["'`])\w*\1/g, `commit:"cafe00${site.version}"`);
    a.writeHead(200, {
      'Content-Type': js ? 'text/javascript' : 'text/html; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'max-age=600',
    });
    if (js || !site.cut) return a.end(body);
    a.write(body.slice(0, 300000), () => setTimeout(() => q.socket.destroy(), 100));
  });
  return site;
}
// Which of them plays on the page.
const version = page => page.evaluate(() => document.body.dataset.version || '');

module.exports = {
  'the app installs and opens offline': async () => {
    buildOnce();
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
      const art = await page.evaluate(async () => {
        await artIn();
        return [Object.keys(A3D.kit).length > 0, t3Want()];
      });
      eq(art, [true, true], 'the 3D art, a file of its own, is there offline too');
    } finally {
      await ctx.close();
      server.close();
    }
  },
  'the installed app really gets the newest version, on a weak signal too': async () => {
    buildOnce();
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
      await page.waitForFunction(() => document.body?.dataset.newest === '1');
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
      const site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      // Opens the app as a tap on its icon does, and gives the version that plays.
      const opens = async () => {
        const page = await ctx.newPage();
        await page.goto(site.url, { waitUntil: 'commit' });
        await started(page);
        await page.evaluate(() => navigator.serviceWorker.ready);
        const plays = await version(page);
        await page.close();
        return plays;
      };
      try {
        eq([await opens(), await opens()], ['1', '1'], 'installed');
        site.version = 2;
        eq(await opens(), '2', 'the update, minutes after the last time it was opened');
        site.version = 3;
        site.cut = true;
        ok(['1', '2'].includes(await opens()), 'the update breaks off: the kept copy opens');
        site.cut = false;
        eq(await opens(), '3', 'the connection is back');
        // (once the helper has all of version 3, and nothing else)
        const idle = await ctx.newPage();
        await idle.goto(site.url + 'manifest.webmanifest');
        await idle.evaluate(async () => {
          await (await navigator.serviceWorker.getRegistration())?.update();
          for (;;) {
            const own = (await caches.keys()).filter(k => k.startsWith('skyhold:'));
            if (own.length === 1 && /:3-\w+$/.test(own[0])) return;
            await new Promise(ok => setTimeout(ok, 50));
          }
        });
        site.version = 4;
        site.art = false;
        eq(await opens(), '3', 'its page comes but not its 3D art: the kept copy opens');
        site.art = true;
        eq(await opens(), '4', 'all of it can be had');
      } finally {
        await ctx.close();
        site.close();
      }
    },
  'a game left open offers a newer version once the phone has it, and restarts only when asked':
    async () => {
      const site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      try {
        const page = await ctx.newPage(),
          // The helper's word that it has a version whole, and the game's time to look into it.
          told = async () => {
            await page.waitForFunction(() => window.told);
            await page.waitForTimeout(500);
          };
        await page.addInitScript(() =>
          navigator.serviceWorker?.addEventListener('message', () => (window.told = true)),
        );
        await page.goto(site.url);
        await started(page);
        await told();
        ok(!(await page.isVisible('#lnew')), 'just installed: nothing newer');
        await page.evaluate(() => {
          S.res.wood = 71;
          save();
        });
        // The player goes to another app and comes back.
        site.version = 2;
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await page.waitForSelector('#lnew', { state: 'visible' });
        eq(await version(page), '1', 'the game goes on as it was');
        // No connection any more: the new version is on the phone already.
        await ctx.setOffline(true);
        await page.click('#lnew');
        await page.waitForFunction(() => document.body?.dataset.version === '2');
        await started(page);
        eq(await page.evaluate(() => S.res.wood), 71, 'the same town');
        ok(!(await page.isVisible('#lnew')), 'nothing newer now');
        await ctx.setOffline(false);
        // Opened afresh, the app is the newest at once; its helper catches up after it.
        site.version = 3;
        await page.goto('about:blank');
        await page.goto(site.url);
        await started(page);
        await told();
        eq(
          [await version(page), await page.isVisible('#lnew')],
          ['3', false],
          'the newest version is not offered to itself',
        );
      } finally {
        await ctx.close();
        site.close();
      }
    },
  'the single file says it cannot update itself when its town is from a newer version':
    async () => {
      buildOnce();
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
    buildOnce();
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
  '3D art that did not come on the start screen is asked for again as the town opens': async () => {
    const site = website(),
      ctx = await newContext({ viewport: { width: 844, height: 390 } });
    try {
      const page = await ctx.newPage();
      let failed = 0;
      page.on('requestfailed', q => (failed += Number(/art\.v1\.js/.test(q.url()))));
      site.art = false;
      await page.goto(site.url);
      await started(page);
      // Three tries, then it is given up.
      while (failed < 3) await page.waitForEvent('requestfailed', { timeout: 60000 });
      await page.evaluate(() => 0);
      site.art = true;
      await newGame(page, 0);
      await page.waitForFunction(() => (T3 && T3.ready) || t3Broken, null, { timeout: 60000 });
      eq(await page.evaluate(() => t3Why), '', 'the town in 3D');
    } finally {
      await ctx.close();
      site.close();
    }
  },
  'a crash in the installed app traces back to the source, by either address of its page':
    async () => {
      const { trace } = require('../scripts/trace.js'),
        site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      try {
        const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/skyhold.map.json'), 'utf8')),
          src = fs.readFileSync(path.join(ROOT, 'js/core.js'), 'utf8').split('\n'),
          // afford(null) fails on the line after the function's first.
          line = src.findIndex(l => l.startsWith('export const afford =')) + 2;
        ok(/Object\.keys\(c\)/.test(src[line - 1]), 'the line that fails: ' + src[line - 1]);
        let last = '';
        for (const at of ['', 'index.html', '?launch=home', 'index.html?launch=home']) {
          const page = await ctx.newPage();
          await page.goto(site.url + at);
          await started(page);
          await page.evaluate(() => void setTimeout(() => afford(null)));
          await page.waitForSelector('.crash');
          const report = trace(await page.inputValue('#crtxt'), map);
          ok(report.includes(`→ js/core.js:${line}:`) && / in afford/.test(report), at + report);
          last = report;
          await page.close();
        }
        // As Safari writes the same place.
        const at = /:(\d+:\d+)\)? → js\/core/.exec(last);
        ok(at, 'a place in the app');
        const safari = trace(`xY@https://a.example/skyhold/:${at[1]}`, map);
        ok(safari.includes(`→ js/core.js:${line}:`), safari);
      } finally {
        await ctx.close();
        site.close();
      }
    },
  "Emberlyn's portrait is a file of its own in the app, shown offline too, and in the page of the single file":
    async () => {
      const site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      try {
        const page = await ctx.newPage(),
          // How wide the portrait's own picture is where a champion's card shows it (0: not there).
          shown = () =>
            page.evaluate(async () => {
              const c = { ...LEG.emberlyn, legend: 'emberlyn', star: 5 },
                box = document.createElement('div');
              box.innerHTML = portrait(c);
              document.body.append(box);
              const img = /** @type {HTMLImageElement} */ (box.querySelector('img'));
              await img.decode().catch(() => {});
              const at = [img.naturalWidth, img.getAttribute('src')?.slice(0, 9)];
              box.remove();
              return at;
            });
        await page.goto(site.url);
        await started(page);
        eq(await shown(), [640, 'emberlyn.'], 'from the website');
        await page.evaluate(() => navigator.serviceWorker.ready);
        site.down = true;
        await page.reload();
        await started(page);
        eq(await shown(), [640, 'emberlyn.'], 'with no website');
        await page.goto('file://' + path.join(ROOT, 'dist/skyhold.html'));
        await started(page);
        eq(await shown(), [640, 'data:imag'], 'in the single file');
      } finally {
        await ctx.close();
        site.close();
      }
    },
  'offline with files lost from the phone the game still opens, and the next visit puts them back':
    async () => {
      const site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      site.age = 'no-store'; // (or the browser's own copy stands in for the lost one)
      try {
        const page = await ctx.newPage(),
          // Whether the phone keeps a file whose name starts so (or throws those out).
          kept = (start, lose = false) =>
            page.evaluate(async ([start, lose]) => {
              let n = 0;
              for (const k of await caches.keys())
                for (const r of await (await caches.open(k)).keys())
                  if (r.url.includes(start)) {
                    n++;
                    if (lose) await (await caches.open(k)).delete(r);
                  }
              return n;
            }, /** @type {[string, boolean]} */ ([start, lose]));
        await page.goto(site.url);
        await started(page);
        await newGame(page, 0);
        await page.evaluate(() => save());
        await page.evaluate(() => navigator.serviceWorker.ready);
        // (The website goes down, not the page alone: the helper asks it by itself. And the browser's
        // own copies are kept out of it.)
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
        for (const [lost, map] of /** @type {[string, boolean][]} */ ([
          ['/three.', true],
          ['/art.', true],
          ['/packs/', false],
          ['/emberlyn.', false],
        ])) {
          ok(await kept(lost), lost + ' is kept');
          await kept(lost, true);
          eq(await kept(lost), 0, lost + ' is lost');
          site.down = true;
          await page.reload();
          await started(page);
          ok(await page.isVisible('#lobby'), 'the start screen without ' + lost);
          await page.click('#town');
          // Without what draws it the town is its map; without its models it stands in grey.
          if (map) await page.waitForSelector('#island .sbmap');
          else await page.waitForFunction(() => SQ.open && SQ.scene && SQ.loaded >= SQ.loading);
          eq(await page.locator('.crash').count(), 0, 'no crash without ' + lost);
          site.down = false;
          await page.reload();
          await started(page);
          await page.click('#town');
          await page.waitForFunction(() => SQ.open && SQ.scene && SQ.loaded >= SQ.loading);
          ok(await kept(lost), lost + ' is kept again');
        }
      } finally {
        await ctx.close();
        site.close();
      }
    },
  '3D art that stalls on the way does not hold the town: its map shows, and 3D follows':
    async () => {
      const site = website(),
        ctx = await newContext({ viewport: { width: 844, height: 390 } });
      try {
        const page = await ctx.newPage();
        /** @type {() => void} */
        let go = () => {};
        const gate = new Promise(r => (go = () => r(null)));
        await page.route(/art\.v1\.js/, async r => {
          await gate;
          await r.continue();
        });
        // (The game asks for the art as soon as it is idle. On a slow machine that is before the page
        // has finished loading, and a file on its way holds a page's "load" back: so this waits for
        // the game, not for the page to say it is complete.)
        await page.goto(site.url, { waitUntil: 'domcontentloaded' });
        await shows(
          page,
          () => typeof S === 'object' && typeof ART_AGAIN === 'object',
          'the game started',
        );
        await page.evaluate(() => (ART_AGAIN.wait = 1500));
        await newGame(page, 0);
        await page.waitForSelector('#island .sbmap');
        eq(await page.evaluate(() => [t3Broken, t3Want()]), [false, false], 'only waiting');
        go();
        await page.evaluate(() => (ART_AGAIN.gap = 0));
        await page.waitForFunction(() => T3 && T3.ready && t3Want() && SQ.open);
        eq(await page.locator('.crash').count(), 0, 'the late file does no harm');
      } finally {
        await ctx.close();
        site.close();
      }
    },
  'three.js that did not come is asked for again before the game starts, and without it the game still opens':
    async () => {
      const site = website();
      try {
        for (const misses of [2, 3]) {
          const ctx = await newContext({ viewport: { width: 844, height: 390 } });
          try {
            const page = await ctx.newPage();
            let asked = 0;
            await page.route(/three\.\w+\.js/, r => (++asked <= misses ? r.abort() : r.continue()));
            await page.goto(site.url);
            await started(page);
            eq(asked, 3, 'times asked for');
            eq(await page.evaluate(() => !!window.THREE), misses < 3, 'three.js is here');
            await newGame(page, 0);
            if (misses < 3)
              await page.waitForFunction(() => (T3 && T3.ready) || t3Broken, null, {
                timeout: 60000,
              });
            else await page.waitForSelector('#island .sbmap');
          } finally {
            await ctx.close();
          }
        }
      } finally {
        site.close();
      }
    },
  '3D art a returning player could not get is asked for again, quietly': async () => {
    const site = website(),
      ctx = await newContext({ viewport: { width: 844, height: 390 } });
    try {
      const page = await ctx.newPage();
      let failed = 0;
      page.on('requestfailed', q => (failed += Number(/art\.v1\.js/.test(q.url()))));
      const misses = async n => {
        while (failed < n) await page.waitForEvent('requestfailed', { timeout: 60000 });
      };
      await page.goto(site.url);
      await started(page);
      await newGame(page, 0);
      await page.evaluate(() => save());
      // Back later with no signal for the art (nor a kept copy of it): three tries, given up.
      site.art = false;
      await page.evaluate(async () => {
        for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
        for (const k of await caches.keys()) await caches.delete(k);
      });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Network.clearBrowserCache');
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
      failed = 0;
      await page.reload();
      await started(page);
      await misses(3);
      // The town opens: it asks again, and shows its map when that fails too.
      await page.evaluate(() => {
        UI.view = 'game';
        UI.tab = 'town';
        draw();
      });
      await misses(6);
      await page.waitForSelector('#island .sbmap', { timeout: 60000 });
      eq(await page.evaluate(() => [t3Broken, t3Want()]), [false, false], 'only waiting');
      // No try in a battle, nor before its time.
      await page.evaluate(() => {
        UI.busy = true;
        ART_AGAIN.gap = 0;
        artAgain();
        UI.busy = false;
        ART_AGAIN.gap = 60000;
        artAgain();
      });
      // (A try that was asked for would have put its script on the page at once.)
      eq(await page.evaluate(() => document.querySelectorAll('script[src*="art.v"]').length), 0);
      eq(failed, 6, 'tries');
      // The signal is back, but a panel is open: the map stays until it is closed.
      site.art = true;
      await page.evaluate(() => {
        UI.msel = 'lodge';
        draw();
        ART_AGAIN.gap = 0;
      });
      await page.waitForFunction(() => T3.ready, null, { timeout: 60000 });
      eq(
        await page.evaluate(() => (artAgain(), !!document.querySelector('#island .sbmap'))),
        true,
        'the map stays under an open panel',
      );
      await page.evaluate(() => {
        UI.msel = null;
        draw();
      });
      await page.waitForFunction(() => t3Want() && !!document.querySelector('#townwalk #t3c'));
      eq(await page.evaluate(() => t3Why), '', 'the town in 3D');
    } finally {
      await ctx.close();
      site.close();
    }
  },
};
