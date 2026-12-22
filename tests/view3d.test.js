// The 3D views: the town, a dungeon, a dungeon break and a room, and tapping in them.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, wait3d, ok, eq } = require('./lib');

module.exports = {
  // vendor/three.min.js holds only the parts of three.js the game uses (scripts/vendor3d.js).
  'every part of three.js the game uses is bundled': () =>
    withPage(async page => {
      const dir = path.join(__dirname, '..', 'js'),
        names = [
          ...new Set(
            fs
              .readdirSync(dir)
              .flatMap(f =>
                [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\bTHREE\.(\w+)/g)].map(
                  m => m[1],
                ),
              ),
          ),
        ];
      const missing = await page.evaluate(n => n.filter(k => THREE[k] === undefined), names);
      eq(missing, [], 'missing from vendor/three.min.js (run scripts/vendor3d.js)');
    }),
  'the town shows in 3D and taps select and walk': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
        SET.town = 'walk';
        save();
        draw();
      });
      await wait3d(page);
      await page.evaluate(() => {
        TW.you.x = 330;
        TW.you.y = 540;
        TW.you.path = [];
        T3.look = null;
      });
      // The first drawn frames are checked (T3.ok) a moment after the view starts: wait for that.
      await page.waitForFunction(() => T3.ok || t3Broken, null, { timeout: 30000 });
      const state = await page.evaluate(() => [TW.on3d, T3.ok, t3Broken]);
      eq(state, [true, true, false], '3D town on, picture checked, not broken');
      // The camera catches up with your champion, moved above: aim once it has stopped.
      await page.evaluate(
        () =>
          new Promise(done => {
            let last = '',
              still = 0;
            const look = () => {
              const p = T3.cam.position
                .toArray()
                .map(v => v.toFixed(3))
                .join();
              still = p === last ? still + 1 : 0;
              last = p;
              if (still >= 5) done(undefined);
              else requestAnimationFrame(look);
            };
            look();
          }),
      );
      // Tap the smithy.
      const pt = await page.evaluate(() => {
        const q = TW.places.find(q => q.key === 0),
          v = new THREE.Vector3((q.x + q.w / 2) * T3S, 1.4, (q.y + q.h / 2) * T3S).project(T3.cam),
          r = document.getElementById('tcv').getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      });
      await page.mouse.click(pt.x, pt.y);
      await page.waitForFunction(() => TW.sel && TW.sel.q, null, { timeout: 5000 }).catch(() => {});
      eq(await page.evaluate(() => TW.sel && TW.sel.q && TW.sel.q.n), 'Smithy', 'tapped building');
      // Tap the ground: your champion walks there.
      const before = await page.evaluate(() => [TW.you.x, TW.you.y]);
      const g = await page.evaluate(() => {
        const r = document.getElementById('tcv').getBoundingClientRect();
        return [r.left + r.width * 0.2, r.top + r.height * 0.5];
      });
      await page.mouse.click(g[0], g[1]);
      // Up to 8 seconds: slow machines (GitHub's) draw software 3D at a few frames a second.
      await page
        .waitForFunction(b => Math.hypot(TW.you.x - b[0], TW.you.y - b[1]) > 20, before, {
          timeout: 8000,
        })
        .catch(() => {});
      ok(
        await page.evaluate(b => Math.hypot(TW.you.x - b[0], TW.you.y - b[1]) > 20, before),
        'did not walk',
      );
      // The Settings switch drops to 2D and back.
      await page.evaluate(() => {
        SET.t3d = false;
        draw();
      });
      await page.waitForTimeout(300);
      eq(
        await page.evaluate(() => [TW.on3d, !!document.getElementById('t3c')]),
        [false, false],
        '2D when off',
      );
    }),
  'a dungeon level shows in 3D with its monsters': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
      });
      await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 30000 });
      // Monsters get a figure once the party can see them: wait for the first ones
      // rather than a fixed pause, which a slow machine can outrun. On GitHub's busy machines
      // sight spreads slowly (15 seconds once showed only one monster): allow a minute.
      await page
        .waitForFunction(() => D3 && D3.figs.size >= 5, null, { timeout: 60000 })
        .catch(() => {});
      const r = await page.evaluate(() => ({
        figs: D3.figs.size,
        tris: T3.ren.info.render.triangles,
        ok: T3.ok,
      }));
      ok(r.figs >= 5 && r.tris > 1000 && r.ok, 'dungeon 3D: ' + JSON.stringify(r));
    }),
  'a dungeon break shows in 3D': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.unlocked = 1;
        S.started = true;
        UI.busy = false;
        S.breakQ = 1;
        t3Ensure();
      });
      await page.waitForFunction(() => T3 && T3.ready, null, { timeout: 30000 });
      await page.evaluate(() => startDefense());
      await page.waitForTimeout(500);
      await page.click('text=Defend the town');
      await page.waitForTimeout(3000);
      const r = await page.evaluate(() => ({
        mode: R && R.mode,
        d3: !!(D3 && D3.R === R),
        on: R.gobs.some(g => R.t >= g.spawnAt && !g.dead),
      }));
      eq(r, { mode: 'defense', d3: true, on: true }, 'defense in 3D');
    }),
  'a room shows in 3D and taps select': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [S.champs[1].name] };
        save();
        enterRoom(0);
      });
      await page.waitForFunction(() => I3 && T3 && T3.ready, null, { timeout: 30000 });
      await page.waitForTimeout(1200);
      const q = await page.evaluate(() => {
        const q = IN.room.props.find(q => q.job) || IN.room.props[0],
          v = new THREE.Vector3((q.x + q.w / 2) * T3S, 0.4, (q.y + q.h / 2) * T3S).project(I3.cam),
          cv = T3.ren.domElement;
        return [((v.x + 1) / 2) * cv.clientWidth, ((1 - v.y) / 2) * cv.clientHeight, q.n];
      });
      await page.mouse.click(q[0], q[1]);
      // The tap is handled on the next frame: wait for it (a slow machine can outrun a pause).
      await page.waitForFunction(() => IN?.sel?.q, null, { timeout: 15000 }).catch(() => {});
      eq(await page.evaluate(() => IN.sel && IN.sel.q && IN.sel.q.n), q[2], 'tapped furniture');
      await page.evaluate(() => inClose());
      await page.waitForFunction(() => !I3 && !IN, null, { timeout: 15000 }).catch(() => {});
      eq(await page.evaluate(() => [!!I3, !!IN]), [false, false], 'room closed');
    }),
  'graphics quality changes resolution and shadows': () =>
    withPage({ scale: 2 }, async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.town = 'walk';
        save();
        draw();
      });
      await wait3d(page);
      const at = q =>
        page.evaluate(async q => {
          SET.gfx = q;
          gfxApply();
          await new Promise(r => setTimeout(r, 500));
          const cv = T3.ren.domElement;
          return [
            T3.ren.shadowMap.enabled,
            T3.sun.castShadow,
            Math.round((cv.width / cv.clientWidth) * 10) / 10,
          ];
        }, q);
      eq(await at('low'), [false, false, 1], 'low: no shadows, 1x');
      eq(await at('medium'), [true, true, 1.5], 'medium: shadows, 1.5x');
      eq(await at('high'), [true, true, 2], 'high: shadows, 2x');
      ok(await page.evaluate(() => T3.ok && !t3Broken), '3D still fine');
      await page.evaluate(() => {
        SET.gfx = undefined;
        document.getElementById('lset').click();
      });
      eq(
        await page.evaluate(() => document.getElementById('sgfx').value),
        'auto',
        'settings shows Auto',
      );
    }),
  // Auto quality watches the gaps between frames (fed in directly here: the test browser draws
  // in software, so its own pace says nothing) and steps down a level when a device falls behind.
  'auto quality steps down when frames come too slowly, never when chosen': () =>
    withPage(async page => {
      const r = await page.evaluate(() => {
        UI.gfxAdapt = true;
        SET.gfx = undefined;
        const feed = ms => {
            for (let i = 0; i < GFX_PACE.frames; i++) gfxPace(ms);
          },
          out = { start: gfxAuto() };
        feed(16);
        out.fast = gfxAuto();
        feed(60);
        out.slow = gfxAuto();
        feed(60);
        feed(60);
        out.floor = gfxAuto();
        feed(5000); // the page was hidden: not counted
        UI.gfxDown = 0;
        SET.gfx = 'high';
        feed(60);
        out.chosen = [SET.gfx, UI.gfxDown];
        SET.gfx = undefined;
        return out;
      });
      eq(
        r,
        { start: 'high', fast: 'high', slow: 'medium', floor: 'low', chosen: ['high', 0] },
        'auto steps',
      );
    }),
  // The test browser draws 3D in software, too slowly to count frames, so this asks the
  // battery saver directly whether a frame some milliseconds after the last would be drawn.
  'battery saver: Low draws at most 30 frames, and an untouched town 20': () =>
    withPage(async page => {
      const r = await page.evaluate(() => {
        const t = performance.now() + 1e6,
          draws = (ms, battle) => !gfxSkip(t, t - ms, battle);
        const out = {};
        SET.gfx = 'high';
        UI.gfxTouched = t;
        out.high = [draws(16), draws(10)];
        SET.gfx = 'low';
        out.low = [draws(16), draws(34)];
        SET.gfx = 'high';
        UI.gfxTouched = t - GFX_IDLE.after - 1;
        out.idle = [draws(34), draws(51)];
        out.battle = draws(16, true);
        dispatchEvent(new Event('pointerdown'));
        out.touched = gfxSkip(performance.now() + 16, performance.now(), false) === false;
        return out;
      });
      eq(
        r,
        {
          high: [true, true],
          low: [false, true],
          idle: [false, true],
          battle: true,
          touched: true,
        },
        'which frames are drawn',
      );
    }),
  "a returning player's 3D art loads while they are in the lobby": () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => save());
      await page.reload();
      await page.waitForFunction(() => T3 && T3.ready, null, { timeout: 15000 });
      ok(await page.evaluate(() => UI.view === 'lobby'), 'still in the lobby, 3D ready');
    }),
};
