// Speed and size limits. Each limit leaves room to grow; going past one means something got much
// bigger or slower, so look at what changed before raising it. GitHub's machines are slower than
// a computer at home, so time limits there are twice as long (CI is set there).
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const { open, newGame, wait3d, inStreets, drawn, ok, eq, ROOT } = require('./lib'),
  { SCENES } = require('./scenes');

const KB = 1024,
  SPELLS = 'assets/icons/spells',
  SLOW = process.env.CI ? 2 : 1,
  LIMIT = {
    // The whole game in one file (dist/skyhold.html); raised from 2500 KB for Quaternius' art, and
    // from 2900 KB on 24 December 2026 for the opening, every class's skills and the potions (some
    // 9,500 lines of code; nothing in it twice), and from 3100 KB on 25 December 2026 for the
    // portraits under the attack button and three more finds (600 lines; the file was 3104 KB).
    // Back to 3100 KB later that day: the models' descriptions are packed as text with shorthands
    // (scripts/artpack.js), the fonts trimmed (scripts/fonts.py), the kit's textures and the SVG
    // pictures written smaller: 2984 KB, with nothing a player sees changed. The owner's painted
    // skill pictures (assets/icons/spells, from 31 December 2026) are not counted here: they are
    // meant growth, a class at a time, and have a limit of their own below, each. Without them the
    // file was 3103 KB that day, with the road's side paths. From 3150 KB on 1 January 2027: with
    // the two modes it was 3149 KB, and Greywatch Rise, an area on trial (its table, its two ways
    // of walking and its wording), takes 4 KB more.
    file: 3170 * KB,
    // One painted skill picture, as the game carries it (160 pixels across; the largest is 17 KB).
    painted: 20 * KB,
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
      'town in 3D': 90,
      // (35 and 32 calls: what is small in a battle is drawn together, js/delve3dpaint.js)
      'goblin town battle in 3D': 50,
      'Mist trip in 3D': 50,
      'room in 3D': 45,
    },
    // The graphics memory of all of Stonebridge's pictures and its shadows, in MB (the guide for a
    // phone: 96 at Medium, 160 at High). Packed (js/squeeze3d.js) it takes 55 at Low, 63 at Medium
    // and 87 at High; not packed it took over 200. The innkeeper, drawn as a townsperson, adds 4: the
    // three pictures of their body, clothes and hair, which the people of the street use too.
    pictures: { low: 62, medium: 71, high: 95 },
  };
// The most a street can hold, the same on every run: six people round your champion, each in the
// usual body (the one in most pieces) with something on every place they can wear it. (Who is about
// by themselves, and in what, hangs on the dice of the whole game.)
const crowdRound = () => {
  const wear = {
    main: { k: 'mace', b: 'mace' },
    off: { k: 'wand', b: 'wand' },
    head: { k: 'head', b: 'great_helm' },
    chest: { k: 'chest', b: 'plate_cuirass' },
    shoulder: { k: 'shoulder', b: 'plate_pauldrons' },
    boots: { k: 'boots', b: 'plate_sabatons' },
    gloves: { k: 'gloves', b: 'plate_gauntlets' },
  };
  const { you } = TW;
  TW.men = [you];
  for (let i = 0; i < 6; i++) {
    const role = ['enhancer', 'sabotager', 'healer', 'tank', 'enhancer', 'healer'][i],
      c = { id: 'crowd' + i, name: 'Crowd' + i, role, star: 3, lv: 5, eq: wear, inv: [] },
      m = { c, r: 'rest', path: [], wait: 1e9, mv: false };
    // (They stay where they are put.)
    for (const [k, off] of Object.entries({
      x: 2.2 * Math.cos(i * 1.05),
      z: 2.2 * Math.sin(i * 1.05),
    }))
      Object.defineProperty(m, k, { get: () => you[k] + off, set() {} });
    TW.men.push(m);
  }
};
const size = f => fs.statSync(path.join(ROOT, f)).size,
  kb = n => Math.round(n / KB) + ' KB';

