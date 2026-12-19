const { withPage, eq, ok, started } = require('./lib');
module.exports = {
  'street conversations and a shared meal persist across visits': () =>
    withPage({ seed: 'daily', viewport: { width: 360, height: 640 } }, async page => {
      const name = await page.evaluate(() => {
        SET.town = 'walk';
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.champs.forEach(c => (c.idle = { k: 'wander', h: 3 }));
        byId('town').click();
        const m = TW.men[1];
        m.x = TW.you.x + 32;
        m.y = TW.you.y;
        m.c.hap = 40;
        twTap(m.x, m.y);
        return m.c.name;
      });
      const click = k => page.locator('[data-ta="' + k + '"]').click({ timeout: 5000 });
      await click('chat');
      await click('plans');
      await click('feel');
      const before = await page.evaluate(() => [
        S.res.food,
        TW.sel.m.c.hap,
        relV(TW.you.c.name, TW.sel.m.c.name),
      ]);
      await click('meal');
      const result = await page.evaluate(() => {
        const m = TW.sel.m;
        conversation({ sel: { m }, you: TW.you }, 'meal', 'ia');
        return [S.res.food, m.c.hap, relV(TW.you.c.name, m.c.name)];
      });
      eq(result, [before[0] - 2, before[1] + 5, before[2] + 2], 'meal paid once across scenes');
      await click('bye');
      await page.reload();
      await started(page);
      ok(await page.evaluate(n => !!S.champs.find(c => c.name === n).mealDay, name), 'saved day');
    }),
};
