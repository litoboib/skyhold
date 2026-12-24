const { withPage, newGame, wait3d, drawn, eq, ok } = require('./lib');
module.exports = {
  'The Explorers’ Guild sends a party out for seven days, and rewards only those who come home':
    () =>
      withPage({ seed: 'mist', viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page, 0);
        await page.evaluate(() => {
          SET.town = 'map';
          act('openwild');
        });
        await page.click('[data-act="mist"]', { timeout: 30000 });
        const result = await page.evaluate(() => {
          R.speed = 0;
          const old = S.res.wood,
            names = R.units.map(u => u.name);
          const g = R.gobs[0];
          // Each chief carries more than anyone else; what the others carry is a matter of luck.
          const carried = chief => R.gobs.filter(x => !!x.boss === chief).map(x => x.crystals),
            scaling = Math.min(...carried(true)) > Math.max(...carried(false));
          g.crystals = 7; // (most monsters carry none)
          raidHurtGob(g, 1e6, R.lead, '');
          Object.assign(R.lead, { x: R.map.chests[0].x, y: R.map.chests[0].y });
          raidStep(0.05);
          const pending = R.mist.wood > 0 && S.res.wood === old && !S.manaCrystals;
          // Isolate the clock and reward accounting from party balance.
          for (const u of R.units) u.hp = u.max = 1e6;
          for (let i = 0; i < 1900; i++) raidStep(0.05);
          const pastNinety = R.t > 90 && !R.over;
          R.t = R.mist.duration - 0.08;
          raidStep(0.05);
          const running = !R.over;
          raidStep(0.05);
          return [
            scaling,
            pending,
            R.mist.duration,
            pastNinety,
            running,
            R.over,
            R.won,
            // A third of the crystals for the party, in equal shares; of the rest, half for the portal.
            S.tripReport.share === Math.floor(R.mist.crystals / 3 / names.length) &&
              names.every(n => purse(allC().find(c => c.name === n)) === S.tripReport.share),
            S.manaCrystals + S.portal.held + names.length * S.tripReport.share ===
              R.mist.crystals &&
              [0, 1].includes(S.manaCrystals - S.portal.held) &&
              R.mist.crystals >= 7,
            S.res.wood - old === R.mist.wood && R.mist.wood >= 3,
            S.unlocked,
            names.every(n => allC().find(c => c.name === n).restUntil > worldNow() + 29.9 * 864e5),
            !!S.trip || !!S.mistRun,
          ];
        });
        // Seven game days of an hour each.
        eq(
          result,
          [true, true, 25200, true, true, true, true, true, true, true, 1, true, false],
          'recall',
        );
      }),
  'There is no leaving early, and a party that dies out there brings nothing home': () =>
    withPage({ seed: 'lost', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      const names = await page.evaluate(() => {
        fight(1, true);
        R.mist.stone = 14;
        R.mist.crystals = 20;
        return R.units.map(u => u.name);
      });
      // The button that leaves a dungeon only goes back to the town here.
      await page.click('#rret');
      eq(
        await page.evaluate(() => [R, UI.busy, trip().mist.stone >= 14, S.trip.team, S.res.stone]),
        [null, false, true, names, 0],
        'the party stays out',
      );
      const lost = await page.evaluate(() => {
        tripLook();
        for (const u of R.units) raidHurtUnit(u, 1e9, R.gobs[0], '');
        raidStep(0.05);
        return [
          R.over,
          R.won,
          S.res.stone,
          S.manaCrystals || 0,
          S.unlocked,
          allC().length,
          S.fallen.map(f => f.n).sort(),
          !!S.trip || !!S.mistRun,
        ];
      });
      eq(lost, [true, false, 0, 0, 1, 0, [...names].sort(), false], 'all lost');
    }),
  'A trip lands at a chance spot outside the wall, never within sight of a pack': () =>
    withPage({ seed: 'gates' }, async page => {
      await newGame(page, 0);
      const land = await page.evaluate(() => {
        const out = [];
        for (let i = 0; i < 18; i++) {
          S.res.food = 99;
          fight(1, true);
          const lead = R.units[0],
            at = R.map.start;
          out.push({
            x: Math.round(at.x),
            outside: at.y > R.map.h - 100 && Math.hypot(lead.x - at.x, lead.y - at.y) < 120,
            clear: R.gobs.every(
              g => !g.aggro && Math.hypot(g.hx - at.x, g.hy - at.y) > RAID.aggroR,
            ),
          });
          raidFinish(true);
          raidClose();
          for (const c of allC()) delete c.restUntil;
        }
        return out;
      });
      ok(
        land.every(l => l.outside && l.clear),
        'by the wall and out of sight: ' + JSON.stringify(land),
      );
      ok(new Set(land.map(l => l.x)).size > 12, 'a different spot each time');
    }),
  'In 3D the fallen lie on the ground, not over it or sunk in it, and stand again when they return':
    () =>
      withPage({ seed: 'mist', viewport: { width: 844, height: 390 }, touch: true }, async page => {
        await newGame(page, 1);
        await wait3d(page);
        await page.evaluate(() => {
          fight(1, true);
          R.speed = 0;
        });
        await page.waitForFunction(() => !!D3, null, { timeout: 60000 });
        // A glacier sentry (a figure with a skeleton) and a rime wolf, beside the leader.
        await page.evaluate(() => {
          R.fog.vis.fill(1);
          window.pair = ['glacier_sentry', 'rime_wolf'].map(k => R.gobs.find(g => g.k === k));
          window.pair.forEach((g, i) => {
            Object.assign(g, { x: R.lead.x + 60 + i * 40, y: R.lead.y, spawnAt: 0, dead: true });
          });
        });
        // How high the lowest and the highest point of each is.
        const heights = () =>
          page.evaluate(() =>
            window.pair.map(g => {
              const f = D3.figs.get(g),
                v = new THREE.Vector3(),
                ys = [];
              // (the battle stands still: play the figure's own movement to its end)
              f.mixer?.update(2);
              f.g.updateMatrixWorld(true);
              f.g.traverse(m => {
                if (!m.isMesh) return;
                for (let i = 0; i < m.geometry.attributes.position.count; i++)
                  ys.push(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y);
              });
              return [Math.min(...ys), Math.max(...ys)];
            }),
          );
        await drawn(page, 12); // (a wolf takes up to 6 frames to fall over)
        for (const [low, high] of await heights())
          ok(Math.abs(low) < 0.05 && high > 0.2 && high < 0.6, `lying: ${low} to ${high}`);
        await page.evaluate(() => window.pair.forEach(g => (g.dead = false)));
        await drawn(page, 3);
        for (const [low, high] of await heights())
          ok(Math.abs(low) < 0.1 && high > 0.7, `standing: ${low} to ${high}`);
      }),
};
