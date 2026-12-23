const { withPage, newGame, eq, ok } = require('./lib');
module.exports = {
  'Pack for a trip, sleep a night in camp and be pulled home on the seventh day': () =>
    withPage({ seed: 'snow', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.tab = 'town';
        UI.msel = 'portal';
        UI.sel = 1;
        S.res.wood = 5;
        S.res.food = 40;
        S.manaCrystals = 50;
        draw();
      });
      // One day's food less than the trip needs, two camp kits and a lantern.
      for (const action of ['pack-fed-', 'pack-kits2', 'pack-light'])
        await page.click('[data-act="' + action + '"]', { timeout: 30000 });
      const start = await page.evaluate(() => {
        // Set out and stop the clock at once, so the party has met nobody yet.
        /** @type {HTMLElement} */ (document.querySelector('[data-act="mist"]')).click();
        const n = R.units.length;
        const m = R.mist;
        const boss = R.gobs[m.bossIndex];
        const y = boss.y;
        R.speed = 1;
        byItself(R, false);
        m.fatigue = 80;
        m.rollAt = 1e9; // no ambush tonight
        for (const g of R.gobs) if (!g.boss) g.y = 300;
        const supplies = [m.duration, m.lantern, S.res.wood, S.manaCrystals, m.rations === 6 * n];
        raidCamp();
        const night = (m.sleepUntil - R.t) / m.hour;
        for (let i = 0; i < 40; i++) raidStep(0.05);
        const patrol = boss.y !== y;
        while (m.sleepUntil && R.t < 10 * m.hour) raidStep(0.25);
        R.speed = 0;
        return [
          ...supplies,
          S.res.food === 40 - 6 * n,
          night,
          Math.round(R.t / m.hour),
          m.kits,
          m.fatigue < 1,
          patrol,
        ];
      });
      eq(start, [25200, true, 1, 0, true, true, 8, 8, 1, true, true], 'camp');
      const result = await page.evaluate(() => {
        const m = R.mist;
        for (const u of R.units) u.hp = u.max = 1e6;
        // Night falls after twelve hours. A lantern keeps the hunters to one.
        R.t = 15 * m.hour;
        m.hunt = R.t;
        raidStep(0.05);
        const night = m.night && R.gobs.filter(g => g.aggro).length === 1;
        R.t = 25 * m.hour;
        raidStep(0.05);
        const daylight = !m.night && !R.over;
        R.t = 167.99 * m.hour;
        raidStep(0.05);
        const lastDay = !R.over && m.rations === 0 && R.units.every(u => u.unfed);
        R.t = 168 * m.hour;
        raidStep(0.05);
        return [night, daylight, lastDay, R.over, R.won, S.unlocked];
      });
      eq(result, [true, true, true, true, true, 1], 'night hunt and recall');
      ok(await page.locator('#rres').isVisible(), 'the report shows in the field');
    }),
};
