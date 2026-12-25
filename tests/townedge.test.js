// The edge of the town on screen (js/square3d.js): the drawn ground, the stick, a tapped way, the
// mist that closes in, the camera and the townsfolk all keep to one edge. The rule itself is
// checked in tests/rules/townedge.test.js.
const { withPage, newGame, ok, eq, noErrors } = require('./lib');

async function intoTown(page) {
  await newGame(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.evaluate(() => {
    UI.tab = 'town';
    SET.town = 'walk';
    draw();
  });
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig, null, { timeout: 60000 });
}

module.exports = {
  'map landmarks stay visible and the chosen walk ends on foot in the orchard': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.evaluate(() => {
        UI.tab = 'town';
        SET.town = 'map';
        draw();
      });
      const result = await page.evaluate(() => {
        const picker = document.querySelector('.sbFinder select');
        const bad = [];
        for (const point of LANDMARKS) {
          picker.value = point.key;
          picker.dispatchEvent(new Event('change'));
          const rect = document.querySelector('.sbTarget').getBoundingClientRect();
          const view = document.querySelector('.sbmv').getBoundingClientRect();
          const path = route(0, 11, ...point.door);
          if (
            !picker.value ||
            rect.top < view.top + 46 ||
            rect.bottom > view.bottom - 62 ||
            rect.left < view.left ||
            rect.right > view.right ||
            blocked(...point.door) ||
            (path.length && Math.hypot(...path.at(-1).map((n, i) => n - point.door[i])) > 0.2) ||
            (!path.length && point.key !== 'sbm.square')
          )
            bad.push(point.key);
        }
        return [LANDMARKS.length, bad];
      });
      eq(result, [14, []], 'all map stops visible and reachable');
      await page.selectOption('.sbFinder select', 'sbm.court.orchard');
      ok(
        await page.evaluate(
          () =>
            document.querySelector('.sbRoute polyline')?.points.length > 1 &&
            /[0-9]+s/.test(document.querySelector('.sbFinder button').textContent),
        ),
        'map previews the route and travel time',
      );
      await page.click('.sbFinder button');
      await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig, null, { timeout: 60000 });
      const trip = await page.evaluate(() => {
        const moving = SQ.path.length > 0;
        for (let i = 0; i < 2000 && SQ.path.length; i++) sqStep(0.05);
        return [moving, TW.msg.includes('High Orchard'), Math.hypot(SQ.x - 24.42, SQ.z + 40) < 0.2];
      });
      eq(trip, [true, true, true], 'guided route to High Orchard');
      const activity = await page.evaluate(() => {
        const mesh = SQ.scene.getObjectByName('Stonebridge residents');
        SET.anim = false;
        const visit = (x, z, h) => {
          const date = new Date(worldNow());
          date.setHours(h);
          S.hapT = +date;
          setWorld(+date);
          sqStand(x, z);
          SQ.look.set(x, heightAt(x, z), z);
          sqFrame(0);
          return mesh.visible;
        };
        const kids = visit(-18.6, 46.26, 13);
        const before = mesh.instanceMatrix.array.slice();
        animateSquare(0.2);
        const still = before.every((n, i) => mesh.instanceMatrix.array[i] === n);
        return [
          kids,
          still,
          visit(-18.6, 46.26, 21),
          visit(-18, -15, 21),
          SQ.scene.getObjectByName('smith').visible,
          SQ.scene.getObjectByName('merchant').visible,
        ];
      });
      eq(
        activity,
        [true, true, false, true, false, false],
        'daytime play, reduced motion and tavern hours',
      );
      noErrors(page);
    }),

  'the stick stops just inside the drawn ground, where the mist closes in': () =>
    withPage(async page => {
      await intoTown(page);
      // Down the River Gate street with the stick, much further than the town goes, the camera
      // turned a quarter so that down is east; then down the South Gate street as it stands.
      const out = await page.evaluate(() => {
        const ground = Math.max(
            ...SQ.scene.children
              .filter(o => o.geometry?.type === 'CircleGeometry')
              .map(o => o.geometry.parameters.radius),
          ),
          go = (deg, dir) => {
            sqStand(...at(deg, 40));
            SQ.dir = dir;
            for (let i = 0; i < 400; i++) sqStep(0.05);
            SQ.dir = null;
            return Math.hypot(SQ.x, SQ.z);
          };
        for (let i = 0; i < 3; i++) document.querySelector('.sqLens button:last-child').click();
        const east = go(88, [0, 1]);
        document.querySelector('.sqLens button:nth-child(3)').click();
        const gates = SQ.scene
          .getObjectByName('ramparts')
          .children.filter(o => o.name === 'castle-gate');
        const closed = SB.streets.every(({ deg }) => {
          const [x, z] = at(deg, ground);
          return gates.some(o => Math.hypot(o.position.x - x, o.position.z - z) < 0.5);
        });
        return { ground, east, south: go(180, [0, 1]), closed, gates: gates.length };
      });
      ok(out.closed && out.gates === 7, 'a gate at the end of each main street');
      for (const r of [out.east, out.south])
        ok(r < out.ground - 0.9 && r > out.ground - 1.5, 'at the edge: ' + JSON.stringify(out));
      await page.waitForFunction(() => SQ.host.classList.contains('mistEdge'));
      await page.waitForSelector('#tpan [data-tv="place-wild"]');
      ok((await page.textContent('#tpan')).includes('South Gate'), 'identifies the barred gate');
      const backdrop = await page.evaluate(() => {
        const veil = SQ.scene.getObjectByName('District mist'),
          bank = SQ.scene.getObjectByName('Drifting mist');
        const anim = SET.anim;
        SET.anim = false;
        const before = bank.material.map.offset.x;
        animateSquare(0.2);
        SET.anim = anim;
        return [veil.visible, bank.visible, before === bank.material.map.offset.x];
      });
      eq(
        backdrop,
        [true, true, true],
        'both layers visible, drifting mist pauses with animations off',
      );
      // The camera follows your champion, so it looks no further out than they can stand.
      await page.waitForFunction(() => Math.hypot(SQ.look.x - SQ.x, SQ.look.z - SQ.z) < 0.1);
      // The notice starts a normal on-foot route. No teleport or automatic departure.
      const guild = await page.evaluate(() => {
        const start = [SQ.x, SQ.z];
        document.querySelector('#tpan [data-tv="place-wild"]').click();
        return [TW.sel?.q?.key, SQ.path.length > 0, SQ.x === start[0] && SQ.z === start[1]];
      });
      eq(guild, ['wild', true, true], 'walking to the Guild');
      // A tap on The Inn from there: they walk to its front door, the furthest in town, and in.
      const inn = await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 'chamber');
        sqGo(p);
        const way = SQ.path.every(c => edgeLeft(...c) > 0);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
        return [way, Math.hypot(SQ.x - p.door[0], SQ.z - p.door[1]) < 0.2, TW.sel?.q?.key];
      });
      eq(inn, [true, true, 'chamber'], 'the way inside the edge, there, and its panel');
      // At an oblique gate the champion can be inside its axis-aligned box
      // while still standing in the street. Only fade when looking through it.
      const gateView = await page.evaluate(() => {
        const [x, z] = at(228, 56);
        sqStand(x, z);
        const gate = SQ.scene
          .getObjectByName('ramparts')
          .children.find(
            o => o.name === 'castle-gate' && Math.hypot(o.position.x - x, o.position.z - z) < 2,
          );
        return [1, -1, 1].map(side => {
          const position = SQ.cam.position.clone().set(x + 12 * side, 16, z - 8 * side);
          clearSight({ position }, heightAt(x, z));
          return gate.material.opacity < 1;
        });
      });
      eq(gateView, [false, true, false], 'Mill Gate fades only from behind');
      // Back in the square the mist is gone.
      await page.evaluate(() => sqStand(0, 11));
      await page.waitForFunction(() => !SQ.host.classList.contains('mistEdge'));
      eq(await page.locator('#tpan [data-tv="place-wild"]').count(), 0, 'no notice in the square');
      await page.waitForFunction(
        () =>
          !SQ.scene.getObjectByName('District mist').visible &&
          !SQ.scene.getObjectByName('Drifting mist').visible,
      );
      noErrors(page);
    }),

  'the townsfolk keep to the drawn ground all day and night': () =>
    withPage(async page => {
      await intoTown(page);
      const got = await page.evaluate(() => {
        folkPeople();
        let out = 0,
          far = 0,
          home = 0;
        for (const phase of ['dawn', 'day', 'dusk', 'night', 'dawn'])
          for (let i = 0; i < 700; i++) {
            // (The hour is not read from the clock meanwhile.)
            TW.second = Math.floor(Date.now() / 1000);
            TW.phase = phase;
            folkStep(0.2);
            for (const m of TW.men) {
              if (m.mine) continue;
              far = Math.max(far, Math.hypot(m.x, m.z));
              if (edgeLeft(m.x, m.z) <= 0) out++;
              if (phase === 'night' && Math.hypot(m.x, m.z) > 48) home++;
            }
          }
        return { n: TW.men.length, out, far, home };
      });
      ok(got.n > 1, 'people are out: ' + got.n);
      eq(got.out, 0, 'steps beyond the edge');
      ok(got.home > 0 && got.far > 48, 'they do go as far as the inns: ' + JSON.stringify(got));
      noErrors(page);
    }),
};
