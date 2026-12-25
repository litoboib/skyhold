// The crash screen: an unexpected error shows a message with a report, not a frozen screen.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, started, frames, ok, eq, ROOT } = require('./lib');

module.exports = {
  'an unexpected error shows the crash screen with a report': () =>
    withPage({ allowErrors: true }, async page => {
      await newGame(page);
      ok(!(await page.locator('.crash').count()), 'no crash screen in a normal game');
      await page.evaluate(() =>
        setTimeout(() => {
          throw new Error('test explosion');
        }),
      );
      await page.waitForSelector('.crash');
      const report = await page.inputValue('#crtxt');
      ok(/test explosion/.test(report) && /Save version: \d+/.test(report), 'report: ' + report);
      // Which build crashed: 'dev' from source, the version and commit in the built file.
      const ver = process.env.TEST_DIST ? /Version: \d+\.\d+\.\d+ \(\w+, [\d-]+\)/ : /Version: dev/;
      ok(ver.test(report), 'version in the report: ' + report);
      // A second error adds to the report, without a second screen.
      await page.evaluate(() => {
        Promise.reject(new Error('second one'));
      });
      await page.waitForFunction(() => /explosion[^]*second one/.test(errLog()[0].text));
      ok((await page.locator('.crash').count()) === 1, 'one crash screen');
      await page.click('#crkeep');
      ok(!(await page.locator('.crash').count()), 'keep playing closes it');
    }),
  'crash reports stay on the device, to copy from Settings': () =>
    withPage({ allowErrors: true }, async page => {
      await page.evaluate(() => openSet(true));
      ok(await page.locator('#serr').isHidden(), 'no reports, nothing shown');
      ok(/^Version \S/.test(await page.locator('#sver').innerText()), 'version in Settings');
      await page.evaluate(() => openSet(false));
      // Seven crashes, each in a fresh start of the game: the last five are kept.
      for (let i = 1; i <= 7; i++) {
        await page.reload();
        await started(page);
        await page.evaluate(i => {
          setTimeout(() => {
            throw new Error('boom ' + i);
          });
        }, i);
        await page.waitForSelector('.crash');
      }
      await page.reload();
      await started(page);
      await page.evaluate(() => openSet(true));
      ok(await page.locator('#serr').isVisible(), 'reports shown in Settings');
      const r = await page.evaluate(() => [
        document.getElementById('serrn').textContent,
        errLog().map(x => x.text.match(/boom \d/)[0]),
      ]);
      eq(r, ['5', ['boom 3', 'boom 4', 'boom 5', 'boom 6', 'boom 7']], 'the last five kept');
      await page.click('#serrcopy');
      // (the browser copies in its own time)
      await page.waitForFunction(() => byId('serrcopy').textContent === 'Copied').catch(() => {});
      eq(await page.textContent('#serrcopy'), 'Copied', 'copied');
      await page.click('#serrclear');
      ok(await page.locator('#serr').isHidden(), 'cleared');
      eq(await page.evaluate(() => errLog().length), 0, 'none left');
    }),
  'a picture that fails to load is not a crash': () =>
    withPage({ allowErrors: true }, async page => {
      await page.evaluate(() =>
        new Promise(failed => {
          const i = new Image();
          i.onerror = failed;
          i.src = 'no-such-picture.png';
          document.body.appendChild(i);
        }).then(() => {}),
      );
      await frames(page, 3);
      ok(!(await page.locator('.crash').count()), 'no crash screen');
    }),
  // A crash in the built file points into one long file; npm run trace turns that back into
  // source files and lines. (From source, reports name the files already.)
  'a crash report from the built file traces back to the source': async () => {
    if (!process.env.TEST_DIST) return;
    const { trace } = require('../scripts/trace.js'),
      map = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/skyhold.map.json'), 'utf8'));
    await withPage(async page => {
      const stack = await page.evaluate(() => {
        try {
          afford(null);
        } catch (e) {
          return e.stack;
        }
      });
      ok(/skyhold\.html:\d+:\d+/.test(stack), 'the stack points into the built file: ' + stack);
      const out = trace(stack, map);
      ok(/→ js\/core\.js:\d+:\d+ in afford/.test(out), 'traced to core.js: ' + out);
    });
  },
};
