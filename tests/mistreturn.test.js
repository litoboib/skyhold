const { withPage, newGame, eq } = require('./lib');
module.exports = {
  'Food is mandatory, a recovered journey preserves deaths, threat and loot and never charges twice':
    () =>
      withPage({ seed: 'return', viewport: { width: 844, height: 390 } }, async page => {
        await newGame(page, 0);
        const a = await page.evaluate(() => {
          S.res.food = 0;
          fight(1, true);
          if (R) throw Error('left without food');
          S.res.food = 40;
          S.res.wood = 6;
          S.manaCrystals = 100;
          act('watchtower');
          fight(1, true);
          R.speed = 0;
          const n = R.units.length;
          R.t = 25;
          raidStep(0.01);
          R.gobs[0].threat.set(R.lead, 555);
          R.mist.crystals = 10;
          R.mist.gear.push(newItem(1));
          const u = R.units.at(-1);
          if (n > 1) {
            u.dead = true;
            u.hp = 0;
          }
          if (!save()) throw Error('save failed');
          return [
            n,
            S.res.food,
            R.mist.rations,
            S.watchtower,
            S.manaCrystals,
            S.res.wood,
            S.stash.length,
          ];
        });
        const [n, , , , , , items] = a;
        // Seven days of food each, and nothing eaten yet.
        eq(a, [n, 40 - 7 * n, 7 * n, true, 0, 0, items], 'food');
        // The trip carries on by itself, with the player in the lobby. (A slow, busy machine can
        // take most of a minute to start.)
        // It plays on in real time, so how far they are when the test looks depends on the machine:
        // what the save held is read the moment it is loaded, and what comes home is compared with
        // what they carry at the end (a monster beaten meanwhile may have left something). They
        // are given health for the wait, so nobody else falls in it.
        await page.addInitScript(() => {
          const look = setInterval(() => {
            const r = window.trip?.();
            if (!r) return;
            clearInterval(look);
            window.kept = [r.mist.crystals, r.mist.gear.length];
            for (const u of r.units) if (!u.dead) u.hp = u.max = 1e6;
          }, 0);
        });
        await page.reload({ timeout: 60000 });
        await page.waitForFunction(() => window.kept, {}, { timeout: 60000 });
        const [resumed, home] = await page.evaluate(() => {
          const inTown = !R && !UI.busy;
          tripLook();
          R.speed = 0;
          const state = [
            inTown,
            R.t >= 25.01 && R.t < 1500,
            R.gobs[0].threat.get(R.units[0]) >= 555,
            S.res.food,
            R.mist.rations,
            R.units.at(-1).dead,
            R.units[0].c === S.champs[0],
          ];
          for (const u of R.units) if (!u.dead) u.hp = u.max = 1e6;
          // (One time in four, some of what the fallen wore is found as the trip ends,
          // js/burial.js: that is the dice's, and how far they have rolled by then depends on how
          // long the game took to open. What the party found is what must come home.)
          const theirs = new Set(R.units.filter(u => u.dead).flatMap(u => worn(u.c))),
            carried = [R.mist.crystals, R.mist.gear.length];
          R.t = R.mist.duration;
          raidStep(0.01);
          const purses = allC().reduce((n, c) => n + (c.life?.coin || 0), 0);
          return [
            [
              ...state,
              window.kept,
              S.manaCrystals + S.portal.held + purses - carried[0],
              S.stash.filter(it => !theirs.has(it)).length - carried[1],
              !!S.mistRun,
              S.champs.length,
            ],
            S.stash.length,
          ];
        });
        eq(
          resumed,
          [
            true,
            true,
            true,
            40 - 7 * n,
            7 * n,
            n > 1,
            true,
            [10, 1],
            0,
            items,
            false,
            1 === n ? 1 : n - 1,
          ],
          'resume',
        );
        await page.reload({ timeout: 60000 });
        eq(
          await page.evaluate(() => [
            S.manaCrystals + S.portal.held + allC().reduce((n, c) => n + (c.life?.coin || 0), 0),
            S.stash.length,
            !!R,
          ]),
          [10, home, false],
          'once',
        );
      }),
};
