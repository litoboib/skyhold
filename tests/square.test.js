// Stonebridge, the town (js/square3d.js, its places in js/square3dplaces.js): whenever 3D runs the
// Town's street view shows the Great Square with the owner's models (from
// assets/packs/town-*.glb, or grey shapes in the single file); every place of the old town stands
// in it, the plots on their lots or in their own buildings, and your champion walks it by the
// town's rules.
const { withPage, newGame, started, inStreets, drawn, ok, eq, noErrors } = require('./lib');

// (A new game is made upright, as the other tests do, then the phone turns sideways.)
const SIDEWAYS = { width: 844, height: 390 };
// A new game in the Town's street view, with Stonebridge built and its models in.
async function intoTown(page, before = () => {}) {
  await newGame(page);
  await page.setViewportSize(SIDEWAYS);
  await page.evaluate(before);
  await page.evaluate(() => {
    UI.tab = 'town';
    SET.town = 'walk';
    draw();
  });
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig && SQ.loaded >= SQ.loading, null, {
    timeout: 60000,
  });
  // (A new game opens in these streets already: what `before` built or changed is in the scene
  // only with the next picture, and a busy machine may not have drawn one yet.)
  await drawn(page, 1);
}
// Where a place is on screen (the middle of its box), with your champion stood near it first
// (off: this far south of its door).
async function onScreen(page, key, off = 0) {
  await page.evaluate(([key, off]) => {
    TW.men = [TW.you]; // no one strolling past to tap instead
    const p = SBP.list.find(p => p.q && p.q.key === key);
    SQ.x = p.door[0];
    SQ.z = p.door[1] + off;
    SQ.path = [];
    SQ.look.set(SQ.x, 0, SQ.z);
  }, /** @type {[any, number]} */ ([key, off]));
  // A few frames, for the camera to settle there.
  await page.evaluate(
    () =>
      new Promise(ok =>
        requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 300))),
      ),
  );
  return page.evaluate(key => {
    const p = SBP.list.find(p => p.q && p.q.key === key),
      v = p.box.getCenter(new THREE.Vector3()).project(SQ.cam),
      r = SQ.host.getBoundingClientRect();
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  }, key);
}

