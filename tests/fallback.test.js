// When 3D cannot work, the game must fall back to 2D instead of showing a black or blue screen.
const { withPage, newGame, wait3d, ok, eq } = require('./lib');

const toTown = async page => {
  await newGame(page);
  await page.evaluate(() => {
    SET.town = 'walk';
    save();
    draw();
  });
};

module.exports = {
  'a lost 3D context drops to 2D': () =>
    withPage({ allowErrors: true }, async page => {
      await toTown(page);
      await wait3d(page);
      await page.evaluate(() =>
        T3.ren.getContext().getExtension('WEBGL_lose_context').loseContext(),
      );
      // The browser says so a moment later.
      await page.waitForFunction(() => t3Broken, null, { timeout: 10000 }).catch(() => {});
      eq(
        await page.evaluate(() => [t3Broken, !!document.getElementById('t3c')]),
        [true, false],
        'fell back',
      );
    }),
  'WebGL that draws nothing is never used': () =>
    withPage(
      {
        allowErrors: true,
        init: () => {
          const o = WebGL2RenderingContext.prototype.readPixels;
          WebGL2RenderingContext.prototype.readPixels = function (...a) {
            o.apply(this, a);
            if (a[6]) a[6].fill(0);
          };
        },
      },
      async page => {
        await toTown(page);
        await page.waitForFunction(() => t3Broken, null, { timeout: 10000 }).catch(() => {});
        eq(
          await page.evaluate(() => [!!T3, t3Broken, !!document.getElementById('t3c')]),
          [false, true, false],
          'never used 3D',
        );
        ok(
          await page.evaluate(() => !!document.querySelector('#island .sbmap [data-sel="lodge"]')),
          'no town map',
        );
      },
    ),
  'a blank 3D picture drops to 2D': () =>
    withPage({ allowErrors: true }, async page => {
      await toTown(page);
      await wait3d(page);
      await page.evaluate(() => {
        T3.ok = false;
        T3.vf = 0;
        T3.ren.render = function () {
          this.clear();
        };
      });
      // One blank look is not enough (a slow device can still be loading its pictures)... Both are
      // read in the same frame: the last look comes seconds after the first, and a busy machine
      // may take longer than that to answer a second question.
      const first = await page.waitForFunction(
        () => (t3Broken || T3.blank >= 1) && { gaveUp: t3Broken },
      );
      eq(await first.jsonValue(), { gaveUp: false }, 'gave up on the first blank look');
      // ...but a picture that stays blank turns 3D off.
      await page.waitForFunction(() => t3Broken, null, { timeout: 30000 });
    }),
  'a hidden town view does not stop the town or switch off 3D': () =>
    // The "all blue screen": a view with no size made the 2D draw throw and stopped the loop.
    withPage(async page => {
      await toTown(page);
      await wait3d(page);
      await page.evaluate(() => (document.getElementById('townwalk').style.display = 'none'));
      await page.waitForTimeout(800);
      await page.evaluate(() => (document.getElementById('townwalk').style.display = ''));
      // The view looks at its picture again once it is back (every T3_BLANK.gap ms): wait for
      // that look, which either finds the town drawn or switches 3D off.
      await page
        .waitForFunction(() => t3Broken || (T3 && T3.ok), null, { timeout: 15000 })
        .catch(() => {});
      const r = await page.evaluate(() => [t3Broken, T3.ok, !!TW.raf]);
      eq(r, [false, true, true], '3D still on and the town loop alive');
      await page.reload();
      // (The lobby gets 3D ready again by itself, for a player with a town.)
      await page
        .waitForFunction(() => t3Broken || (T3 && T3.ready), null, { timeout: 30000 })
        .catch(() => {});
      eq(await page.evaluate(() => [t3Broken, !!T3?.ready]), [false, true], 'reload kept 3D on');
    }),
};
