// What the player decides for their champions, by touch on a small sideways phone: who is in the party,
// who guards, works and cooks, a mage's new element, and mending the Inn. Each is saved at once.
const { withPage, newGame, reloadWith, eq, ok } = require('./lib');
const phone = { seed: 'decide', viewport: { width: 640, height: 360 }, touch: true };

// A town of three and four more, on the map (the walk through town is another file's).
const town = fn => () =>
  withPage(phone, async page => {
    await newGame(page, 4);
    await page.evaluate(() => {
      SET.town = 'map';
      SET.t3d = false;
      saveSet();
      S.manaCrystals = 1000;
      for (const k in S.res) S.res[k] = 500;
      save();
    });
    await fn(page, {
      show: ui => page.evaluate(ui => (Object.assign(UI, { view: 'game' }, ui), draw()), ui),
      kept: () => page.evaluate(() => JSON.parse(localStorage.getItem('skyhold'))),
      said: (key, parts) => page.evaluate(([key, parts]) => t(key, parts), [key, parts]),
    });
  });

module.exports = {
  'a champion of the reserve takes another’s place in the party, and an empty place is filled':
    town(async (page, { show, kept }) => {
      const names = s => [s.champs.map(c => c.name), s.bench.map(c => c.name)],
        [party, reserve] = names(await kept()),
        shown = () => page.evaluate(() => allUnits()[UI.usel].c.name);
      // From the party's side: choose who leaves, then who comes.
      await show({ tab: 'units', usel: 1, ugrid: false, usw: false });
      await page.tap('#sw');
      // (Another of the party is no answer: it only shows them, and the swap is called off.)
      await page.tap('#units [data-u="2"]');
      eq([await shown(), names(await kept())], [party[2], [party, reserve]], 'nothing changed');
      await show({ usel: 1 });
      await page.tap('#sw');
      await page.tap(`#units [data-u="${party.length + 2}"]`);
      const swapped = [party.with(1, reserve[2]), reserve.with(2, party[1])];
      eq(names(await kept()), swapped, 'they changed places, and nobody else did');
      eq(await shown(), party[1], 'the same champion is still shown');
      // From the reserve's side, back again.
      await page.tap('#sw');
      await page.tap('#units [data-u="1"]');
      eq([names(await kept()), await shown()], [[party, reserve], party[1]], 'and back');
      // With a place free, one tap is enough.
      await page.evaluate(() => {
        S.bench.push(...S.champs.splice(2, 1));
        save();
      });
      await show({ usel: 2 });
      await page.tap('#sw');
      eq(
        names(await kept()),
        [
          [party[0], party[1], reserve[0]],
          [...reserve.slice(1), party[2]],
        ],
        'added to the party',
      );
    }),

  'a guard is posted, sent on patrol and relieved, a worker stopped, a chef sent home': town(
    async (page, { show, kept, said }) => {
      const [guard, hand, chef] = await page.evaluate(() => {
          S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [S.bench[1].name] };
          S.lodge.chefs[0] = S.bench[2].name;
          S.def.guards = [];
          save();
          return S.bench.map(c => c.name);
        }),
        says = async (key, name) =>
          ok(
            (await page.textContent('#game')).includes(await said(key, { name })),
            `it does not say ${key}`,
          );
      await show({ tab: 'def', dsel: null, jail: false });
      await page.tap('[data-ds="0"]');
      eq(
        await page.locator(`[data-dh="${hand}"], [data-dh="${chef}"]`).count(),
        0,
        'both are busy',
      );
      await page.tap(`[data-dh="${guard}"]`);
      eq((await kept()).def.guards, [{ n: guard, pat: false }], 'posted, on watch');
      await says('def.posted', guard);
      for (const pat of [true, false]) {
        if (await page.locator('[data-da="mode"]').isHidden()) await page.tap('[data-ds="0"]');
        await page.tap('[data-da="mode"]');
        eq((await kept()).def.guards, [{ n: guard, pat }], 'patrol: ' + pat);
        await says(pat ? 'def.setOut' : 'def.standing', guard);
      }
      await page.tap('[data-da="fire"]');
      eq((await kept()).def.guards, [], 'relieved');
      await says('def.relieved', guard);

      await show({ tab: 'work', wk: 0, wsel: null });
      await page.tap('[data-ws="0"]');
      await page.tap('[data-wa]');
      eq((await kept()).plots[0].w, [], 'no longer at the farm');
      await says('work.stopped', hand);

      await show({ tab: 'lodge', lsel: null });
      await page.tap('[data-cf="0"]');
      await page.tap('[data-la="fire"]');
      eq((await kept()).lodge.chefs[0], null, 'no longer in the kitchen');
      await says('lodge.relieved', chef);
      eq(
        await page.evaluate(() => jobEligible().length === allC().length),
        true,
        'all of them can be given work again',
      );
    },
  ),

  'a mage learns another element for 400 crystals, not the one they have, and not from a poor town':
    town(async (page, { show, kept }) => {
      await page.evaluate(() => {
        const c = S.champs[1];
        Object.assign(c, { role: 'damage', cls: 'Mage', el: 'fire' });
        delete c.legend;
        save();
      });
      const now = async () => {
          const s = await kept();
          return [s.champs[1].el, s.manaCrystals];
        },
        open = () => page.locator('#units [data-el]:not([disabled])').count(),
        all = await page.evaluate(() => Object.keys(ELS).length);
      await show({ tab: 'units', usel: 1, utab: 'combat', ugrid: false });
      eq(await open(), all - 1, 'every element but their own');
      await page.tap('#units [data-el="water"]');
      eq(await now(), ['water', 600], 'paid once');
      await page.evaluate(() => (townPay(201), save(), draw()));
      eq([await open(), await now()], [0, ['water', 399]], 'one crystal short: nothing to tap');
    }),

  'the Inn is mended for the wood and stone it names, and only while the town has them': town(
    async (page, { show, kept }) => {
      const cost = await page.evaluate(() => {
        S.lodge.hp = 10;
        save();
        return repCost(lodgeBase(S.lodge), 10, lodgeMax(S.lodge));
      });
      await page.evaluate(() => (S.res.wood = 0));
      await show({ tab: 'town', msel: 'lodge' });
      ok(await page.isDisabled('[data-act="repair"]'), 'without wood there is nothing to tap');
      await page.evaluate(() => (S.res.wood = 500));
      await show({});
      await page.tap('[data-act="repair"]');
      const s = await kept(),
        paid = Object.fromEntries(Object.keys(cost).map(r => [r, 500 - s.res[r]]));
      eq(paid, cost, 'what it cost');
      eq(s.lodge.hp, await page.evaluate(() => lodgeMax(S.lodge)), 'whole again');
      eq(await page.locator('[data-act="repair"]').count(), 0, 'nothing left to mend');
      await reloadWith(page, JSON.stringify(s));
      eq(await page.evaluate(() => S.lodge.hp === lodgeMax(S.lodge)), true, 'after a reload');
    },
  ),
};
