/* global lose */ // (a test puts it in the page)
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
  'a lost 3D context drops to 2D, and the 3D comes back with the graphics memory': () =>
    withPage({ allowErrors: true }, async page => {
      await toTown(page);
      await wait3d(page);
      const look = () =>
        page.evaluate(() => [t3Away, t3Broken, !!document.querySelector('#townwalk #t3c')]);
      await page.evaluate(() => {
        globalThis.lose = T3.ren.getContext().getExtension('WEBGL_lose_context');
        lose.loseContext();
      });
      // The browser says so a moment later.
      await page.waitForFunction(() => t3Away);
      eq(await look(), [true, false, false], 'the map stands in');
      await page.evaluate(() => lose.restoreContext());
      await page.waitForFunction(() => !t3Away && T3.ok);
      eq(await look(), [false, false, true], 'the streets in 3D again');
    }),
  'packed pictures whose bytes were let go come back byte for byte': () =>
    withPage(async page => {
      await toTown(page);
      await wait3d(page);
      const r = await page.evaluate(async () => {
        Object.assign(SQUEEZE, { why: '', soft: true });
        const tex = t3DrawnTex(96, 20, g => {
          for (let i = 0; i < 96; i++) {
            g.fillStyle = `hsl(${i * 7} 80% 50%)`;
            g.fillRect(i, 0, 1, 20);
          }
        });
        squeeze(tex, { once: true });
        if (!tex.isCompressedTexture) return 'not packed: ' + SQUEEZE.why;
        const all = () =>
            JSON.stringify(tex.mipmaps.map(l => [l.width, l.height, Array.from(l.data)])),
          was = all();
        tex.onUpdate(); // (as three.js says once it is sent)
        const gone = tex.mipmaps.length === 0;
        await refill();
        const same = all() === was;
        tex.onUpdate();
        await refill(); // (and a second time)
        return [gone, same, all() === was];
      });
      eq(r, [true, true, true], 'let go, back, and back again');
    }),
  'a trip into the Mist gets its 3D back, and one lost again and again stays flat': () =>
    withPage({ allowErrors: true }, async page => {
      await toTown(page);
      await wait3d(page);
      await page.evaluate(() => {
        S.res.food = 200;
        fight(1, true);
        globalThis.lose = T3.ren.getContext().getExtension('WEBGL_lose_context');
      });
      const there = () => page.evaluate(() => [!!R?.mist, !!document.querySelector('#raid #t3c')]);
      await page.waitForFunction(() => D3 && document.querySelector('#raid #t3c') && T3.ok);
      for (let i = 1; i < 5; i++) {
        await page.evaluate(() => lose.loseContext());
        await page.waitForFunction(() => t3Away && !document.querySelector('#raid #t3c'));
        await page.evaluate(() => lose.restoreContext());
        await page.waitForFunction(() => !t3Away && T3.ok);
        eq(await there(), [true, true], 'in 3D again, time ' + i);
      }
      await page.evaluate(() => lose.loseContext());
      await page.waitForFunction(() => t3Broken);
      eq(await there(), [true, false], 'the fifth time in ten minutes it stays flat');
    }),
  'graphics memory taken in the middle of drawing a shadow comes back to the screen': () =>
    withPage({ allowErrors: true }, async page => {
      await toTown(page);
      await wait3d(page);
      // Given back once, every shader is built anew: the first one a shadow needs loses it again.
      await page.evaluate(() => {
        const gl = T3.ren.getContext(),
          link = gl.linkProgram;
        globalThis.lose = gl.getExtension('WEBGL_lose_context');
        gl.linkProgram = function (p) {
          link.call(gl, p);
          if (!T3.ren.getRenderTarget()) return;
          gl.linkProgram = link;
          lose.loseContext();
          globalThis.midShadow = true;
        };
        lose.loseContext();
      });
      await page.waitForFunction(() => t3Away);
      await page.evaluate(() => lose.restoreContext());
      await page.waitForFunction(() => globalThis.midShadow && t3Away);
      ok(await page.evaluate(() => !!T3.ren.getRenderTarget()), 'it was stopped in a shadow');
      await page.evaluate(() => lose.restoreContext());
      await page.waitForFunction(() => !t3Away && (T3.ok || t3Broken));
      // What the next picture puts on the screen itself (T3.ok would be content with the shadow's).
      const colours = await page.evaluate(
        () =>
          new Promise(done => {
            const ren = T3.ren,
              render = ren.render;
            ren.render = (scene, cam) => {
              render.call(ren, scene, cam);
              ren.render = render;
              const cv = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }),
                x = cv.getContext('2d');
              x.drawImage(ren.domElement, 0, 0, 64, 64);
              done(new Set(new Uint32Array(x.getImageData(0, 0, 64, 64).data.buffer)).size);
            };
          }),
      );
      ok(colours > 100, 'the town is on the screen again: ' + colours + ' colours');
      eq(await page.evaluate(() => [t3Broken, t3Why]), [false, ''], 'in 3D');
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
        await page.waitForFunction(() => t3Broken).catch(() => {});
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
      await page.waitForFunction(() => t3Broken);
    }),
  'with the 3D art in the page, nothing goes wrong once the time for late art has passed': () =>
    withPage({ clock: true }, async page => {
      await toTown(page);
      await wait3d(page);
      await page.clock.fastForward((await page.evaluate(() => ART_AGAIN.wait)) + 1000);
      // (An error nobody caught reaches the page a moment later.)
      await page.evaluate(() => new Promise(r => setTimeout(r, 100)));
      eq(page.errors, [], 'errors');
      eq(
        await page.evaluate(() => [T3.ready, t3Want(), !!document.querySelector('.crash')]),
        [true, true, false],
        'still in 3D, no crash screen',
      );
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
      await page.waitForFunction(() => t3Broken || (T3 && T3.ok)).catch(() => {});
      const r = await page.evaluate(() => [t3Broken, T3.ok, !!TW.raf]);
      eq(r, [false, true, true], '3D still on and the town loop alive');
      await page.reload();
      // (The lobby gets 3D ready again by itself, for a player with a town.)
      await page.waitForFunction(() => t3Broken || (T3 && T3.ready)).catch(() => {});
      eq(await page.evaluate(() => [t3Broken, !!T3?.ready]), [false, true], 'reload kept 3D on');
    }),
};
