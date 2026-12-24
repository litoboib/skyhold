// The trial of a much bigger land in 3D (js/bigland3d.js): it opens only when asked for, its pieces
// are ready before the party comes to them, and its graphics memory stays the same however far they
// walk. (The built game has no such land: tests/dev.test.js.)
const { withPage, newGame, wait3d, shows, ok, eq } = require('./lib');
const PHONE = { viewport: { width: 640, height: 360 }, touch: true, seed: 'bigland' };
const source = fn => () => (process.env.TEST_DIST ? undefined : fn());

// The trial, opened over a town in 3D, with the pictures asked for by the test one by one.
async function opened(page) {
  await newGame(page, 4);
  await page.evaluate(() => {
    SET.town = 'walk';
    UI.busy = false;
    draw();
  });
  await wait3d(page);
  await page.evaluate(async () => {
    (await import('/js/bigland3d.js')).openBigLand(1);
    cancelAnimationFrame(R.raf);
    R.speed = 0;
    d3Draw();
  });
}

// The camera alone, 30 pictures a second: up the land and across it, corner to corner.
async function pace(page, w, h, far) {
  const r = await page.evaluate(
    async ([w, h, far]) => {
      const { FAR } = await import('/js/bigland3d.js');
      if (far) {
        FAR.on = true;
        let now = performance.now();
        performance.now = () => (now += 5);
      }
      const { step, stats } = D3.land,
        at = { x: 67, z: 168 },
        pace = (2 * 85) / 40 / 30,
        first = stats.painted;
      step(at, w, h);
      const was0 = stats.late,
        where = [];
      let most = 0;
      for (const [x, z] of [
        [67, 5],
        [130, 5],
        [5, 165],
      ])
        while (Math.hypot(x - at.x, z - at.z) > pace) {
          const d = Math.hypot(x - at.x, z - at.z),
            was = stats.painted + stats.stood;
          at.x += ((x - at.x) / d) * pace;
          at.z += ((z - at.z) / d) * pace;
          step(at, w, h);
          if (stats.late > was0 + where.length) where.push([Math.round(at.x), Math.round(at.z)]);
          most = Math.max(most, stats.painted + stats.stood - was);
        }
      return { late: where, most, made: stats.painted - first, back: CAM3.back };
    },
    [w, h, far],
  );
  eq(r.back > 1.2, far, 'the camera drawn back');
  ok(r.made > 100, `only ${r.made} pieces were made`);
  eq(r.late, [], 'pieces that were not ready in time');
  eq(r.most, 1, 'the most work done in one picture');
}

