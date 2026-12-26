// The map of a battle: a small button opens it over the whole screen, showing only what the party
// has explored, and more of it as they go. It is dragged and pinched like a sheet of paper.
const { withPage, newGame, eq, ok } = require('./lib');

module.exports = {
  'the mini-map shows only what the party has explored, and grows': () =>
    withPage(async page => {
      await newGame(page);
      // (No monsters: a fight closes the map, and how soon one starts depends on the machine.)
      await page.evaluate(() => {
        startDungeon(1);
        R.gobs.forEach(g => (g.spawnAt = Infinity));
      });
      await page.waitForFunction(() => window.R && R.fog && !byId('rmapb').hidden);
      ok(await page.isHidden('#rmini'), 'closed at the start');
      await page.click('#rmapb');
      ok(await page.isVisible('#rmini'), 'opens');
      const seen = () =>
        page.evaluate(() => {
          const all = R.fog.seen.length,
            s = R.fog.seen.reduce((a, v) => a + (v ? 1 : 0), 0);
          // Where the party stands the ground is drawn: lighter than the blank parchment.
          // (Five spots round the leader: the two others may stand on one each.)
          const cv = byId('rmcv'),
            light = (x, y) =>
              ctx2d(cv).getImageData(cv.width / 2 + x, cv.height / 2 + y, 1, 1).data[0] > 170,
            spots = [
              [30, 20],
              [-30, 20],
              [0, 30],
              [36, 0],
              [-36, 0],
            ],
            drawn = spots.filter(p => light(...p)).length >= 3;
          return { s, all, drawn };
        });
      const a = await seen();
      ok(a.drawn, 'the map is drawn');
      ok(a.s > 0 && a.s < a.all / 2, `only the start is known (${a.s} of ${a.all})`);
      await page.click('#rmapx');
      ok(await page.isHidden('#rmini'), 'the ✕ closes it');
      // The party reaches the far end of the goblin town: what they see there is added.
      await page.evaluate(() => {
        const k = R.map.camps[R.map.camps.length - 1];
        R.units.forEach(u => {
          u.x = k.x;
          u.y = k.y;
        });
      });
      await page.waitForFunction(n => R.fog.seen.reduce((a, v) => a + (v ? 1 : 0), 0) > n, a.s);
      const b = await seen();
      ok(b.s > a.s, `more is known after exploring (${a.s} → ${b.s})`);
    }),
  'a finger drags the map, two fingers and the buttons change its size, and the party stays put':
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page);
        await page.evaluate(() => {
          S.res.food = 60;
          startDungeon(1, { fed: 7 });
          R.speed = 0;
          // (away from the level's edges, where the map stops)
          R.units.forEach((u, i) => Object.assign(u, { x: R.map.w / 2 + i * 60, y: R.map.h / 2 }));
          byId('rmapb').click();
        });
        eq(
          await page.evaluate(() => {
            const r = byId('rmini').getBoundingClientRect();
            return [r.left, r.top, r.width, r.height];
          }),
          [0, 0, 640, 360],
          'it fills the screen',
        );
        // Where the leader's gold ring is drawn on the sheet, and how far apart two spots are.
        await page.evaluate(() => {
          const cv = byId('rmcv'),
            g = ctx2d(cv),
            arc = g.arc;
          g.arc = function (x, y, r, ...rest) {
            if (r === 7) window.leadAt = [x, y];
            if (r === 5.5) window.mateAt = [x, y];
            return arc.call(this, x, y, r, ...rest);
          };
        });
        const look = () =>
            page.evaluate(() => {
              miniDraw();
              const [a, b] = [window.leadAt, window.mateAt];
              return { x: a[0], y: a[1], gap: Math.hypot(a[0] - b[0], a[1] - b[1]) };
            }),
          near = (a, b, why) => ok(Math.abs(a - b) < 2.5, `${why}: ${a} for ${b}`),
          input = await page.context().newCDPSession(page),
          touch = (type, ...touchPoints) =>
            input.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: touchPoints.map(([x, y], id) => ({ x, y, id })),
            });
        await page.tap('[data-mz="in"]');
        const start = await look();
        near(start.x, 306, 'it opens with the leader in the middle');
        await touch('touchStart', [200, 200]);
        await touch('touchMove', [150, 180]);
        await touch('touchMove', [120, 160]);
        await touch('touchEnd');
        const moved = await look();
        near(moved.x - start.x, -80, 'dragged to the left');
        near(moved.y - start.y, -40, 'and up');
        eq(await page.evaluate(() => [!!R.dest, byId('rmini').hidden]), [false, false], 'no march');
        await touch('touchStart', [200, 200], [300, 200]);
        await touch('touchMove', [150, 200], [350, 200]);
        await touch('touchEnd');
        const large = await look();
        ok(large.gap > moved.gap * 1.6, `two fingers apart: larger (${moved.gap} → ${large.gap})`);
        await page.tap('[data-mz="out"]');
        ok((await look()).gap < large.gap * 0.8, 'the − button: smaller');
        await page.tap('[data-mz="me"]');
        near((await look()).x, 306, 'back to the party');
        // A fight puts it away.
        await page.evaluate(() => {
          R.gobs[0].aggro = true;
          miniDraw();
        });
        ok(await page.isHidden('#rmini'), 'put away when a fight begins');
      }),
  'a battle that ends with the map open shows its report': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await page.evaluate(() => (SET.t3d = false)); // (nor the town in 3D on the way)
      await newGame(page);
      await page.evaluate(() => {
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        raidHud();
      });
      // (At once: an ambush in between would put the map away by itself.)
      const open = await page.evaluate(() => {
        byId('rmapb').click();
        const was = miniIsOpen();
        raidFinish(false);
        return was;
      });
      ok(open, 'the map was open');
      ok(await page.isHidden('#rmini'), 'the map is put away');
      await page.tap('#rdone');
      // The report can be answered.
      await page.waitForFunction(() => !R);
    }),
};
