const { withPage, eq, ok, started, inStreets } = require('./lib');
// A new town with everyone out for a stroll, in Stonebridge's streets.
async function streets(page) {
  await page.evaluate(() => {
    SET.town = 'walk';
    SET.anim = false;
    // (What is said counts here, not the picture. A press waits for some ten pictures, and without a
    // graphics chip, on a busy machine, each in full takes over a second.)
    SET.gfx = 'low';
    gfxApply();
    S.heroAsked = true;
    summon();
    S.champs.forEach(c => (c.idle = { k: 'wander', h: 3 }));
    byId('town').click();
  });
  await inStreets(page);
}
module.exports = {
  'street conversations and a shared meal persist across visits': () =>
    withPage({ seed: 'daily', viewport: { width: 640, height: 360 } }, async page => {
      await streets(page);
      // Someone stands a little way off on the open square; a tap on them walks up to them.
      await page.evaluate(() => {
        sqStand(-7, 11);
        SQ.look.set(SQ.x, 0, SQ.z);
        const m = TW.men[1];
        TW.men = [TW.you, m];
        Object.assign(m, { x: -4.5, z: 11, path: [], wait: 1e9, phase: TW.phase, r: 'wander' });
        m.c.hap = 40;
      });
      // Until they stand still on the screen (the camera has settled on you).
      await page.waitForFunction(() => {
        const w = /** @type {any} */ (window),
          s = SQF.shown.find(s => s.m === TW.men[1]),
          at = s ? Math.round(s.x) + ',' + Math.round(s.y) : '';
        w.still = at && at === w.lastAt ? (w.still || 0) + 1 : 0;
        w.lastAt = at;
        return w.still >= 5;
      });
      const [name, x, y] = await page.evaluate(() => {
        const s = SQF.shown.find(s => s.m === TW.men[1]),
          r = SQ.host.getBoundingClientRect();
        return [s.m.c.name, r.left + (s.x + s.foot.x) / 2, r.top + (s.y + s.foot.y) / 2];
      });
      await page.mouse.click(x, y);
      eq(await page.evaluate(() => TW.sel?.m?.c.name), name, 'the tap picked them');
      const click = k => page.locator('[data-ta="' + k + '"]').click();
      await click('chat');
      ok(
        await page.evaluate(() => Math.hypot(SQ.x - TW.sel.m.x, SQ.z - TW.sel.m.z) < 1.4),
        'walked up to them first',
      );
      await click('plans');
      await click('feel');
      // (The town's next hour changes moods and food by itself: a whole one is left until then.)
      const before = await page.evaluate(() => {
        S.hapT = worldNow();
        return [S.res.food, TW.sel.m.c.hap, relV(TW.you.c.name, TW.sel.m.c.name)];
      });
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

module.exports['a full town day sends strollers about while patrols stay on duty'] = () =>
  withPage({ seed: 'town-day' }, async page => {
    await streets(page);
    const day = await page.evaluate(() => {
      cancelAnimationFrame(TW.raf);
      const guard = S.champs.at(-1);
      S.champs.pop();
      S.bench.push(guard);
      S.def.guards.push({ n: guard.name, pat: true });
      TW.men = [TW.you];
      folkPeople();
      const walker = TW.men.find(m => m.r === 'wander'),
        patrol = TW.men.find(m => m.c === guard);
      TW.men = [TW.you, walker, patrol];
      const at = h => {
        setWorld(new Date(2026, 5, 12, h).getTime());
        TW.second = -1; // read the hour again now
        // (one way is worked out a step, so two people setting off take a few)
        for (let i = 0; i < 4; i++) folkStep(0.05);
      };
      const arrive = m => {
        for (let i = 0; i < 3000 && m.path.length; i++) folkStep(0.05);
        return [m.x, m.z];
      };
      walker.wait = patrol.wait = 0;
      patrol.stop = undefined;
      Object.assign(walker, { x: 0, z: 11 });
      Object.assign(patrol, { x: 0, z: 11 });
      at(5);
      const dawn = arrive(walker),
        stops = [arrive(patrol)];
      for (let i = 0; i < 2; i++) {
        patrol.wait = 0;
        for (let j = 0; j < 4 && !patrol.path.length; j++) folkStep(0.05);
        stops.push(arrive(patrol));
      }
      at(7);
      // The first daytime errand is now shopping. Let the shopper finish
      // browsing and set out for training without advancing the town clock.
      const market = arrive(walker),
        counter = walker.stall?.door;
      for (let i = 0; i < 200 && !walker.path.length; i++) folkStep(0.05);
      const morning = arrive(walker);
      at(18);
      const dusk = arrive(walker);
      at(20);
      const night = arrive(walker);
      TW.sel = { m: walker };
      at(5);
      const held = arrive(walker);
      conversation(TW, 'bye', 'ta');
      for (let i = 0; i < 4; i++) folkStep(0.05);
      const resumed = arrive(walker);
      return {
        market,
        counter,
        went: { dawn, morning, dusk, night, resumed },
        held,
        stops,
        doors: Object.fromEntries(['guard', 'chamber', 'lodge', 'wild'].map(k => [k, folkDoor(k)])),
      };
    });
    const near = (a, b, far) => Math.hypot(a[0] - b[0], a[1] - b[1]) < far;
    ok(day.counter && near(day.market, day.counter, 0.1), 'visited the market before training');
    for (const [when, where] of [
      ['dawn', 'guard'],
      ['morning', 'chamber'],
      ['dusk', 'lodge'],
      ['night', 'lodge'],
      ['resumed', 'guard'],
    ])
      ok(near(day.went[when], day.doors[where], 2.2), when + ' ' + JSON.stringify(day));
    eq(day.held, day.went.night, 'waiting for goodbye');
    ok(near(day.stops[0], day.doors.guard, 1), 'patrol at the Town Hall');
    ok(Math.hypot(...day.stops[1]) < 12, 'patrol across the square');
    ok(near(day.stops[2], day.doors.wild, 1), 'patrol at the Explorers’ Guild');
  });

module.exports['without 3D the map offers the same talk with whoever is strolling'] = () =>
  withPage({ seed: 'map-talk', viewport: { width: 640, height: 360 } }, async page => {
    await page.evaluate(() => {
      SET.t3d = false;
      S.heroAsked = true;
      summon();
      summonOne();
      S.bench[0].idle = { k: 'wander', h: 3 };
      S.bench[0].hap = 40;
      byId('town').click();
      UI.msel = 'w:' + S.bench[0].name;
      draw();
    });
    const click = k => page.locator('[data-mt="' + k + '"]').click();
    await click('chat');
    // (with a whole hour until the town eats by itself)
    const food = await page.evaluate(() => ((S.hapT = worldNow()), S.res.food));
    await click('meal');
    eq(await page.evaluate(() => [S.res.food, !!S.bench[0].mealDay]), [food - 2, true], 'shared');
    await click('bye');
    ok(await page.locator('[data-mt="chat"]').isVisible(), 'said goodbye');
  });

module.exports['shared food resets at local midnight without overdrawing the pantry'] = () =>
  withPage({ seed: 'supper' }, async page => {
    await page.evaluate(() => {
      setWorld(new Date(2026, 5, 12, 23, 59).getTime());
      SET.t3d = false;
      S.heroAsked = true;
      summon();
      S.res.food = 3;
      const [a, b] = S.champs;
      // (the town's clock runs on while the champions are summoned: on a slow machine past midnight)
      setWorld(new Date(2026, 5, 12, 23, 59).getTime());
      conversation({ you: { c: a }, sel: { m: { c: b } } }, 'meal', 'ia');
    });
    await page.evaluate(() => setWorld(new Date(2026, 5, 13, 0, 1).getTime()));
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
