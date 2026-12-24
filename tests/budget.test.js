// Speed and size limits. Each limit leaves room to grow; going past one means something got much
// bigger or slower, so look at what changed before raising it. GitHub's machines are slower than
// a computer at home, so time limits there are twice as long (CI is set there).
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const { open, newGame, wait3d, inStreets, drawn, ok, ROOT } = require('./lib'),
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
      // (35 and 32 calls: what is small in a battle is drawn together, js/delve3dpaint.js)
      'goblin town battle in 3D': 50,
      'Mist trip in 3D': 50,
      'room in 3D': 45,
    },
  };
const size = f => fs.statSync(path.join(ROOT, f)).size,
  kb = n => Math.round(n / KB) + ' KB';

module.exports = {
  'six townspeople draw their rings in one call': async () => {
    const page = await open({
      seed: 'folkbench',
      calm: true,
      viewport: { width: 844, height: 390 },
    });
    try {
      await newGame(page, 6);
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await inStreets(page);
      const result = await page.evaluate(() => {
        const scene = new THREE.Scene(),
          cam = new THREE.PerspectiveCamera(45, 2, 0.1, 50),
          ren = T3.ren;
        cam.position.set(0, 9, 14);
        cam.lookAt(0, 0, 11);
        TW.men = [TW.you];
        sqFolk(SQ.scene, 0);
        TW.men.push(
          ...allC()
            .filter(c => c !== TW.you.c)
            .slice(0, 6)
            .map((c, i) => ({ c, x: i - 2.5, z: 11 })),
        );
        for (let i = 0; i < 6; i++) sqFolk(scene, 0);
        const calls = () => {
          ren.render(scene, cam);
          return ren.info.render.calls;
        };
        const full = calls();
        for (const f of SQF.figs.values()) f.ring.visible = false;
        if (SQF.rings) SQF.rings.visible = false;
        return { people: SQF.figs.size, rings: full - calls() };
      });
      ok(result.people === 6 && result.rings === 1, JSON.stringify(result));
    } finally {
      await page.done();
    }
  },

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
  // The best of three goes: whatever else a busy machine is doing can only make a go longer, so the
  // shortest says what the game itself takes. A game grown too slow is late in all three.
  'the game starts and shows the 3D town in time': async () => {
    const best = { ready: Infinity, town3d: Infinity },
      late = k => best[k] > LIMIT[k];
    for (let go = 0; go < 3 && (late('ready') || late('town3d')); go++) {
      const page = await open();
      try {
        const ready = await page.evaluate(
          () => performance.getEntriesByType('navigation')[0].loadEventEnd,
        );
        best.ready = Math.min(best.ready, Math.round(ready));
        await newGame(page);
        const t0 = Date.now();
        await page.evaluate(() => {
          SET.town = 'walk';
          draw();
        });
        await wait3d(page);
        best.town3d = Math.min(best.town3d, Date.now() - t0);
      } finally {
        await page.done();
      }
    }
    ok(!late('ready'), `the page took ${best.ready} ms to be ready, limit ${LIMIT.ready}`);
    ok(!late('town3d'), `the 3D town took ${best.town3d} ms, limit ${LIMIT.town3d}`);
  },
  // Sending a picture to the graphics chip and building a shader are the slowest things a frame of
  // a battle can do.
  'a battle sends the graphics chip little, and the next one keeps its shaders': async () => {
    const page = await open({ seed: 'perf', calm: true });
    try {
      await SCENES['goblin town battle in 3D'](page);
      const r = await page.evaluate(() => {
        const P = WebGL2RenderingContext.prototype,
          { texSubImage2D } = P;
        let dots = 0;
        P.texSubImage2D = function (...a) {
          // (a picture comes with its own size, or with the size to take from it)
          dots += a.length > 7 ? a[4] * a[5] : a[6].width * a[6].height;
          return texSubImage2D.apply(this, a);
        };
        // The most dots sent in one of ten frames.
        const busiest = () => {
          let most = 0;
          for (let i = 0; i < 10; i++) {
            dots = 0;
            d3Draw();
            most = Math.max(most, dots);
          }
          return most;
        };
        R.speed = 0;
        d3Draw();
        const calm = busiest();
        // A champion selected: a ring round them, and how far they strike.
        R.sel = R.units[0];
        const ringed = busiest(),
          shown = D3.decal.visible;
        P.texSubImage2D = texSubImage2D;
        // (the next battle may show something new, a chest say, and need a shader for that)
        const first = [...T3.ren.info.programs];
        raidFinish(false, true);
        byId('rdone').click();
        UI.busy = false;
        startDungeon(1);
        d3Draw();
        const again = first.filter(p => !T3.ren.info.programs.includes(p)).length;
        return { calm, ringed, shown, first: first.length, again };
      });
      // (the whole floor is 1100 dots across: a million of them)
      ok(r.calm < 100000, `a calm frame sends ${r.calm} dots`);
      ok(r.shown, 'the ring round the selected champion shows');
      ok(r.ringed < 400000, `a frame with a ring on the floor sends ${r.ringed} dots`);
      ok(r.first > 10, `${r.first} shaders in the first battle`);
      ok(r.again === 0, `the second battle lost ${r.again} of the first one's shaders`);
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
        // The town's models take the places of their grey shapes one by one, and are drawn one
        // kind at a time only once they have come. What counts is the town as it then stays.
        if (name === 'town in 3D') await inStreets(page);
        await page.waitForTimeout(1500);
        await drawn(page, 10);
        // The most calls any one of the next frames takes.
        await page.evaluate(() => {
          const ren = T3.ren,
            render = ren.render.bind(ren);
          window.callsMost = 0;
          ren.render = (sc, cam) => {
            render(sc, cam);
            window.callsMost = Math.max(window.callsMost, ren.info.render.calls);
          };
        });
        await drawn(page, 10);
        const calls = await page.evaluate(() => window.callsMost);
        ok(calls > 0, `${name}: nothing was drawn`);
        ok(calls <= limit, `${name} draws in ${calls} calls, over its limit of ${limit}`);
      } finally {
        await page.done();
      }
    }
  },
};
