// What two towns played for a month and more by touch turned up in the rules' own words and turns
// (the pages are in tests/townmonth.test.js).
const { withGame, eq } = require('./lib');
const { clock } = require('./days');
/* global tx */
const town = seed => ({ seed });

module.exports = {
  'in a small town everyone falls ill in turn, not the same champion every time': () =>
    withGame(town('month-ill'), async game => {
      await game.found(2);
      const ill = await game.evaluate(() => {
        S.bench = [];
        const at = new Date(worldNow());
        at.setHours(8, 0, 0, 0);
        const n = {};
        for (let d = 0; d < 54; d++) {
          const time = at.getTime() + d * 864e5;
          for (const c of allC()) if (c.life) c.life.illUntil = 0;
          socialHour(time);
          for (const c of allC()) if (c.life?.illUntil > time) n[c.name] = (n[c.name] || 0) + 1;
        }
        return [allC().length, Object.values(n)];
      });
      eq(ill, [3, [3, 3, 3]], 'chills each had in 54 days');
    }),

  'two weapons in town never earn the same name while there is another': () =>
    withGame(town('month-saga'), async game => {
      await game.found(2);
      const titles = await game.evaluate(() => {
        S.bench = [];
        // (Names of the same length: the name was chosen by it alone.)
        ['Aveline', 'Bertram', 'Corwyna'].forEach((n, i) => (allC()[i].name = n));
        for (let i = 0; i < 5; i++)
          runResult(
            true,
            allC().map(c => ({ ...c, hp: 9 })),
            1,
          );
        return allC().map(c => c.eq.main.saga.title);
      });
      eq(new Set(titles).size, 3, 'different names: ' + titles);
    }),

  'a widowed champion grieves for their spouse, and a break nobody died in says so': () =>
    withGame(town('month-words'), async game => {
      await game.found(2);
      const said = await game.evaluate(() => {
        const [a, b, c] = allC();
        relAdd(a.name, b.name, 100);
        relAdd(a.name, c.name, 100);
        S.life = {};
        Object.assign(resident(a), { partner: b.name, married: true });
        Object.assign(resident(b), { partner: a.name, married: true });
        const grief = griefFor(a.name, 1).flat().join(' ');
        S.pop = 1; // (the last resident is never killed)
        return [
          grief.includes('their spouse ' + a.name),
          grief.includes('their best friend ' + a.name),
          breakDamage(1).split('.')[0],
        ];
      });
      eq(said, [true, true, 'No residents were killed'], 'the words');
    }),

  'a party goes to its job first, however far a fight has led it away and whatever lies near': () =>
    withGame(town('month-job'), async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        Object.assign(S.res, { food: 60, wood: 40 });
        startDungeon(1, { fed: 7, contract: 'rescue', region: 'woods' });
        const log = R.mist.log.map(x => x.text).join(' '),
          job = R.mist.contract;
        // Deep in the ice, with nothing alive to fear and wood at their feet.
        R.gobs.length = 0;
        R.lead.x = R.map.w - 100;
        R.lead.y = job.y > R.map.h / 2 ? 100 : R.map.h - 100;
        R.map.chests.push({ x: R.lead.x, y: R.lead.y, open: false, blocked: false });
        return [nextGoal(R).k, /came out in/.test(log), /Steer/.test(log)];
      });
      eq(r, ['job', true, false], 'the goal, and the first line of the trip’s page');
    }),

  'a town whose champions all have the tax is asked nothing, and the news says what was taken':
    () =>
      withGame(town('month-tax'), async game => {
        await game.found(0);
        await game.evaluate(clock);
        const r = await game.evaluate(() => {
          tx.purses(1700); // (thirty nights at the inn are 600 of it)
          let asked = 0;
          for (let h = 0; h < 31 * 24; h++) {
            tx.live(1);
            asked += taxAsk().length;
          }
          const news = ledger().news.filter(n => /tax/.test(n.line)).length;
          return [asked, news, allC().filter(c => c.jail).length, townMoney() + portal().held];
        });
        eq(r, [0, 1, 0, 3000], 'asked, told once, in jail, taken');
      }),

  'what a place’s panel pays for is done by the rules alone: build, raise, mend, the watchtower':
    () =>
      withGame({ seed: 'month-pays' }, async game => {
        await game.found(0);
        const r = await game.evaluate(() => {
          const out = [];
          S.res.wood = S.res.stone = 0;
          out.push(buildOrRaise(0, 'farm'), S.plots[0]); // (nothing to pay with)
          S.res.wood = S.res.stone = 9000;
          S.manaCrystals = 9000;
          const cost = bcost('farm', 0);
          out.push(buildOrRaise(0, 'farm'), S.plots[0].l, 9000 - S.res.wood === (cost.wood || 0));
          out.push(buildOrRaise(0, 'farm'), S.plots[0].l, S.plots[0].hp);
          S.plots[0].hp = 70;
          out.push(buildOrRaise(0, 'farm'), S.plots[0].l); // (mend it first)
          out.push(repairPlot(0), S.plots[0].hp === maxHp(S.plots[0]), repairPlot(5));
          S.lodge.hp = 50;
          out.push(repairLodge(), S.lodge.hp === lodgeMax(S.lodge));
          const wood = S.res.wood;
          out.push(buildWatchtower(), S.watchtower, wood - S.res.wood === TOWER_COST.wood);
          out.push(buildWatchtower()); // (only one)
          return out;
        });
        eq(
          r,
          [
            false,
            null,
            true,
            1,
            true,
            true,
            2,
            140,
            false,
            2,
            true,
            true,
            false,
            true,
            true,
          ].concat([true, true, true, false]),
          'what was done, and what was not',
        );
      }),
};