module.exports = {
  'the address opens the trial, and leaves the saved town alone': source(() =>
    withPage(PHONE, async page => {
      await newGame(page, 2);
      const was = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      ok(was && !(await page.evaluate(() => !!R)), 'no trial unless asked for');
      await page.goto(page.url().split('?')[0] + '?land=big&seed=2');
      await shows(page, () => R && R.map.land && D3 && D3.land, 'the trial opens');
      eq(await page.evaluate(() => R.map.land.seed), 2, 'the seed asked for');
      // (the town itself was saved once more as its page closed, with a later time of day)
      const [before, after] = await page.evaluate(() => {
        const was = localStorage.getItem('skyhold');
        save();
        return [was, localStorage.getItem('skyhold')];
      });
      ok(after === before, 'saving writes nothing during the trial');
      eq(JSON.parse(after).champs, JSON.parse(was).champs, 'the champions in the saved town');
    }),
  ),
  'every piece is ready before it is on the screen, at twice a walking pace, near or far': source(
    async () => {
      for (const far of [false, true])
        for (const [w, h] of [
          [640, 360],
          [844, 390],
        ])
          await withPage({ ...PHONE, viewport: { width: w, height: h } }, async page => {
            await opened(page);
            await pace(page, w, h, far);
          });
    },
  ),
  'the camera draws back only when switched on, and comes in again for a fight': source(() =>
    withPage(PHONE, async page => {
      await opened(page);
      const r = await page.evaluate(async () => {
        const { FAR } = await import('/js/bigland3d.js'),
          at = { x: 67, z: 168 };
        // Its own clock, so that the machine's speed does not matter.
        let now = performance.now();
        performance.now = () => now;
        const wait = secs => {
          for (let i = 0; i < secs * 30; i++) {
            now += 1000 / 30;
            D3.land.step(at, 640, 360);
          }
          return CAM3.back;
        };
        const out = [wait(8)];
        document.querySelector('#landfar').click();
        out.push(wait(8));
        const g = R.gobs.find(o => !o.thief),
          was = { x: g.x, y: g.y };
        Object.assign(g, { x: R.lead.x + 60, y: R.lead.y, aggro: true });
        out.push(wait(1));
        Object.assign(g, was, { aggro: false });
        out.push(wait(1), wait(8));
        raidFinish(false, true);
        document.querySelector('#rdone').click();
        out.push(CAM3.back);
        return [out, 1 + FAR.by];
      });
      const far = r[1];
      eq(r[0], [1, far, 1, 1, far, 1], 'off, on, in a fight, just after, calm, back in town');
    }),
  ),
  'names on its map run over neither one another nor the title and buttons': source(async () => {
    for (const viewport of [
      { width: 640, height: 360 },
      { width: 844, height: 390 },
    ])
      await withPage({ ...PHONE, viewport }, async page => {
        await opened(page);
        const r = await page.evaluate(() => {
          R.fog.seen.fill(1);
          R.units.forEach((u, i) => Object.assign(u, { x: 2700 + i * 20, y: 3450 }));
          const said = [],
            fill = CanvasRenderingContext2D.prototype.fillText,
            cv = document.querySelector('#rmcv');
          CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
            if (this.canvas === cv) {
              const half = this.measureText(text).width / 2;
              said.push([x - half, y - 12, x + half, y + 3, text]);
            }
            return fill.apply(this, arguments);
          };
          miniToggle(true);
          const c = cv.getBoundingClientRect(),
            fixed = [...document.querySelectorAll('#rmini h3, #rmini button')].map(e => {
              const b = e.getBoundingClientRect();
              return [
                b.left - c.left,
                b.top - c.top,
                b.right - c.left,
                b.bottom - c.top,
                'the frame',
              ];
            }),
            bad = [],
            count = [];
          let whole = '';
          for (const press of ['me', ...Array(7).fill('out'), ...Array(8).fill('in')]) {
            document.querySelector(`#rmini [data-mz="${press}"]`).click();
            said.length = 0;
            miniDraw();
            count.push(said.length);
            if (count.length === 8) whole = said.map(o => o[4]).join(', ');
            said.forEach((a, i) =>
              [...said.slice(i + 1), ...fixed].forEach(o => {
                if (a[0] < o[2] && a[2] > o[0] && a[1] < o[3] && a[3] > o[1])
                  bad.push(a[4] + ' over ' + o[4]);
              }),
            );
          }
          return { bad, count, whole };
        });
        eq(r.bad, [], 'names that touch');
        ok(Math.min(...r.count) > 0 && Math.max(...r.count) > 3, 'names shown: ' + r.count);
        eq(r.count[7], 3, 'the great places on the whole map: ' + r.whole);
      });
  }),
  'its graphics memory stays the same however far the party goes': source(() =>
    withPage(PHONE, async page => {
      await opened(page);
      // To every place in the land, there and back: what has been seen once must cost nothing more.
      const tour = () =>
        page.evaluate(async () => {
          const { landRest } = await import('/js/biglandway.js');
          for (const s of R.map.land.sites) {
            R.units.forEach((u, i) => Object.assign(u, { x: s.x + i * 20, y: s.y + 60 }));
            landRest(R);
            D3.look = null;
            d3Draw();
          }
          const { geometries, textures } = T3.ren.info.memory;
          return { geometries, textures, calls: T3.ren.info.render.calls };
        });
      await tour();
      const was = await tour(),
        now = await tour();
      for (const k of ['geometries', 'textures'])
        ok(now[k] - was[k] <= 1, `${k}: ${was[k]}, then ${now[k]}`);
      // Closed, all that was the land's own is given back.
      const left = await page.evaluate(() => {
        raidFinish(false, true);
        document.querySelector('#rdone').click();
        return { d3: !!D3, geometries: T3.ren.info.memory.geometries };
      });
      ok(!left.d3 && left.geometries < now.geometries, JSON.stringify([left, now]));
    }),
  ),
};
