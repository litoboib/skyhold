// The 3D views: the town, a dungeon, a dungeon break and a room, and tapping in them.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, wait3d, inStreets, camStill, drawn, ok, eq } = require('./lib');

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
  'the town shows in 3D (Stonebridge) and a tap on a building goes to it': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
        SET.town = 'walk';
        save();
        draw();
      });
      await inStreets(page);
      // The first drawn frames are checked (T3.ok) a moment after the view starts: wait for that.
      await page.waitForFunction(() => T3.ok || t3Broken);
      const state = await page.evaluate(() => [SQ.open, T3.ok, t3Broken]);
      eq(state, [true, true, false], 'Stonebridge on, picture checked, not broken');
      // Your champion stands in front of the Blacksmith (where the smithy now is); the camera
      // catches up, then the smithy is tapped.
      await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 0);
        SQ.x = p.door[0];
        SQ.z = p.door[1] - 3; // (on the West Gate street, which its door faces)
        SQ.path = [];
        SQ.look.set(SQ.x, 0, SQ.z); // (looked at from the start, not over forty pictures)
        TW.men = [TW.you]; // (nobody strolls in front of it: a tap would pick them)
      });
      await page.evaluate(
        () =>
          new Promise(done => {
            let last = '',
              still = 0;
            const look = () => {
              const p = SQ.cam.position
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
      const pt = await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 0),
          v = p.box.getCenter(new THREE.Vector3()).project(SQ.cam),
          r = SQ.host.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
      });
      await page.mouse.click(pt.x, pt.y);
      // (Both read in the moment it is chosen: the hero stands three steps from its door, and
      // on a slow machine has arrived before a second look.)
      const went = await page
        .waitForFunction(
          () => TW.sel && TW.sel.q && [TW.sel.q.n, !!SQ.arrive && SQ.path.length > 0],
        )
        .then(h => h.jsonValue())
        .catch(() => null);
      eq(went && went[0], 'Smithy', 'tapped building');
      ok(went && went[1], 'on the way to it');
      // The Settings switch shows the town's map instead.
      await page.evaluate(() => {
        SET.t3d = false;
        draw();
      });
      eq(
        await page.evaluate(() => [
          !!document.getElementById('townwalk'),
          !!document.querySelector('#island .sbmap'),
        ]),
        [false, true],
        'the map when 3D is off',
      );
    }),
  'a dungeon level shows in 3D with its monsters': () =>
    // (A seed: on a few maps only one monster is in sight at first.)
    withPage({ seed: 'z1' }, async page => {
      await newGame(page);
      // The art first: until it has come the battle goes on in the flat view, and by then a single
      // goblin may be in sight (a slow machine plays only seconds of it in the minute below). At the
      // start of a battle several always are.
      await page.evaluate(() => t3Ensure());
      await page.waitForFunction(() => T3 && T3.ready, null, { timeout: 60000 });
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
      });
      await page.waitForFunction(() => D3 && D3.R === R);
      // Monsters get a figure once the party can see them: wait for the first ones
      // rather than a fixed pause, which a slow machine can outrun.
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
      await page.waitForFunction(() => T3 && T3.ready);
      await page.evaluate(() => startDefense());
      await page.click('text=Defend the town');
      // The fight has begun in 3D once its first monsters are on the field.
      await page
        .waitForFunction(() => D3 && D3.R === R && R.gobs.some(g => R.t >= g.spawnAt && !g.dead))
        .catch(() => {});
      await drawn(page, 5); // (and they can be drawn)
      const r = await page.evaluate(() => ({
        mode: R && R.mode,
        d3: !!(D3 && D3.R === R),
        on: R.gobs.some(g => R.t >= g.spawnAt && !g.dead),
      }));
      eq(r, { mode: 'defense', d3: true, on: true }, 'defense in 3D');
    }),
  // (The warchief's own model wears an iron one: this is the body he has where that has not come.)
  "a boss's crown goes when they fall": () =>
    withPage({ init: () => (window.SKYHOLD_PACKS = {}) }, async page => {
      await newGame(page);
      await page.evaluate(() => {
        startDungeon(1);
        // Beside the party, in sight, the rest gone.
        const b = R.gobs.find(g => g.boss && !g.mini);
        R.gobs = [b];
        [b.x, b.y] = [R.lead.x, R.lead.y - 60];
        raidStep(0.02);
        R.speed = 0;
      });
      const crown = (/** @type {boolean} */ on) =>
        page.waitForFunction(
          on => D3 && D3.R === R && D3.figs.get(R.gobs[0])?.crown?.visible === on,
          on,
          { timeout: 60000 },
        );
      await crown(true);
      await page.evaluate(() => raidHurtGob(R.gobs[0], 1e9, R.units[0]));
      await crown(false);
    }),
  'a room shows in 3D and taps select': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [S.champs[1].name] };
        save();
        enterRoom(0);
      });
      await page.waitForFunction(() => I3 && T3 && T3.ready);
      // The furniture is tapped where it is on the screen: once the camera has come to rest.
      await camStill(page, () => (I3?.look ? [I3.look.x, I3.look.z, I3.look.d] : null));
      const q = await page.evaluate(() => {
        const q = IN.room.props.find(q => q.job) || IN.room.props[0],
          v = new THREE.Vector3((q.x + q.w / 2) * T3S, 0.4, (q.y + q.h / 2) * T3S).project(I3.cam),
          cv = T3.ren.domElement;
        return [((v.x + 1) / 2) * cv.clientWidth, ((1 - v.y) / 2) * cv.clientHeight, q.n];
      });
      await page.mouse.click(q[0], q[1]);
      // The tap is handled on the next frame: wait for it (a slow machine can outrun a pause).
      await page.waitForFunction(() => IN?.sel?.q).catch(() => {});
      eq(await page.evaluate(() => IN.sel && IN.sel.q && IN.sel.q.n), q[2], 'tapped furniture');
      await page.evaluate(() => inClose());
      await page.waitForFunction(() => !I3 && !IN).catch(() => {});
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
      // Stonebridge, the town in 3D.
      await page.waitForFunction(() => SQ.open && SQ.scene, null, { timeout: 60000 });
      const at = async q => {
        await page.evaluate(q => {
          SET.gfx = q;
          gfxApply();
        }, q);
        await drawn(page, 2); // the view takes its new size as it is next drawn
        return page.evaluate(() => {
          const cv = T3.ren.domElement;
          return [
            T3.ren.shadowMap.enabled,
            SQ.sun.castShadow,
            Math.round((cv.width / cv.clientWidth) * 10) / 10,
          ];
        });
      };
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
  // The slowest devices need it most: every frame may take a quarter of a second or more.
  'auto quality also steps down on the slowest devices, never for one long wait': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        UI.gfxAdapt = true;
        SET.gfx = undefined;
        let now = performance.now() + 1e6;
        // Frames of these lengths, as a view's loop sends them; loops: how many views draw.
        const run = (gaps, loops = 1) => {
            for (const ms of gaps) {
              const last = now;
              now += ms;
              UI.gfxTouched = now;
              for (let i = 0; i < loops; i++) gfxSkip(now, last, i > 0);
            }
          },
          of = (n, ms) => Array(n).fill(ms),
          // From a fresh start, long past a view's first frames.
          steps = go => {
            UI.gfxDown = 0;
            now += 1e5; // (another view opens)
            run(of(200, 10));
            go();
            return UI.gfxDown;
          },
          out = {},
          load = document.getElementById('sqload') || document.createElement('div');
        // (the town's own may still be up)
        load.id = 'sqload';
        document.body.append(load);
        load.hidden = true;
        for (const ms of [251, 300, 500, 1000]) out[ms] = steps(() => run(of(200, ms)));
        out.both = steps(() => run(of(200, 500), 2)); // a battle, the town behind it
        out.once = steps(() => run([...of(20, 16), 5000, ...of(200, 16)]));
        out.once30 = steps(() => run([...of(20, 33), 5000, ...of(200, 33)]));
        out.opening = steps(() => {
          now += 1e5;
          run([...of(20, 1000), ...of(200, 16)]);
        });
        out.back = steps(() => {
          document.dispatchEvent(new Event('visibilitychange'));
          run([60000, ...of(19, 1000), ...of(200, 16)]);
        });
        load.hidden = false;
        out.loading = steps(() => run(of(200, 1000)));
        UI.busy = true; // a battle opened over it
        out.battle = steps(() => run(of(200, 1000)));
        UI.busy = false;
        load.hidden = true;
        out.loaded = steps(() => run(of(200, 1000)));
        SET.gfx = 'high';
        out.chosen = [steps(() => run(of(400, 1000))), SET.gfx];
        SET.gfx = undefined;
        return out;
      });
      for (const ms of [251, 300, 500, 1000])
        ok(r[ms] > 0, `every frame ${ms} ms: stepped down ${r[ms]} times`);
      ok(r.both > 0, 'also with the town running behind a battle');
      eq([r.once, r.once30], [0, 0], 'one wait of 5 seconds lowers nothing, at 60 or 30 a second');
      eq(r.opening, 0, "a view's first frames are not counted");
      eq(r.back, 0, 'nor the first after the page was hidden');
      eq(r.loading, 0, 'nor any behind the loading screen');
      ok(r.battle > 0, 'a battle opened over it is counted');
      ok(r.loaded > 0, 'they are once it has gone');
      eq(r.chosen, [0, 'high'], 'a quality chosen by hand stays');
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
        // A thumb held on the stick for minutes, walking, only ever moves.
        UI.gfxTouched = performance.now() - GFX_IDLE.after - 1;
        dispatchEvent(new Event('pointermove'));
        out.walking = gfxSkip(performance.now() + 16, performance.now(), false) === false;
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
          walking: true,
        },
        'which frames are drawn',
      );
    }),
  'between fights champions turn their bodies smoothly, their feet keep step, and at rest they look about':
    () =>
      withPage({ seed: 'gait' }, async page => {
        await newGame(page, 2);
        await page.evaluate(() => {
          UI.busy = false;
          fight(1);
          R.gobs = [];
        });
        await page.waitForFunction(() => D3 && D3.R === R && D3.figs.size >= 3, null, {
          timeout: 60000,
        });
        const r = await page.evaluate(async () => {
          const u = R.units.find(o => o !== R.lead),
            out = { gaits: [], most: 0 };
          // Drawn by hand at 60 pictures a second: walks, runs, turns about, then stands.
          cancelAnimationFrame(R.raf);
          R.units = [R.lead, u];
          const f = D3.figs.get(u),
            step = (vx, vy, state, n) => {
              for (let i = 0; i < n; i++) {
                R.t += 1 / 60;
                u.x += vx / 60;
                u.y += vy / 60;
                u.state = state;
                const was = f.o.rotation.y;
                d3Figures(1 / 60, 1 / 60);
                out.most = Math.max(out.most, Math.abs(f.o.rotation.y - was));
              }
            };
          const at = () =>
            out.gaits.push([f.cur, +(f.act[f.cur].getEffectiveTimeScale() || 1).toFixed(1)]);
          step(0, -30, 'march', 40);
          at();
          step(0, -90, 'march', 40);
          at();
          out.most = 0;
          step(0, 90, 'march', 40);
          at();
          const ahead = f.o.rotation.y;
          step(0, 0, 'idle', 30);
          out.gaits.push([f.cur, Math.abs(f.o.rotation.y - ahead) < 0.1]);
          step(0, 0, 'idle', 900);
          out.looked = Math.abs(f.o.rotation.y - ahead) > 0.2;
          return out;
        });
        eq(r.gaits, [['walk', 0.6], ['run', 1], ['run', 1], ['idle', true]], 'gaits'); // prettier-ignore
        ok(r.most < 0.45, `no sudden turn (${r.most.toFixed(2)} in one picture)`);
        ok(r.looked, 'looks about after a while');
      }),
  "a returning player's 3D art loads while they are in the lobby": () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => save());
      await page.reload();
      await page.waitForFunction(() => T3 && T3.ready);
      ok(await page.evaluate(() => UI.view === 'lobby'), 'still in the lobby, 3D ready');
    }),
  'a fallen monster that returns has its own colours again': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.anim = false; // (it darkens at once)
        startDungeon(1);
        const g = R.gobs.find(g => !g.boss);
        R.gobs = [g];
        [g.x, g.y] = [R.lead.x, R.lead.y - 60];
        raidStep(0.02);
        R.speed = 0;
      });
      await page.waitForFunction(() => D3 && D3.R === R && D3.figs.has(R.gobs[0]), null, {
        timeout: 60000,
      });
      const [own, fallen, back] = await page.evaluate(() => {
        cancelAnimationFrame(R.raf);
        const g = R.gobs[0],
          light = () => {
            d3Draw();
            return D3.figs.get(g).mats.reduce((n, m) => n + m.color.r + m.color.g + m.color.b, 0);
          },
          own = light();
        g.dead = true;
        const fallen = light();
        g.dead = false;
        return [own, fallen, light()];
      });
      ok(fallen < own * 0.6, `darker where it lies (${fallen} of ${own})`);
      ok(Math.abs(back - own) < 0.001, `as bright as before (${back} of ${own})`);
    }),
};
