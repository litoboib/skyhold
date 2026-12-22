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
          S.manaCrystals = 4;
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
        eq(a, [n, 40 - 3 * n, 2 * n, true, 0, 0, items], 'food');
        // Opening a saved trip builds its whole map as the game starts: a slow, busy machine
        // (GitHub's) can take most of a minute, as it can to show the lobby (newGame).
        await page.reload({ timeout: 60000 });
        await page.waitForFunction(() => window.R?.mist, {}, { timeout: 60000 });
        eq(
          await page.evaluate(() => {
            const state = [
              R.speed,
              R.t,
              R.gobs[0].threat.get(R.lead),
              S.res.food,
              R.mist.rations,
              R.units.at(-1).dead,
              R.units[0].c === S.champs[0],
            ];
            R.t = 90;
            raidStep(0.01);
            return [...state, S.manaCrystals, S.stash.length, !!S.mistRun, S.champs.length];
          }),
          [
            0,
            25.01,
            555,
            40 - 3 * n,
            2 * n,
            n > 1,
            true,
            10,
            items + 1,
            false,
            1 === n ? 1 : n - 1,
          ],
          'resume',
        );
        await page.reload({ timeout: 60000 });
        eq(
          await page.evaluate(() => [S.manaCrystals, S.stash.length, !!R]),
          [10, items + 1, false],
          'once',
        );
      }),
};