module.exports = {
  'diagonal buildings stay visible from the entrance and fade behind the champion': () =>
    withPage(async page => {
      await intoTown(page, () => {
        S.plots[7] = { k: 'farm', l: 2, hp: 100, w: [] };
      });
      const seen = await page.evaluate(() => {
        const [x, z] = SBP.list.find(p => p.q?.key === 7).door;
        const [cx, cz] = PLACES.lots[7];
        SET.anim = false;
        const turn = SBP.glow.rotation.z;
        const look = side => {
          const position = new THREE.Vector3(x + (x - cx) * side * 3, 5, z + (z - cz) * side * 3);
          sbPlacesStep(0.05, x, 0, z, { position });
          return SBP.fade[0].hidden;
        };
        return [look(1), look(-1), look(1), turn === SBP.glow.rotation.z];
      });
      eq(seen, [false, true, false, true], 'camera and motion settings');
      noErrors(page);
    }),
  'Stonebridge shoppers visit different counters and leave by dusk': () =>
    withPage(async page => {
      await intoTown(page, () => {
        setWorld(new Date(2026, 5, 12, 12).getTime());
        for (const c of allC()) c.idle = { k: 'wander', h: 9 };
      });
      const got = await page.evaluate(() => {
        const visitors = TW.men.filter(m => !m.mine).slice(0, 2);
        TW.phase = 'day';
        TW.second = Math.floor(Date.now() / 1000);
        for (const m of visitors) Object.assign(m, { r: 'wander', phase: 'dawn', work: null });
        for (let i = 0; i < 3; i++) folkStep(0.05);
        const separate =
          visitors.length === 2 &&
          visitors.every(m => m.stall) &&
          visitors[0].stall !== visitors[1].stall;
        const arrived = new Set();
        for (let i = 0; i < 1800 && arrived.size < 2; i++) {
          folkStep(0.05);
          for (const m of visitors) {
            if (m.face && ['herbs', 'fruit', 'cloth'].includes(m.duty)) {
              arrived.add(m);
              m.wait = 1000;
            }
          }
        }
        // (For a failure: what each of the townspeople was about, the two watched first.)
        if (arrived.size !== 2)
          return [
            false,
            ...TW.men
              .filter(m => !m.mine)
              .map(m =>
                [
                  ...[m.c.name, m.r, m.phase, m.duty, m.stall?.pr.n, m.browsed, m.errand],
                  ...[m.path.length, Math.round(m.x), Math.round(m.z), Math.round(m.wait)],
                ].join(' '),
              ),
          ];
        setWorld(new Date(2026, 5, 12, 19).getTime());
        TW.phase = 'dusk';
        folkStep(0.05);
        return [
          separate,
          visitors.every(m => !m.stall),
          SBP.list.some(p => p.pr?.n === 'Herb stall'),
        ];
      });
      eq(got, [true, true, true], 'market routine');
      noErrors(page);
    }),
  'a walk to any place never stands still on the way and ends turned to the place': () =>
    withPage({ init: () => (window.SKYHOLD_PACKS = {}) }, async page => {
      await intoTown(page);
      const got = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf); // (stepped by hand)
        const wrong = [];
        let corners = 0;
        for (const place of SBP.list) {
          sqStand(...SQV.start);
          sqGo(place);
          corners += SQ.path.length - 1;
          let still = 0;
          for (let i = 0; i < 4000 && SQ.path.length; i++) {
            sqStep(1 / 60);
            if (!SQ.mv && SQ.path.length) still++;
          }
          const mid = place.box.getCenter(new THREE.Vector3()),
            off = SQ.yaw - Math.atan2(mid.x - SQ.x, mid.z - SQ.z),
            turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.1,
            there = Math.hypot(SQ.x - place.door[0], SQ.z - place.door[1]) < 0.13;
          if (still || !turned || !there || !TW.msg)
            wrong.push([place.q?.n || place.pr.n, still, turned, there]);
        }
        return { places: SBP.list.length > 20, corners: corners > 20, wrong };
      });
      eq(got, { places: true, corners: true, wrong: [] }, 'walks');
      noErrors(page);
    }),
  'Escape stops a town walk and open ground dismisses Walk as': () =>
    withPage({ init: () => (window.SKYHOLD_PACKS = {}) }, async page => {
      await intoTown(page);
      const got = await page.evaluate(() => {
        const button = a => document.querySelector('[data-ta="' + a + '"]');
        const close = () => {
          document.body.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
          );
          return (
            !TW.sel &&
            !TW.pickWho &&
            !TW.guide &&
            byId('tpan').hidden &&
            !SQ.path.length &&
            !SQ.arrive
          );
        };
        button('places').click();
        const places = TW.guide && close();
        if (TW.guide) button('places').click();
        button('pick').click();
        const picker = TW.pickWho && close();
        if (!TW.pickWho) button('pick').click();
        const box = SQ.host.getBoundingClientRect();
        // No one strolling past to tap instead. (A tap meets whoever the last picture showed, and
        // now and then someone stands right beside your champion: so a picture without them first.)
        TW.men = [TW.you];
        sqFrame(0.05);
        sqTap(box.left + box.width / 2, box.top + box.height / 2);
        const ground = !TW.pickWho && byId('tpan').hidden;
        sqGo(
          SBP.list.find(p => p.q?.key === 'portal'),
          true,
        );
        const stopped = SQ.arrive && SQ.path.length > 0 && close();
        return { places, picker, ground, stopped };
      });
      eq(got, { places: true, picker: true, ground: true, stopped: true }, 'dismissed');
      noErrors(page);
    }),
  'Places guides a champion to the fountain and lets them cancel a walk': () =>
    withPage({ touch: true, viewport: { width: 640, height: 360 } }, async page => {
      await intoTown(page);
      await page.setViewportSize({ width: 640, height: 360 });
      const result = await page.evaluate(() => {
        const button = action => document.querySelector('[data-ta="' + action + '"]');
        const open = () => button('places').click();
        const choose = name =>
          Array.from(document.querySelectorAll('[data-ta="visit"]'))
            .find(b => b.textContent.includes(name))
            .click();
        open();
        const panel = byId('tpan'),
          fits =
            panel.scrollWidth <= panel.clientWidth &&
            byId('tbar').scrollWidth <= byId('tbar').clientWidth;
        const fountain = SBP.list.find(p => p.pr?.n === 'Fountain');
        button('nearest').click();
        const nearest =
          button('nearest').getAttribute('aria-pressed') === 'true' &&
          !button('visit').textContent.includes('Dungeon portal');
        button('nearest').click();
        const restored = button('visit').textContent.includes('Dungeon portal');
        choose('Dungeon portal');
        const initial = Number(byId('sqTime').dataset.seconds);
        for (let i = 0; i < 26; i++) sqStep(0.05);
        const countsDown = Number(byId('sqTime').dataset.seconds) < initial;
        const moving = SQ.arrive && SQ.path.length > 0;
        button('stop').click();
        const stopped =
          !document.getElementById('sqTime') && !SQ.arrive && !SQ.path.length && !TW.sel;
        open();
        choose('Fountain');
        for (let i = 0; i < 600 && SQ.path.length; i++) sqStep(0.05);
        const reached =
          Math.hypot(SQ.x - fountain.door[0], SQ.z - fountain.door[1]) < 0.25 &&
          panel.textContent.includes('Fountain');
        open();
        choose('Dungeon portal');
        SQ.dir = [1, 0];
        sqStep(0.05);
        SQ.dir = null;
        const steered = !SQ.arrive && !SQ.path.length && !TW.sel;
        sqGo({ ...fountain, door: [1000, 1000] });
        return [
          fits,
          nearest && restored,
          countsDown,
          moving,
          stopped,
          reached,
          steered,
          !TW.sel && !SQ.arrive && !panel.textContent.includes('Fountain'),
        ];
      });
      eq(result, [true, true, true, true, true, true, true, true], 'directions');
      noErrors(page);
    }),
  'the stick takes a champion past the handcart by the start and a lamp': () =>
    withPage(async page => {
      await intoTown(page);
      const past = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        // From three steps before each, pushed at its middle: how far past it they get.
        const out = [];
        for (const [x, z, dx, dz] of [
          [2.45, 12.6, 1, 0],
          [2.45, 12.6, -1, 0],
          [18.9, 2.2, 0, 1],
        ])
          for (const fps of [20, 60]) {
            sqStand(x - dx * 3, z - dz * 3);
            SQ.dir = [dx, dz];
            for (let f = 0; f < 2 * fps; f++) sqStep(1 / fps);
            SQ.dir = null;
            sqStep(1 / fps);
            out.push((SQ.x - x) * dx + (SQ.z - z) * dz > 2 && !SQ.slip);
          }
        return out;
      });
      eq(past, [true, true, true, true, true, true], 'past each, at 20 and 60 frames a second');
      noErrors(page);
    }),
  'Stonebridge is the town, with every place, eight lots and the portal on the square': () =>
    withPage(async page => {
      await intoTown(page);
      const got = await page.evaluate(() => ({
        places: SBP.list.filter(p => p.q).map(p => p.q.key),
        lots: SBP.list.filter(p => p.q && p.q.empty).length,
        canvas: !!document.querySelector('#townwalk > canvas#t3c'),
        portal: (() => {
          const p = SBP.list.find(p => p.q && p.q.key === 'portal'),
            c = p.box.getCenter(new THREE.Vector3());
          return Math.hypot(c.x, c.z);
        })(),
      }));
      ok(got.canvas, 'the 3D view is in the street view');
      eq(
        got.places,
        [
          0,
          1,
          2,
          3,
          4,
          5,
          6,
          7,
          'chamber',
          'synth',
          'guard',
          'lodge',
          'wild',
          'portal',
          'blacksmith',
          'apothecary',
        ],
        'every place',
      );
      eq(got.lots, 8, 'eight empty lots');
      ok(got.portal < 20, 'the portal is on the Great Square: ' + got.portal);
      // The town redrawn (as the game's timers do) leaves the 3D view there.
      await page.evaluate(() => draw());
      ok(
        await page.evaluate(() => !!document.querySelector('#townwalk > canvas#t3c')),
        'the 3D view stays when the town redraws',
      );
      // What is built shows: a farm on its lot (solid, so walked round), the first smithy in the
      // Blacksmith's building with its lot left bare, a second smithy on its own lot.
      await page.evaluate(() => {
        S.plots[0] = { k: 'farm', l: 2, hp: 100, w: [] };
        S.plots[1] = { k: 'smithy', l: 3, hp: 100, w: [] };
        S.plots[2] = { k: 'smithy', l: 1, hp: 100, w: [] };
        draw();
      });
      await page.waitForFunction(() => SBP.list.some(p => p.q && p.q.key === 0 && !p.q.empty));
      const built = await page.evaluate(() => {
        const at = key => SBP.list.filter(p => p.q && p.q.key === key);
        const lot = PLACES.lots[0];
        return {
          farm: at(0).map(p => p.q.n),
          smithy: at(1).map(p => p.door.map(Math.round)),
          second: at(2).length,
          solid: blocked(lot[0], lot[1]),
          built: BUILT.length,
        };
      });
      eq(built.farm, ['Farm'], 'the farm stands on its lot');
      eq(built.second, 1, 'the second smithy stands on its lot');
      ok(built.solid, 'a building on a lot is walked round');
      eq(built.built, 3, 'the farm, the second smithy and the portal are solid');
      const smithy = await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 1),
          b = PLACES.placed.find(p => p[0] === 'blacksmith');
        return Math.hypot(p.door[0] - b[10], p.door[1] - b[12]);
      });
      ok(smithy < 8, 'the first smithy is in the Blacksmith: ' + smithy);
      noErrors(page);
    }),

  'the town loads its models (grey shapes in the single file)': () =>
    withPage(async page => {
      await intoTown(page);
      // (On a busy machine some come after the loading screen has stopped waiting.)
      if (!process.env.TEST_DIST)
        await page.waitForFunction(() => !Object.keys(SQ.standIns).length, null, {
          timeout: 60000,
        });
      const got = await page.evaluate(() => ({
        standIns: Object.keys(SQ.standIns).length,
        loaded: SQ.loaded,
        loading: SQ.loading,
      }));
      if (process.env.TEST_DIST)
        // The single file has no models: grey shapes stand in for all of them.
        eq([got.loading, got.standIns > 20], [0, true], 'models and stand-ins in the single file');
      else
        eq(
          [got.loading, got.loaded, got.standIns],
          [60, 60, 0],
          'town models, portal, Barracks and all keepers loaded',
        );
      if (!process.env.TEST_DIST)
        eq(
          await page.evaluate(() => {
            // A house drawn with the others, one lit at night, and one alone (it fades) are painted
            // the same way, or a roof would change colour as your champion walks behind it.
            const kinds = [
              crowds.flatMap(c => c.meshes).map(m => m.material),
              obstacles.flatMap(o => o.mats),
            ];
            const coloured = kinds.map(
              l => new Set(l.map(m => m.onBeforeCompile).filter(f => /roof/.test('' + f))).size,
            );
            const paint = kinds[0].find(m => /roof/.test('' + m.onBeforeCompile));
            return [...coloured, paint.clone().clone().onBeforeCompile === paint.onBeforeCompile];
          }),
          [1, 1, true],
          'coloured roofs, together and alone',
        );
      ok(
        await page.evaluate(() => !SBP.group.getObjectByName('town-barracks')),
        'the Barracks is absent until built',
      );
      await page.evaluate(() => {
        S.plots[7] = { k: 'barracks', l: 1, hp: 100, w: [] };
        draw();
      });
      await page.waitForFunction(() => SBP.list.some(p => p.q?.key === 7 && !p.q.empty));
      if (!process.env.TEST_DIST)
        await page.waitForFunction(
          () => ['town-portal', 'town-barracks'].every(name => SBP.group.getObjectByName(name)),
          null,
          { timeout: 60000 },
        );
      const built = await page.evaluate(() => {
        const models = ['town-portal', 'town-barracks'].map(name => {
          const root = SBP.group.getObjectByName(name);
          if (!root) return 'absent';
          let textured = false;
          root.traverse(o => {
            if (o.isMesh && o.material.map && (name === 'town-portal' || o.material.emissiveMap))
              textured = true;
          });
          return textured ? 'ready' : 'missing texture';
        });
        const doors = ['portal', 7, 'wild'].map(key => {
          const [x, z] = SBP.list.find(p => p.q?.key === key).door;
          const [endX, endZ] = route(0, 11, x, z).at(-1) || [NaN, NaN];
          return !blocked(x, z) && Math.hypot(endX - x, endZ - z) < 0.01;
        });
        SET.anim = true;
        const turn = SBP.glow.rotation.z;
        sbPlacesStep(0.05, SQ.x, 0, SQ.z, SQ.cam);
        // From the usual camera the glow is seen, not the ring's edge.
        const [px, pz] = SBP.list.find(p => p.q?.key === 'portal').door;
        sqStand(px, pz);
        // (The camera comes along: 199 steps with no picture made, then one with.)
        const { render } = T3.ren;
        T3.ren.render = (sc, cam) => (sc.updateMatrixWorld(), cam.updateMatrixWorld());
        for (let i = 0; i < 199; i++) sqFrame(0.05);
        T3.ren.render = render;
        sqFrame(0.05);
        const at = SBP.glow.getWorldPosition(new THREE.Vector3()),
          out = SBP.glow.getWorldDirection(new THREE.Vector3()),
          seen = Math.abs(out.dot(SQ.cam.position.clone().sub(at).normalize()));
        return {
          seen,
          models,
          doors,
          glow: SBP.glow.rotation.z !== turn && !!SBP.group.getObjectById(SBP.glow.id),
          solid: blocked(...PLACES.lots[7].slice(0, 2)),
          house: SBP.fade.length === 1 && SBP.fade[0].mats.length > 0,
        };
      });
      eq(built.models, process.env.TEST_DIST ? ['absent', 'absent'] : ['ready', 'ready'], 'packs');
      eq(built.doors, [true, true, true], 'paths to the portal, Barracks and guild');
      ok(built.seen > 0.5, 'the portal is seen from its front: ' + built.seen);
      ok(built.glow, 'the glow turns in the portal in both editions');
      ok(built.solid && built.house, 'the Barracks stands on a solid lot in both editions');
      noErrors(page);
    }),

  'a model that comes late still takes the place of its grey shape': () =>
    withPage(async page => {
      if (process.env.TEST_DIST) return; // the single file downloads no models
      let come = () => {};
      const late = new Promise(ok => (come = ok));
      await page.route('**/town-bench*.glb', async r => {
        await late;
        await r.continue();
      });
      // (The start screen fetches the models already: it opens anew, with the bench held back.)
      await page.reload();
      await started(page);
      await intoTown(page, () => (SQV.wait = 1500));
      eq(await page.evaluate(() => 'bench' in SQ.standIns), true, 'a grey bench for now');
      come();
      await page.waitForFunction(() => !('bench' in SQ.standIns), null, { timeout: 60000 });
      noErrors(page);
    }),

  'a tap on a place walks there and opens its panel; rooms and the map come back to town': () =>
    withPage(async page => {
      // The farm on the eighth lot, by the Tavern, whose front faces the camera.
      await intoTown(page, () => {
        S.plots[7] = { k: 'farm', l: 2, hp: 100, w: [] };
      });
      // The portal, tapped from a little way off: your champion walks there, then its panel opens.
      const [x, y] = await onScreen(page, 'portal', 3);
      await page.mouse.click(x, y);
      eq(await page.evaluate(() => TW.sel && TW.sel.q && TW.sel.q.key), 'portal', 'tapped');
      await page.evaluate(() => {
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
      });
      await page.waitForFunction(() => TW.msg.includes('data-tv="portal"'));
      // The farm: Enter goes into its room, which takes the 3D view; back out, the town has it.
      const [fx, fy] = await onScreen(page, 7);
      await page.mouse.click(fx, fy);
      await page.waitForSelector('#tpan [data-ta="in"]');
      await page.click('#tpan [data-ta="in"]');
      await page.waitForFunction(() => !!document.querySelector('#inside .iwrap > canvas#t3c'));
      await page.evaluate(() => inClose());
      await page.waitForFunction(() => !!document.querySelector('#townwalk > canvas#t3c'));
      // Details: the map, with the farm's panel open; closing it comes back to Stonebridge.
      await page.mouse.click(fx, fy);
      await page.waitForSelector('#tpan [data-ta="to"]');
      await page.click('#tpan [data-ta="to"]');
      eq(await page.evaluate(() => [SET.town, UI.msel]), ['map', 7], 'the map, the farm open');
      await page.evaluate(() => act('close'));
      await page.waitForFunction(
        () => SQ.open && !!document.querySelector('#townwalk > canvas#t3c'),
      );
      noErrors(page);
    }),

  'your champion walks round the stalls and up the Grand Stair': () =>
    withPage(async page => {
      await intoTown(page);
      // Walks in steps of a twentieth of a second until there, without waiting on the screen.
      const arrive = () =>
        page.evaluate(() => {
          for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
          return { x: SQ.x, z: SQ.z, y: heightAt(SQ.x, SQ.z), left: SQ.path.length };
        });
      // Across the market, round the stalls.
      await page.evaluate(() => (SQ.path = route(SQ.x, SQ.z, 16, 6)));
      const market = await arrive();
      ok(
        Math.hypot(market.x - 16, market.z - 6) < 1,
        'across the market: ' + JSON.stringify(market),
      );
      // Up the Grand Stair to the terrace, round whatever is in the way.
      await page.evaluate(() => (SQ.path = route(SQ.x, SQ.z, 0, -28)));
      const top = await arrive();
      ok(
        top.y === 2.4 && Math.hypot(top.x, top.z + 28) < 0.5,
        'on the terrace: ' + JSON.stringify(top),
      );
      // The arrow keys walk too.
      const before = await page.evaluate(() => SQ.z);
      await page.keyboard.down('ArrowDown');
      await page.waitForFunction(z => SQ.z > z + 0.5, before);
      await page.keyboard.up('ArrowDown');
      ok(!(await page.evaluate(() => SQ.dir)), 'stopped when the key was let go');
      noErrors(page);
    }),

  '3D name tags show wrecked buildings before a tap and clear on repair': () =>
    withPage(async page => {
      await intoTown(page);
      const result = await page.evaluate(() => {
        // Read the words actually painted on each tag, independently of the panel.
        const labels = new Map(),
          proto = CanvasRenderingContext2D.prototype,
          paint = proto.fillText;
        proto.fillText = function (text, ...args) {
          labels.set(this.canvas, text);
          return paint.call(this, text, ...args);
        };
        try {
          S.plots[0] = { k: 'smithy', l: 2, hp: 100, w: [] };
          S.plots[1] = { k: 'apoth', l: 1, hp: 100, w: [] };
          const read = hp => {
            S.plots[0].hp = S.plots[1].hp = S.lodge.hp = hp;
            sbPlaces(SQ.scene);
            return [0, 1, 'lodge', 2].map(key => {
              const place = SBP.list.find(p => p.q?.key === key);
              return labels.get(place.tag.material.map.image);
            });
          };
          return [read(100), read(0), read(1)];
        } finally {
          proto.fillText = paint;
        }
      });
      const [whole, broken, repaired] = result;
      eq(
        broken.slice(0, 3).map(s => /wrecked/i.test(s)),
        [true, true, true],
        'damage visible',
      );
      ok(!whole.some(s => /wrecked/i.test(s)), 'healthy tags');
      eq(broken[3], whole[3], 'empty lot unchanged');
      eq(repaired, whole, 'names and levels restored');
      noErrors(page);
    }),

  'the Merchant stands by his goods cart by day, waves, and goes home at night': () =>
    withPage(async page => {
      await intoTown(page);
      // (The single file has no models: there the drawn trader stands by the cart.)
      if (process.env.TEST_DIST) return noErrors(page);
      // (Your champion comes into town within his sight, so by day he waves at once: at whatever hour
      // this runs, that greeting is seen here, and is over before he is looked at from afar.)
      await page.evaluate(() => {
        const noon = new Date(worldNow());
        noon.setHours(12);
        S.hapT = +noon;
        setWorld(+noon);
      });
      await page.waitForFunction(() =>
        SQ.keepers.some(p => p.k.model === 'npc-merchant' && p.act.hello.isRunning()),
      );
      const seen = await page.evaluate(() => {
        const p = SQ.keepers.find(p => p.k.model === 'npc-merchant'),
          { x, z } = p.holder.position,
          height = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y,
          visit = (from, h) => {
            const date = new Date(worldNow());
            date.setHours(h);
            S.hapT = +date;
            setWorld(+date);
            sqStand(x, z + from);
            SQ.look.set(x, heightAt(x, z + from), z + from);
            sqFrame(0);
            headsPlace(SQ.cam, 844, 390);
            return {
              there: p.holder.visible,
              drawn: SQ.scene.getObjectByName('merchant').visible,
              named: HEADS.list.some(h => h.title === 'Merchant'),
              waves: p.act.hello.isRunning(),
            };
          };
        p.mixer.update(p.act.hello.getClip().duration + 1); // (the greeting ends)
        return {
          far: visit(5.5, 12),
          near: visit(3.5, 12),
          night: visit(3.5, 22),
          clips: [p.act.idle.getClip().name, p.act.hello.getClip().name],
          scale: height(p.holder) / height(SQ.fig.g),
        };
      });
      eq(seen.far, { there: true, drawn: false, named: true, waves: false }, 'by day, from afar');
      eq(seen.near, { there: true, drawn: false, named: true, waves: true }, 'by day, close by');
      eq([seen.night.there, seen.night.drawn, seen.night.named], [false, false, false], 'at night');
      eq(seen.clips, ['Idle_4', 'Wave_One_Hand'], 'his own animations');
      ok(Math.abs(seen.scale - 1) < 0.15, 'as tall as your champion: ' + seen.scale);
      noErrors(page);
    }),

  'the Enchanter stands in the open by his shop, waves, and speaks for it': () =>
    withPage(async page => {
      await intoTown(page);
      // (The single file has no models.)
      if (process.env.TEST_DIST) return noErrors(page);
      await page.waitForFunction(() => SQ.keepers.some(p => p.k.model === 'npc-enchanter'));
      const seen = await page.evaluate(() => {
        const p = SQ.keepers.find(p => p.k.model === 'npc-enchanter'),
          { x, z } = p.holder.position,
          shop = SBP.list.find(p => p.q?.key === 'synth'),
          height = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y,
          tall = height(p.holder) / height(SQ.fig.g),
          visit = from => {
            sqStand(x + 0.3, z + from);
            SQ.look.set(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
            sqFrame(0);
            headsPlace(SQ.cam, 844, 390);
            return p.act.hello.isRunning();
          };
        visit(6);
        p.mixer.update(p.act.hello.getClip().duration + 1); // (a greeting on the way in ends)
        return {
          waves: [visit(6), visit(2.5)],
          named: HEADS.list.some(h => h.title === 'Enchanter'),
          clips: [p.act.idle.getClip().name, p.act.hello.getClip().name],
          open: !blocked(x, z),
          door: Math.hypot(shop.door[0] - x, shop.door[1] - z) < p.k.greet,
          speaks: keeperOf(shop.q) === p,
          // (from the street's side of him, further from the door than its button reaches)
          button: [0, 1, 2].map(far => {
            sqStand(x + 0.3, z + 0.8 + far / 2);
            const n = nearOf('square');
            return n?.key === shop && n.person && Math.hypot(n.fx - x, n.fy - z) < 0.01;
          }),
          tall: tall > 1 && tall < 1.25,
        };
      });
      eq(seen, {
        waves: [false, true],
        named: true,
        clips: ['Idle_3', 'Big_Wave_Hello'],
        ...{ open: true, door: true, speaks: true, button: [true, true, true], tall: true },
      });
      noErrors(page);
    }),

  'the blacksmith keeps the smithy and greets your champion': () =>
    withPage(async page => {
      await intoTown(page);
      if (process.env.TEST_DIST) {
        // The single file has no models, so only shopkeepers drawn as townspeople (the innkeeper).
        eq(
          await page.evaluate(() => SQ.keepers.filter(p => !p.k.look).length),
          0,
          'no keepers with a model in the single file',
        );
        return noErrors(page);
      }
      // Downloads can finish in either order, including after the loading screen closes.
      // (With them the innkeeper, who needs no download, the Merchant and the Enchanter.)
      await page.waitForFunction(() => SQ.keepers.length === 5, null, { timeout: 60000 });
      const at = await page.evaluate(() => {
        const p = SQ.keepers.find(p => p.k.at === 'blacksmith');
        return {
          n: SQ.keepers.length,
          model: p.k.model,
          idle: p.act.idle.isRunning(),
          x: p.holder.position.x,
          z: p.holder.position.z,
          tall: new THREE.Box3().setFromObject(p.holder).getSize(new THREE.Vector3()).y,
          you: new THREE.Box3().setFromObject(SQ.fig.g).getSize(new THREE.Vector3()).y,
        };
      });
      eq([at.n, at.model, at.idle], [5, 'npc-blacksmith', true], 'the blacksmith stands');
      ok(
        Math.abs(at.tall - at.you) < 0.15 * at.you,
        'as tall as your champion: ' + JSON.stringify(at),
      );
      // In the smithy: its building, not the street, is where he stands.
      ok(await page.evaluate(({ x, z }) => blocked(x, z), at), 'inside the smithy');
      // Walk up to the smithy's front (on the West Gate street, to its north): he nods. (Nodding now, or done with it already: the nod
      // is short, and a slow machine may draw its whole length in one picture.)
      await page.evaluate(({ x, z }) => {
        window.nods = {};
        for (const p of SQ.keepers)
          p.mixer.addEventListener('finished', () => (window.nods[p.k.at] = true));
        SQ.path = route(SQ.x, SQ.z, x, z - 3.2);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
      }, at);
      const nods = at =>
        page.waitForFunction(
          at => SQ.keepers.find(p => p.k.at === at).act.hello.isRunning() || window.nods[at],
          at,
        );
      await nods('blacksmith');
      const guild = await page.evaluate(() => {
        const p = SQ.keepers.find(p => p.k.at === 'explorers-guild'),
          [x, z] = SBP.list.find(p => p.q?.key === 'wild').door,
          height = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y;
        return {
          clips: [p.act.idle.getClip().name, p.act.hello.getClip().name],
          idle: p.act.idle.isRunning(),
          scale: height(p.holder) / height(SQ.fig.g),
          distance: Math.hypot(p.holder.position.x - x, p.holder.position.z - z),
          greet: p.k.greet,
        };
      });
      eq(guild.clips, ['idle', 'agree'], 'guild master clips');
      ok(guild.idle && Math.abs(guild.scale - 1) < 0.15, 'guild master stands at champion scale');
      ok(guild.distance < guild.greet + 0.5, 'guild master can greet at the door');
      await page.evaluate(() => {
        const { door } = SBP.list.find(p => p.q?.key === 'wild');
        SQ.path = route(SQ.x, SQ.z, ...door);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
      });
      await nods('explorers-guild');
      noErrors(page);
    }),

  'what the town builds and celebrates shows in the square': () =>
    withPage(async page => {
      await intoTown(page);
      const count = () =>
        page.evaluate(() => {
          sqWorks(SQ.scene);
          let n = 0;
          SQ.scene.traverse(o => {
            if (o.material && o.material.vertexColors) n += o.geometry.attributes.position.count;
          });
          return n;
        });
      const none = await count();
      await page.evaluate(() => ledger().decor.push('garden'));
      const garden = await count();
      ok(garden > none, 'the herb garden');
      await page.evaluate(() => {
        ledger().decor.push('road', 'fountain', 'banner');
        ledger().festival = dayId();
        ledger().vigilUntil = worldNow() + 1e6;
      });
      ok((await count()) > garden, 'and the rest');
      noErrors(page);
    }),

  'the town keeps up with who lives there: the dead are gone, recruits come, workers go back': () =>
    withPage(async page => {
      await intoTown(page, () => {
        setWorld(new Date(2026, 5, 12, 12).getTime());
        for (const c of allC()) c.idle = { k: 'wander', h: 9 };
      });
      const out = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        const tab = id => document.getElementById(id).click(),
          names = () => TW.men.map(m => m.c.name),
          dead = TW.men.find(m => S.bench.includes(m.c)).c;
        // Talking to someone who then dies while the Units tab is open; someone new arrives.
        sqMeet(TW.men.find(m => m.c === dead));
        tab('tu');
        S.bench = S.bench.filter(c => c !== dead);
        const c = newcomer();
        c.idle = { k: 'wander', h: 9 };
        tab('tt');
        return {
          dead: names().includes(dead.name),
          talking: !!TW.sel,
          recruit: names().includes(c.name),
          twice: names().length - new Set(names()).size,
        };
      });
      eq(out, { dead: false, talking: false, recruit: true, twice: 0 }, 'after a death');
      // Three workers and a guard on watch each have a spot of their own, and go back to it after
      // you have walked as them.
      const jobs = await page.evaluate(() => {
        const [a, b, c, g] = S.bench;
        S.plots[0] = { k: 'farm', l: 3, hp: 180, w: [a.name, b.name, c.name] };
        S.def.guards.push({ n: g.name, pat: false });
        draw();
        cancelAnimationFrame(TW.raf);
        const you = TW.you.c.name,
          who = c => TW.men.find(m => m.c === c),
          as = name => {
            document.querySelector('[data-ta="pick"]').click();
            document.querySelector(`[data-ta="who"][data-tv="${name}"]`).click();
          },
          spots = [a, b, c].map(c => who(c).work),
          far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
        TW.second = -1;
        const back = [a, g].map(c => {
          as(c.name);
          Object.assign(TW.you, { x: -8, z: 8 });
          folkStep(0.05);
          as(you);
          const m = who(c);
          // (One way is worked out at a time: with others looking for theirs, they set off later.)
          const there = () => !m.path.length && m.shift === TW.phase;
          for (let i = 0; i < 4000 && (i < 9 || !there()); i++) folkStep(0.05);
          folkStep(0.05);
          return [m.duty, far([m.x, m.z], m.work) < 0.5];
        });
        return {
          apart: Math.min(
            far(spots[0], spots[1]),
            far(spots[0], spots[2]),
            far(spots[1], spots[2]),
          ),
          back,
        };
      });
      ok(jobs.apart > 0.8, 'the workers stand apart: ' + jobs.apart);
      eq(
        jobs.back,
        [
          ['working', true],
          ['watch', true],
        ],
        'back at their spots',
      );
      noErrors(page);
    }),

  'someone who turns in while you watch the town is gone, but not in the middle of a talk': () =>
    withPage(async page => {
      await intoTown(page, () => {
        for (const c of allC()) c.idle = { k: 'wander', h: 9 };
      });
      const got = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        const m = TW.men.find(m => S.bench.includes(m.c)),
          out = () => TW.men.includes(m);
        TW.sel = { m };
        // Off to bed: nothing else about them changes (js/wander.js).
        m.c.life = { ...(m.c.life || {}), activity: 'Sleeping' };
        draw();
        const talking = [out(), TW.sel?.m === m];
        TW.sel = null;
        draw();
        const asleep = out();
        m.c.life.activity = 'Shopping';
        m.c.idle = { k: 'wander', h: 9 };
        draw();
        return { talking, asleep, up: TW.men.some(o => o.c === m.c) };
      });
      eq(got, { talking: [true, true], asleep: false, up: true }, 'turning in and getting up');
      noErrors(page);
    }),

  'a party that sets out into the Mist leaves the streets, and you walk as someone still here':
    () =>
      withPage(async page => {
        await intoTown(page, () => {
          for (const c of allC()) c.idle = { k: 'wander', h: 9 };
        });
        const got = await page.evaluate(() => {
          cancelAnimationFrame(TW.raf);
          const party = S.champs.map(c => c.name),
            seen = () => TW.men.filter(m => party.includes(m.c.name)).length,
            before = seen();
          S.res.food = 60;
          fight(1, true);
          tripLeave();
          draw();
          return {
            before: before > 0,
            after: seen(),
            you: S.bench.includes(TW.you.c),
            others: TW.men.length > 1,
          };
        });
        eq(got, { before: true, after: 0, you: true, others: true }, 'who is in the streets');
        noErrors(page);
      }),

  'a worker with no way to their work is not at work, and goes once there is one': () =>
    withPage(async page => {
      await intoTown(page, () => {
        setWorld(new Date(2026, 5, 12, 12).getTime());
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [S.bench[0].name] };
      });
      const got = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        const m = TW.men.find(m => m.r === 'work'),
          far = () => Math.hypot(m.x - m.work[0], m.z - m.work[1]);
        TW.men = [TW.you, m];
        TW.second = -1;
        // In the middle of the fountain, and called back to work.
        folkBack(m);
        Object.assign(m, { x: 0, z: 0 });
        for (let i = 0; i < 10; i++) folkStep(0.05);
        const stuck = [m.duty, m.pose, far() > 5];
        Object.assign(m, { x: 0, z: 11 });
        for (let i = 0; i < 4000 && m.duty !== 'working'; i++) folkStep(0.05);
        return { stuck, then: [m.duty, m.pose, far() < 0.5] };
      });
      eq(got, { stuck: ['toWork', null, true], then: ['working', 'Work', true] }, 'going to work');
      noErrors(page);
    }),

  'Walk as closes on steering or choosing a destination before arrival': () =>
    withPage(async page => {
      await intoTown(page, () => {
        for (const c of allC()) c.idle = { k: 'wander', h: 9 };
      });
      const results = await page.evaluate(() => {
        const check = action => {
          sqStand(0, 11);
          TW.sel = null;
          TW.pickWho = false;
          document.querySelector('[data-ta="pick"]').click();
          const panel = document.getElementById('tpan'),
            opened = !!panel.querySelector('[data-ta="who"]');
          action();
          return [opened, !TW.pickWho && panel.hidden, SQ.arrive && SQ.path.length > 0];
        };
        return [
          check(() => {
            SQ.dir = [1, 0];
            sqStep(0.05);
            SQ.dir = null;
          }),
          check(() => sqGo(SBP.list.find(p => p.q?.key === 'portal'))),
          check(() => {
            const person = TW.men.find(m => m !== TW.you);
            Object.assign(person, { x: 0, z: -8 });
            sqMeet(person);
          }),
        ];
      });
      eq(
        results,
        [
          [true, true, false],
          [true, true, true],
          [true, true, true],
        ],
        'opened, closed, walking',
      );
      noErrors(page);
    }),

  'the panel in town never shows what is over: a lot built on, the list of who to walk as': () =>
    withPage(async page => {
      await intoTown(page);
      const got = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        const panel = () => document.getElementById('tpan'),
          reach = key => {
            sqGo(SBP.list.find(p => p.q && p.q.key === key));
            for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
            sqStep(0.05);
          };
        // The list is open when a tap sends you to the portal: its panel shows on arriving.
        document.querySelector('[data-ta="pick"]').click();
        reach('portal');
        const portal = !!panel().querySelector('[data-tv="portal"]');
        // An empty lot, built on from its panel.
        reach(0);
        const lot = !!panel().querySelector('[data-ta="to"][data-tv="0"]');
        panel().querySelector('[data-ta="to"]').click();
        S.res.wood = S.res.stone = 9999;
        UI.bk = 'farm';
        draw();
        act('build');
        act('close');
        return { portal, lot, built: !!S.plots[0], town: SET.town, panel: panel().textContent };
      });
      eq(
        got,
        { portal: true, lot: true, built: true, town: 'walk', panel: '' },
        'the panels in town',
      );
      noErrors(page);
    }),
  'the loading screen stays until what stands near your champion has come': () =>
    withPage(
      {
        init: () => {
          // The town's models are on their way until window.letIn is called.
          const get = window.fetch,
            wait = new Promise(ok => (window.letIn = ok));
          window.fetch = async (...how) => {
            if (/town-/.test(String(how[0]))) await wait;
            return get(...how);
          };
        },
      },
      async page => {
        await newGame(page);
        await page.evaluate(() => {
          UI.tab = 'town';
          SET.town = 'walk';
          draw();
        });
        await page.waitForFunction(() => SQ.scene, null, { timeout: 60000 });
        const [all, near, hidden] = await page.evaluate(() => [
          SQ.loading,
          SQ.near,
          byId('sqload').hidden,
        ]);
        // (The single file has no models to wait for.)
        if (all) eq([near > 0, hidden], [true, false], 'models near by, and the loading screen');
        await page.evaluate(() => window.letIn());
        await page.waitForFunction(() => byId('sqload').hidden, null, { timeout: 60000 });
      },
    ),
  'the see-through forge throws no shadow on the smith; solid again it does, and the inn always':
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        // (The single file has no models: its grey shapes fade as one and have no forge of their own.)
        if (process.env.TEST_DIST) return;
        await newGame(page, 1);
        await page.evaluate(() => {
          UI.tab = 'town';
          SET.town = 'walk';
          draw();
        });
        await inStreets(page);
        const r = await page.evaluate(() => {
          // Whether the building fades, and whether any of it throws a shadow, with you at (x, z).
          const at = (model, x, z) => {
            sqStand(x, z);
            SQ.path = [];
            for (let i = 0; i < 60; i++) sqFrame(0.05); // (the camera comes along)
            const [mx, mz] = outline(model, placedAt(model)).mid,
            o = obstacles.find(o => o.box?.containsPoint(new THREE.Vector3(mx, o.box.min.y + 0.1, mz))); // prettier-ignore
            let casts = false;
            o.root.traverse(p => (casts ||= !!p.isMesh && p.castShadow));
            return [o.hidden, casts];
          };
          const door = n => {
            const d = placeDoor({ model: n, m: placedAt(n), at: [0, 0] });
            return [d.x, d.z];
          };
          return {
            away: at('blacksmith', 0, 11),
            forge: at('blacksmith', ...door('blacksmith')),
            inn: at('budget-inn', ...door('budget-inn')),
            back: at('blacksmith', 0, 11),
          };
        });
        eq(
          r,
          { away: [false, true], forge: [true, false], inn: [true, true], back: [false, true] },
          '[see-through, throws a shadow]',
        );
      }),
};
