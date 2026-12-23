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
        return { ground, east, south: go(180, [0, 1]) };
      });
      for (const r of [out.east, out.south])
        ok(r < out.ground - 0.9 && r > out.ground - 1.5, 'at the edge: ' + JSON.stringify(out));
      await page.waitForFunction(() => SQ.host.classList.contains('mistEdge'), null, {
        timeout: 15000,
      });
      // The camera follows your champion, so it looks no further out than they can stand.
      await page.waitForFunction(() => Math.hypot(SQ.look.x - SQ.x, SQ.look.z - SQ.z) < 0.1, null, {
        timeout: 15000,
      });
      // A tap on The Inn from there: they walk to its front door, the furthest in town, and in.
      const inn = await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 'chamber');
        sqGo(p);
        const way = SQ.path.every(c => edgeLeft(...c) > 0);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
        return [way, Math.hypot(SQ.x - p.door[0], SQ.z - p.door[1]) < 0.2, TW.sel?.q?.key];
      });
      eq(inn, [true, true, 'chamber'], 'the way inside the edge, there, and its panel');
      // Back in the square the mist is gone.
      await page.evaluate(() => sqStand(0, 11));
      await page.waitForFunction(() => !SQ.host.classList.contains('mistEdge'), null, {
        timeout: 15000,
      });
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