const TOWN_ONLY = `window.SKYHOLD_PACKS = ${JSON.stringify(
  Object.fromEntries(
    fs
      .readdirSync(path.join(__dirname, '../assets/packs'))
      .filter(f => /^town-.*\.glb$/.test(f))
      .map(f => [f.slice(0, -4), '/assets/packs/' + f]),
  ),
)}`;

module.exports = {
  'the game files stay within their sizes': () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    // (In the file a picture is text, a third longer than the picture itself.)
    const spells = fs.readdirSync(path.join(ROOT, SPELLS)).filter(f => f.endsWith('.webp')),
      painted = spells.reduce((n, f) => n + Math.ceil(size(`${SPELLS}/${f}`) / 3) * 4, 0);
    for (const [k, f] of [
      ['file', 'dist/skyhold.html'],
      ['three', 'vendor/three.min.js'],
      ['art', 'js/assets3d.js'],
    ])
      ok(
        size(f) - (k === 'file' ? painted : 0) <= LIMIT[k],
        `${f} is ${kb(size(f) - (k === 'file' ? painted : 0))}, over its limit of ${kb(LIMIT[k])}`,
      );
    for (const f of spells)
      ok(
        size(`${SPELLS}/${f}`) <= LIMIT.painted,
        `${SPELLS}/${f} is ${kb(size(`${SPELLS}/${f}`))}, over ${kb(LIMIT.painted)} for one picture`,
      );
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
        // An archer's red line that runs far off the screen, and a trap out of sight: only what the
        // screen shows of them is sent.
        const L = R.lead,
          off = { x: L.x - 430, y: L.y - 430, r: 24, arm: 0, end: 1e9 };
        R.snares = [off];
        R.sel = null;
        const g = R.gobs[0];
        const kept = { ...g };
        Object.assign(g, { x: L.x - 60, y: L.y, spawnAt: 0, dead: false, aggro: true });
        g.aim = { x: g.x, y: g.y, a: 0, far: 270, from: R.t, end: R.t + 1, zones: [] };
        const lined = busiest();
        Object.assign(g, kept, { aim: null });
        R.snares = [];
        // Someone hides: what draws them see-through was made ready when the battle opened.
        const made = new Set(T3.ren.info.programs);
        R.units[0].hid = 1;
        d3Draw();
        R.units[0].hid = 0;
        d3Draw();
        const late = T3.ren.info.programs.filter(p => !made.has(p)).length;
        P.texSubImage2D = texSubImage2D;
        // (the next battle may show something new, a chest say, and need a shader for that)
        const first = [...T3.ren.info.programs];
        raidFinish(false);
        byId('rdone').click();
        UI.busy = false;
        startDungeon(1);
        d3Draw();
        const again = first.filter(p => !T3.ren.info.programs.includes(p)).length;
        return { calm, ringed, lined, late, shown, first: first.length, again };
      });
      // (the whole floor is 1100 dots across: a million of them)
      ok(r.calm < 100000, `a calm frame sends ${r.calm} dots`);
      ok(r.shown, 'the ring round the selected champion shows');
      ok(r.ringed < 400000, `a frame with a ring on the floor sends ${r.ringed} dots`);
      // (a line crosses the whole screen: about half the floor, not all of it)
      ok(r.lined < 600000, `a frame with a red line across it sends ${r.lined} dots`);
      eq(r.late, 0, 'shaders built in the middle of the fight for one who hides');
      ok(r.first > 10, `${r.first} shaders in the first battle`);
      ok(r.again === 0, `the second battle lost ${r.again} of the first one's shaders`);
    } finally {
      await page.done();
    }
  },
  // What is worked out and sent for a battle should not grow with how many have fallen, and nothing
  // that shows later in a fight should have to wait for its shader.
  'a battle builds its shaders as it opens, and the fallen cost no more work': async () => {
    const page = await open({ seed: 'perf', calm: true });
    try {
      await SCENES['goblin town battle in 3D'](page);
      const r = await page.evaluate(() => {
        cancelAnimationFrame(R.raf);
        d3Draw();
        const { programs } = T3.ren.info,
          first = programs.length,
          u = R.units[1],
          fallen = R.gobs.filter(g => !g.boss).slice(0, 5);
        // A heal at work on a champion, and a ring round them.
        u.hots = [{ id: Object.keys(HEAL_SKILLS)[0], left: 9, next: 1, amt: 1, from: u }];
        R.sel = u;
        fallen.forEach((g, i) =>
          Object.assign(g, { x: R.lead.x - 40 + i * 20, y: R.lead.y - 40, spawnAt: 0, dead: true }),
        );
        R.fog.vis.fill(1);
        // Each picture a twentieth of a second after the last, by the battle's own clocks.
        const bones = () => {
          const was = fallen.map(g => boneSends(g));
          D3.clock = performance.now() / 1000 - 0.05;
          R.t += 0.05;
          d3Draw();
          return fallen.reduce((n, g, i) => n + boneSends(g) - was[i], 0);
        };
        const boneSends = g => {
          let n = 0;
          D3.figs.get(g)?.g.traverse(o => (n += o.skeleton?.boneTexture?.version || 0));
          return n;
        };
        const falling = [bones(), bones(), bones()][2];
        for (let i = 0; i < 100; i++) bones();
        const resting = bones(),
          later = programs.length - first;
        // The boss comes into view, with nothing seen of him before.
        const boss = R.gobs.find(g => g.boss && !g.mini);
        Object.assign(boss, { x: R.lead.x + 20, y: R.lead.y - 30, spawnAt: 0 });
        for (let i = 0; i < 3; i++) bones();
        const seen = !!D3.figs.get(boss)?.g.visible;
        return { falling, resting, later, seen, boss: programs.length - first - later };
      });
      ok(r.falling > 0, 'the falling move');
      ok(r.resting === 0, `bones of the fallen sent ${r.resting} times in a picture`);
      ok(r.later === 0, `${r.later} shaders built in the middle of the fight`);
      ok(r.seen, 'the boss stands before the party');
      ok(r.boss === 0, `${r.boss} shaders built as the boss came into view`);
    } finally {
      await page.done();
    }
  },
  'the town does not pack its pictures while a battle is on, and goes on after it': async () => {
    // (The built file has no town models to pack.)
    if (process.env.TEST_DIST) return;
    // The town's models alone: a goblin's that comes late is packed in the battle, which shows it.
    const page = await open({ seed: 'perf', init: TOWN_ONLY });
    try {
      const packed = () => page.evaluate(() => SQUEEZE.done);
      await page.evaluate(() => Object.assign(SQUEEZE, { why: '', soft: true }));
      await newGame(page, 4);
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      // The battle opens at the very moment the first is packed: asked for a little later, a slow
      // machine might have packed them all.
      const at = await page.evaluate(async () => {
        const late = performance.now() + 60000;
        while (!SQUEEZE.done) {
          if (performance.now() > late) throw new Error('no picture was packed within a minute');
          await new Promise(r => setTimeout(r));
        }
        SET.t3d = false; // (the battle flat: only the town is of interest)
        fight(1);
        const busy = UI.busy;
        // The one whose turn had come may still finish. (By the page's own clock: what was due there
        // first has then been done, however slow the machine.)
        await new Promise(r => setTimeout(r, 1500));
        const left = Object.keys(SQ.standIns).length,
          done = SQUEEZE.done;
        await new Promise(r => setTimeout(r, 2000));
        return { busy, left, done };
      });
      ok(at.busy, 'the battle is on');
      ok(at.left > 0, 'the battle opened before the town was done');
      const more = (await packed()) - at.done;
      ok(more === 0, `packed ${more} pictures in the battle`);
      await page.evaluate(() => {
        SET.t3d = true;
        raidFinish(false);
        byId('rdone').click();
      });
      await page.waitForFunction(n => SQUEEZE.done > n, at.done, { timeout: 60000 });
    } finally {
      await page.done();
    }
  },
  // An unfolded phone's page can be any size, odd ones too, and Medium draws 1.5 pixels to each.
  'a 3D view of any size is sized once, not for every picture': async () => {
    const page = await open({ scale: 2.6 });
    try {
      const again = await page.evaluate(() => {
        t3Ensure();
        const { ren } = T3,
          { setSize } = ren,
          out = [];
        let sized = 0;
        ren.setSize = (...a) => {
          sized++;
          setSize.apply(ren, a);
        };
        for (const q of Object.keys(GFX))
          for (const [w, h] of [
            [1000, 660],
            [1001, 661],
            [844, 391],
          ]) {
            SET.gfx = q;
            t3Fit(w, h);
            const first = sized;
            for (let i = 0; i < 5; i++) t3Fit(w, h);
            if (sized > first) out.push(`${q} ${w}x${h}: ${sized - first} times in 5 pictures`);
          }
        ren.setSize = setSize;
        return out;
      });
      ok(!again.length, 'sized again though nothing changed: ' + again.join(', '));
    } finally {
      await page.done();
    }
  },
  'the town keeps its pictures small in the graphics memory': async () => {
    const page = await open({ seed: 'perf', calm: true });
    try {
      await page.evaluate(() => Object.assign(SQUEEZE, { why: '', soft: true }));
      await SCENES['town in 3D'](page);
      await inStreets(page);
      if (!process.env.TEST_DIST)
        await page.waitForFunction(() => !Object.keys(SQ.standIns).length, null, {
          timeout: 60000,
        });
      // (Every keeper and fixture too: counted while some were still to come, it passed by luck.)
      await page.waitForFunction(() => SQ.loaded === SQ.loading);
      const r = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        // (who walks by, and in which clothes, is chance)
        TW.men = [TW.you];
        const out = {};
        for (const q of ['high', 'medium', 'low', 'high']) {
          SET.gfx = q;
          gfxApply();
          sqFrame(0.001);
          const seen = new Map();
          SQ.scene.traverse(o => {
            for (const m of [].concat(o.material || []))
              for (const t of [m.map, m.emissiveMap, m.alphaMap])
                if (t && t.image)
                  seen.set(
                    t.source,
                    t.image.width * t.image.height * (t.isCompressedTexture ? 1 : 4),
                  );
          });
          // Each picture has its smaller copies too: a third more.
          let bytes = [...seen.values()].reduce((a, b) => a + b, 0) * (4 / 3);
          // A shadow picture is one of colours and one of depths.
          const sh = SQ.sun.shadow.map;
          if (sh) bytes += sh.width * sh.height * 8;
          out[q] = Math.round(bytes / 1048576);
        }
        return { out, packed: SQUEEZE.done, why: SQUEEZE.why };
      });
      eq(r.why, '', 'the pictures are packed');
      for (const [q, most] of Object.entries(LIMIT.pictures))
        ok(r.out[q] <= most, `${q}: the pictures take ${r.out[q]} MB, over ${most}`);
    } finally {
      await page.done();
    }
  },
  'a packed picture looks as it did, and a chip that cannot read one keeps the original':
    async () => {
      const page = await open();
      try {
        // Without a graphics chip, as here, nothing is packed unless a test asks for it.
        const plain = await page.evaluate(() => {
          const kept = !squeeze(t3DrawnTex(64, 64, g => g.fillRect(0, 0, 9, 9)))
              .isCompressedTexture,
            { why } = SQUEEZE;
          Object.assign(SQUEEZE, { why: '', soft: true });
          return [kept, why];
        });
        eq(plain, [true, 'this device has no graphics chip'], 'no chip');
        const r = await page.evaluate(() => {
          const gl = document.createElement('canvas').getContext('webgl2'),
            W = 128;
          gl.getExtension('WEBGL_compressed_texture_astc');
          const shader = (kind, src) => {
              const s = gl.createShader(kind);
              gl.shaderSource(s, '#version 300 es\n' + src);
              gl.compileShader(s);
              gl.attachShader(p, s);
            },
            p = gl.createProgram();
          shader(
            gl.VERTEX_SHADER,
            'void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }',
          );
          shader(
            gl.FRAGMENT_SHADER,
            `precision highp float; uniform sampler2D t; out vec4 o; void main() {
              o = texelFetch(t, ivec2(gl_FragCoord.xy), 0); o.rgb = sqrt(o.rgb); }`,
          );
          gl.linkProgram(p);
          gl.useProgram(p);
          gl.canvas.width = gl.canvas.height = W;
          const dots = send => {
              const out = new Uint8Array(W * W * 4),
                to = gl.createRenderbuffer();
              gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
              gl.bindRenderbuffer(gl.RENDERBUFFER, to);
              gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, W);
              gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, to);
              gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
              send(gl.TEXTURE_2D);
              gl.viewport(0, 0, W, W);
              gl.drawArrays(gl.TRIANGLES, 0, 3);
              gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, out);
              return out;
            },
            // Soft shades, hard edges and thin lines; the other way up, as canvases are.
            picture = through =>
              t3DrawnTex(W, W, g => {
                const shade = g.createLinearGradient(0, 0, W, W);
                shade.addColorStop(0, '#d8b070');
                shade.addColorStop(1, through ? '#20304000' : '#203040');
                g.fillStyle = shade;
                g.fillRect(0, 0, W, W);
                g.fillStyle = '#6a3018';
                g.fillRect(20, 9, 50, 33);
                g.fillStyle = '#e8e0d0';
                for (let i = 0; i < W; i += 11) g.fillRect(i, 70, 2, 40);
              }),
            off = through => {
              const now = picture(through),
                was = now.image;
              squeeze(now, { through });
              if (!now.isCompressedTexture) return 'not packed: ' + SQUEEZE.why;
              const a = dots(to => {
                  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
                  gl.texImage2D(to, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, was);
                }),
                b = dots(to =>
                  gl.compressedTexImage2D(to, 0, 0x93d0, W, W, 0, now.mipmaps[0].data),
                );
              let sum = 0;
              for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
              return { off: sum / a.length, levels: now.mipmaps.length, blank: !a.some(Boolean) };
            };
          return [off(false), off(true)];
        });
        for (const [i, x] of r.entries()) {
          ok(x.levels === 8 && !x.blank, 'packed: ' + JSON.stringify(x));
          ok(x.off < (i ? 4 : 2), `${i ? 'see-through' : 'plain'}: ${x.off} of 255 off`);
        }
      } finally {
        await page.done();
      }
      const old = await open({
        init: () => {
          const P = WebGL2RenderingContext.prototype,
            { getExtension } = P;
          P.getExtension = function (n) {
            return /astc/.test(n) ? null : getExtension.call(this, n);
          };
        },
      });
      try {
        const same = await old.evaluate(() => {
          Object.assign(SQUEEZE, { why: '', soft: true });
          const t = t3DrawnTex(64, 64, g => g.fillRect(0, 0, 9, 9));
          return (
            !squeeze(t).isCompressedTexture && !!t.image.getContext && /ASTC/.test(SQUEEZE.why)
          );
        });
        ok(same, 'without ASTC a picture stays as it is');
        ok(!old.errors.length, old.errors.join(' | '));
      } finally {
        await old.done();
      }
    },
  // One case a scene, "<scene> draws in few calls" (tests/run.js knows them by those last words).
  ...Object.fromEntries(
    Object.entries(LIMIT.calls).map(([name, limit]) => [
      name + ' draws in few calls',
      async () => {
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
          if (name === 'town in 3D') {
            await inStreets(page);
            if (!process.env.TEST_DIST)
              await page.waitForFunction(() => !Object.keys(SQ.standIns).length, null, {
                timeout: 60000,
              });
            await page.evaluate(crowdRound);
            await page.waitForFunction(
              () =>
                [...SQF.figs].filter(([m, f]) => /^Crowd/.test(m.c.name) && f.g.visible).length ===
                6,
              null,
              { timeout: 60000 },
            );
          }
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
          if (process.env.CALLS) console.log('CALLS', name, calls);
          ok(calls > 0, `${name}: nothing was drawn`);
          ok(calls <= limit, `${name} draws in ${calls} calls, over its limit of ${limit}`);
        } finally {
          await page.done();
        }
      },
    ]),
  ),
};
