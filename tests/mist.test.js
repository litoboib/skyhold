const { withPage, newGame, eq } = require('./lib');
module.exports = {
  'The portal opens a timed run and rewards only survivors': () =>
    withPage({ seed: 'mist', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.tab = 'town';
        UI.msel = 'portal';
        UI.sel = 1;
        draw();
      });
      await page.click('[data-act="mist"]', { timeout: 30000 });
      const result = await page.evaluate(() => {
        R.speed = 0;
        const old = S.res.wood;
        const g = R.gobs[0];
        const scaling = R.gobs.at(-1).crystals > g.crystals;
        raidHurtGob(g, 1e6, R.lead, '');
        Object.assign(R.lead, { x: R.map.chests[0].x, y: R.map.chests[0].y });
        raidStep(0.05);
        const pending = R.mist.wood > 0 && S.res.wood === old && !S.manaCrystals;
        // Isolate the clock and reward accounting from party balance.
        for (const u of R.units) u.hp = u.max = 1e6;
        for (let i = 0; i < 1800 && R.t < 89.91 && !R.over; i++) raidStep(0.05);
        const running = !R.over && R.mist.hunt > 90;
        raidStep(0.05);
        raidStep(0.05);
        return [
          scaling,
          pending,
          running,
          R.over,
          R.won,
          S.manaCrystals === R.mist.crystals && S.manaCrystals >= 1,
          S.res.wood - old,
          S.unlocked,
        ];
      });
      eq(result, [true, true, true, true, true, true, 3, 1], 'recall');
    }),
  'Leaving early forfeits all mist loot': () =>
    withPage(async page => {
      await newGame(page, 0);
      eq(
        await page.evaluate(() => {
          fight(1, true);
          const old = S.res.stone;
          R.mist.stone = 14;
          R.mist.crystals = 20;
          raidFinish(false, true);
          return [S.res.stone - old, S.manaCrystals || 0, S.unlocked];
        }),
        [0, 0, 1],
        'retreat',
      );
    }),
  'A trip never starts within sight of a pack, whichever gate and however packs fall': () =>
    withPage({ seed: 'gates' }, async page => {
      await newGame(page, 0);
      const near = await page.evaluate(() => {
        const out = [];
        for (const region of ['woods', 'frost', 'woods', 'frost', 'woods', 'frost'])
          for (let i = 0; i < 3; i++) {
            S.res.food = 99;
            S.res.wood = 99;
            fight(1, { region, duration: 90, kits: 0, lantern: false });
            R.speed = 0;
            const close = Math.min(
              ...R.gobs
                .filter(g => !g.boss)
                .flatMap(g => R.map.gates.map(q => Math.hypot(g.hx - q.x, g.hy - q.y))),
            );
            out.push(close > RAID.aggroR);
            raidFinish(false, true);
          }
        return out;
      });
      eq(near, Array(18).fill(true), 'no pack within sight of a gate');
    }),
};
