// Speed and size limits. Each limit leaves room to grow; going past one means something got much
// bigger or slower, so look at what changed before raising it. GitHub's machines are slower than
// a computer at home, so time limits there are twice as long (CI is set there).
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const { open, newGame, wait3d, ok, ROOT } = require('./lib'),
  { SCENES } = require('./scenes');

const KB = 1024,
  SLOW = process.env.CI ? 2 : 1,
  LIMIT = {
    // The whole game in one file (dist/skyhold.html); raised from 2500 KB for Quaternius' art.
    file: 2900 * KB,
    // three.js, cut down to the parts the game uses (scripts/vendor3d.js).
    three: 650 * KB,
    // The packed 3D art (js/assets3d.js); raised from 1000 KB for the village houses and
    // Quaternius' figures.
    art: 1650 * KB,
    // Each model kept as a file of its own (assets/packs, scripts/packs.mjs): downloaded by the
    // installable app, not part of the single file (the art check's size for a champion).
    pack: 400 * KB,
    // From opening the page until the lobby can be used.
    ready: 1500 * SLOW,
    // From walking into town until the 3D town is drawn.
    town3d: 4000 * SLOW,
    // Draw calls per frame in each 3D scene (tests/scenes.js): how many separate things the
    // graphics chip is asked to draw, the main cost on phones. Measured with npm run perf;
    // each limit is about half again what it draws now (raised when champions became Quaternius'
    // figures, which draw in four parts: skin, clothes, shirt and hair).
    calls: {
      // The town is Stonebridge's Great Square now (82 calls for the square and its scenery, 4
      // for the lots, the portal and the names near you): its limit is the town plan's phone
      // budget (docs/proposals/TOWN_IN_GAME.md, about 100 draw calls on screen).
      'town in 3D': 100,
      'goblin town battle in 3D': 75,
      'Mist trip in 3D': 75,
      'room in 3D': 45,
    },
  };
const size = f => fs.statSync(path.join(ROOT, f)).size,
  kb = n => Math.round(n / KB) + ' KB';

module.exports = {
  'the game files stay within their sizes': () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    for (const [k, f] of [
      ['file', 'dist/skyhold.html'],
      ['three', 'vendor/three.min.js'],
      ['art', 'js/assets3d.js'],
    ])
      ok(size(f) <= LIMIT[k], `${f} is ${kb(size(f))}, over its limit of ${kb(LIMIT[k])}`);
    const packs = path.join(ROOT, 'assets/packs');
    if (fs.existsSync(packs))
      for (const f of fs.readdirSync(packs).filter(f => f.endsWith('.glb')))
        ok(
          size('assets/packs/' + f) <= LIMIT.pack,
          `assets/packs/${f} is ${kb(size('assets/packs/' + f))}, over ${kb(LIMIT.pack)} for one model`,
        );
  },
  'the game starts and shows the 3D town in time': async () => {
    const page = await open();
    try {
      const ready = await page.evaluate(
        () => performance.getEntriesByType('navigation')[0].loadEventEnd,
      );
      ok(
        ready <= LIMIT.ready,
        `the page took ${Math.round(ready)} ms to be ready, limit ${LIMIT.ready}`,
      );
      await newGame(page);
      const t0 = Date.now();
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await wait3d(page);
      const took = Date.now() - t0;
      ok(took <= LIMIT.town3d, `the 3D town took ${took} ms, limit ${LIMIT.town3d}`);
    } finally {
      await page.done();
    }
  },
  // Sending a picture to the graphics chip and building a shader are the slowest things a frame of
  // a battle can do.
  'a battle sends the graphics chip little, and the next one builds no shaders again': async () => {
    const page = await open({ seed: 'perf', calm: true });
    try {
      await SCENES['goblin town battle in 3D'](page);
      const r = await page.evaluate(async () => {
        const gl = T3.ren.getContext(),
          P = WebGL2RenderingContext.prototype,
          was = [P.texSubImage2D, P.texImage2D, P.linkProgram],
          count = { dots: 0, shaders: 0 },
          size = (/** @type {any[]} */ a) => {
            const from = a[a.length - 1];
            return from && from.width
              ? from.width * from.height
              : a[a.length - 5] * a[a.length - 4];
          };
        P.texSubImage2D = function (...a) {
          count.dots += size(a) || 0;
          return was[0].apply(this, a);
        };
        P.linkProgram = function (...a) {
          count.shaders++;
          return was[2].apply(this, a);
        };
        // Most dots sent in a frame, over ten of them.
        const busiest = () => {
          let most = 0;
          for (let i = 0; i < 10; i++) {
            count.dots = 0;
            d3Draw();
            most = Math.max(most, count.dots);
          }
          return most;
        };
        R.speed = 0;
        cancelAnimationFrame(R.raf);
        d3Draw();
        const calm = busiest();
        // A champion selected: a ring round them, and how far they strike.
        R.sel = R.units[0];
        const ringed = busiest(),
          shown = !!D3.decal && D3.decal.visible;
        raidFinish(false, true);
        byId('rdone').click();
        UI.busy = false;
        startDungeon(1);
        cancelAnimationFrame(R.raf);
        count.shaders = 0;
        d3Draw();
        const again = count.shaders;
        [P.texSubImage2D, P.texImage2D, P.linkProgram] = was;
        gl.finish();
        return { calm, ringed, shown, again };
      });
      ok(r.calm < 70 * KB, `a calm frame sends ${kb(r.calm)} of dots`);
      ok(r.shown, 'the ring round the selected champion shows');
      ok(r.ringed < 300 * KB, `a frame with a ring on the floor sends ${kb(r.ringed)} of dots`);
      ok(r.again === 0, `the second battle builds ${r.again} shaders`);
    } finally {
      await page.done();
    }
  },
  'each 3D scene draws in few calls': async () => {
    for (const [name, limit] of Object.entries(LIMIT.calls)) {
      const page = await open({ seed: 'perf', calm: true });
      try {
        await SCENES[name](page).catch(async e => {
          // What the 3D views were doing, to tell a slow machine from a broken view.
          const state = await page.evaluate(() => ({
            t3: !!T3,
            ready: !!T3 && T3.ready,
            want: t3Want(),
            room: !!IN,
            i3: !!I3,
            d3: !!D3,
            why: t3Why,
          }));
          throw new Error(
            `${name}: ${e.message.split('\n')[0]} ${JSON.stringify(state)} ${page.errors.join(' | ')}`,
          );
        });
        await page.waitForTimeout(1500); // the art loads and the first frames are drawn
        // The most calls any one frame takes over half a second.
        const calls = await page.evaluate(
          () =>
            new Promise(done => {
              const ren = T3.ren,
                render = ren.render.bind(ren);
              let most = 0;
              ren.render = (sc, cam) => {
                render(sc, cam);
                most = Math.max(most, ren.info.render.calls);
              };
              setTimeout(() => {
                ren.render = render;
                done(most);
              }, 500);
            }),
        );
        ok(calls > 0, `${name}: nothing was drawn`);
        ok(calls <= limit, `${name} draws in ${calls} calls, over its limit of ${limit}`);
      } finally {
        await page.done();
      }
    }
  },
};
