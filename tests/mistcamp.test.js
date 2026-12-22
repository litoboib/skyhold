const { withPage, newGame, eq, ok } = require('./lib');
module.exports = {
  'Pack for the Frozen Reach, sleep and survive past the short recall': () =>
    withPage({ seed: 'snow', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.tab = 'town';
        UI.msel = 'portal';
        UI.sel = 1;
        S.res.wood = 5;
        S.res.food = 40;
        S.manaCrystals = 2;
        draw();
      });
      for (const action of ['pack-frost', 'pack-long', 'pack-kits2', 'pack-light', 'mist'])
        await page.click('[data-act="' + action + '"]', { timeout: 30000 });
      const start = await page.evaluate(() => {
        const n = R.units.length;
        const m = R.mist;
        const boss = R.gobs[m.bossIndex];
        const y = boss.y;
        R.speed = 1;
        m.fatigue = 80;
        for (const g of R.gobs) if (!g.boss) g.y = 300;
        raidCamp();
        const sleeping = !!m.sleepUntil;
        for (let i = 0; i < 83; i++) raidStep(0.05);
        R.speed = 0;
        return [
          m.region,
          m.duration,
          m.kits,
          m.lantern,
          S.res.wood,
          S.manaCrystals,
          S.res.food === 40 - 7 * n,
          sleeping,
          m.fatigue < 20,
          boss.y > y,
          R.mon,
        ];
      });
      eq(start, ['frost', 180, 1, true, 1, 0, true, true, true, true, 'Frostborn'], 'camp');
      const result = await page.evaluate(() => {
        R.t = 49.99;
        R.mist.hunt = 50;
        raidStep(0.05);
        const night = R.mist.night && R.gobs.filter(g => g.aggro).length === 1;
        R.t = 90;
        raidStep(0.05);
        const daylight = !R.mist.night && !R.over;
        R.t = 180;
        raidStep(0.05);
        return night && daylight && R.over && R.won && R.mist.rations === 0 && S.unlocked === 1;
      });
      ok(result, 'night hunt and longer recall');
    }),
};
