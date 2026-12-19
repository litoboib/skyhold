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
      await click('recall');
      ok(
        await page
          .locator('#tpan')
          .getByText(/Memory 1 of 1/)
          .isVisible(),
        'read first meal memory',
      );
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

module.exports['a full town day reroutes walkers while patrols stay on duty'] = () =>
  withPage({ seed: 'town-day' }, async page => {
    const day = await page.evaluate(() => {
      SET.town = 'walk';
      SET.t3d = false;
      SET.anim = false;
      S.heroAsked = true;
      summon();
      S.champs.forEach(c => (c.idle = { k: 'wander', h: 3 }));
      const guard = S.champs.pop();
      S.bench.push(guard);
      S.def.guards.push({ n: guard.name, pat: true });
      byId('town').click();
      cancelAnimationFrame(TW.raf);
      const walker = TW.men.find(m => m.r === 'wander');
      const patrol = TW.men.find(m => m.c === guard);
      const now = Date.now;
      const at = h => {
        Date.now = () => new Date(2026, 5, 12, h).getTime();
        twStep(0.05);
      };
      const arrive = m => {
        for (let i = 0; i < 1200 && m.path.length; i++) twStep(0.05);
        return [Math.round(m.x), Math.round(m.y)];
      };
      try {
        walker.wait = patrol.wait = 0;
        walker.x = patrol.x = 600;
        walker.y = patrol.y = 600;
        at(5);
        const dawn = arrive(walker);
        const stops = [arrive(patrol)];
        for (let i = 0; i < 2; i++) {
          patrol.wait = 0;
          twStep(0.05);
          stops.push(arrive(patrol));
        }
        at(7);
        const morning = arrive(walker);
        at(18);
        const dusk = arrive(walker);
        at(20);
        const night = arrive(walker);
        TW.sel = { m: walker };
        at(5);
        const held = arrive(walker);
        conversation(TW, 'bye', 'ta');
        twStep(0.05);
        return { dawn, morning, dusk, night, held, resumed: arrive(walker), stops };
      } finally {
        Date.now = now;
      }
    });
    for (const [key, x, y] of [
      ['dawn', 475, 302],
      ['morning', 300, 312],
      ['dusk', 600, 1442],
      ['night', 600, 1442],
      ['resumed', 475, 302],
    ]) {
      ok(Math.hypot(day[key][0] - x, day[key][1] - y) < 80, key + JSON.stringify(day));
    }
    eq(day.held, day.night, 'waiting for goodbye');
    eq(
      day.stops,
      [
        [475, 302],
        [555, 795],
        [1120, 800],
      ],
      'patrol route',
    );
  });

module.exports['shared food resets at local midnight without overdrawing the pantry'] = () =>
  withPage({ seed: 'supper' }, async page => {
    await page.clock.setFixedTime(
      await page.evaluate(() => new Date(2026, 5, 12, 23, 59).getTime()),
    );
    await page.evaluate(() => {
      SET.t3d = false;
      S.heroAsked = true;
      summon();
      S.res.food = 3;
      const [a, b] = S.champs;
      conversation({ you: { c: a }, sel: { m: { c: b } } }, 'meal', 'ia');
    });
    await page.clock.setFixedTime(await page.evaluate(() => new Date(2026, 5, 13, 0, 1).getTime()));
    const meals = await page.evaluate(() => {
      const [a, b] = S.champs;
      const scene = { you: { c: a }, sel: { m: { c: b } } };
      const eat = () => {
        conversation(scene, 'meal', 'ta');
        return [S.res.food, b.mealDay];
      };
      const empty = eat();
      S.res.food += 3;
      return [empty, eat(), eat()];
    });
    eq(
      meals,
      [
        [1, 20260612],
        [2, 20260613],
        [2, 20260613],
      ],
      'daily meal',
    );
  });
