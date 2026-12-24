// The Inn Quarter and its six homes (js/homes.js): how the quarter opens, how the player gives
// someone a home and what the town pays, and who keeps it.
const { withGame, eq, ok } = require('./lib');

// A town of n + 3 champions (the hero, two companions and n more) with empty purses and plenty of
// food. These names work inside the game: evening() is 7 o'clock in the evening of day d,
// openUp() opens the quarter, wed(a, b) marries two, who() is who lives in each house.
/* global evening, openUp, wed, who */
const town = (n, fn) =>
  withGame({ seed: 'homes' }, async game => {
    await game.found(n);
    await game.evaluate(() => {
      for (const c of allC()) Object.assign(resident(c), { coin: 0 });
      S.res.food = 5000;
      Object.assign(globalThis, {
        evening: (d = 5, h = 19) => new Date(2026, 5, d, h).getTime(),
        openUp: () => quarterTrip(true, 168),
        wed(a, b) {
          Object.assign(a.life, { partner: b.name, married: true });
          Object.assign(b.life, { partner: a.name, married: true });
        },
        who: () => S.quarter.homes.map(h => h && h.who.join('+')),
      });
    });
    await fn(game);
  });

module.exports = {
  'the quarter opens once, when a party first comes home after all 7 days, saved with the trip':
    () =>
      town(2, async game => {
        const r = await game.evaluate(() => {
          const trips = [],
            saved = () => JSON.parse(localStorage.getItem('skyhold')),
            go = (hours, win) => {
              for (const c of S.champs) delete c.restUntil;
              Object.assign(S.res, { food: 5000, wood: 50 });
              fight(1, { food: 21 });
              R.t = hours * R.mist.hour;
              raidFinish(win);
              const q = saved(),
                page = S.tripReport.notes.filter(n => n === t('homes.page', { n: 6 })).length;
              raidClose();
              trips.push([win, quarterOpen(), !!q.quarter, !q.trip && !q.mistRun, page]);
            };
          go(100, true); // (home early: only the developer panel can)
          go(168, true);
          const news = ledger().news.filter(n => n.line === t('homes.open', { n: 6 })).length;
          // The next party home finds it open, and changes nothing there.
          S.quarter.homes[2] = { who: [S.champs[0].name], day: 1 };
          const before = JSON.stringify(S.quarter);
          go(168, true);
          return [trips, news, JSON.stringify(S.quarter) === before, S.quarter.homes.length];
        });
        eq(
          r,
          [
            [
              [true, false, false, true, 0],
              [true, true, true, true, 1],
              [true, true, true, true, 0],
            ],
            1,
            true,
            6,
          ],
          'win, open, open in the save, trip over in the save, pages in the report',
        );
      }),
  'a party that never comes home opens nothing': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, { food: 21 });
        R.t = 168 * R.mist.hour;
        for (const u of R.units) Object.assign(u, { dead: true, hp: 0 });
        raidFinish(false);
        return [quarterOpen(), quarterTrip(false, 168), quarterOpen()];
      });
      eq(r, [false, '', false], 'closed');
    }),
  'while the quarter is closed, as in every old save, nobody can be given a home': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        S.manaCrystals = 9000;
        homesHour(evening());
        const given = giveHome(0, c);
        // An old save says nothing about the quarter; it loads, and the quarter is closed.
        save();
        setS(load());
        const old = S.champs[0];
        return [
          [given, homeCost(0), townMoney()],
          [quarterOpen(), isHome(old), homeMood(old), homeText(old)],
        ];
      });
      eq(
        r,
        [
          [false, null, 9000],
          [false, false, null, ''],
        ],
        'closed',
      );
    }),
  'the player gives a champion a home: the town pays 1500 once, and nobody’s purse is touched':
    () =>
      town(1, async game => {
        const r = await game.evaluate(() => {
          const [a, b] = allC(),
            out = [],
            give = (i, c) => out.push([giveHome(i, c), townMoney(), isHome(c)]);
          openUp();
          a.life.coin = b.life.coin = 5000;
          S.manaCrystals = 1499;
          give(3, a);
          S.manaCrystals = 3100;
          give(3, a);
          give(3, b); // somebody lives there
          give(4, a); // they have a home already
          give(6, b); // there is no such house
          give(0, { name: 'Nobody', life: {} });
          const news = ledger().news[0].line;
          return [
            out,
            who(),
            [purse(a), purse(b)],
            homeText(a),
            news === t('homes.bought', { who: a.name, n: 1500 }),
          ];
        });
        eq(
          r[0],
          [
            [false, 1499, false],
            [true, 1600, true],
            [false, 1600, false],
            [false, 1600, true],
            [false, 1600, false],
            [false, 1600, false],
          ],
          'one crystal short; bought; and what cannot be done costs nothing',
        );
        ok(r[1][3] && r[1].filter(Boolean).length === 1, 'the chosen house is theirs: ' + r[1]);
        eq(r.slice(2), [[5000, 5000], 'Own home in the Inn Quarter', true], 'purses, words, news');
      }),
  'nobody buys a home by themselves, however much they and the town have saved': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        openUp();
        S.manaCrystals = 9000;
        for (const c of allC()) c.life.coin = 9000;
        for (let h = 0; h < 48; h++) homesHour(evening(5, h));
        return [who(), townMoney(), allC().every(c => purse(c) === 9000)];
      });
      eq(r, [Array(6).fill(null), 9000, true], 'houses, the town, purses');
    }),
  'a married couple moves in together for one price; courting is not enough': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = allC(),
          sets = () => homeSeekers().map(two => two.map(x => x.name).join('+')),
          rest = allC()
            .slice(2)
            .map(x => x.name);
        openUp();
        S.manaCrystals = 9000;
        a.life.partner = b.name;
        b.life.partner = a.name;
        const courting = sets().join() === [a.name, b.name, ...rest].join();
        wed(a, b);
        const asOne = sets().join() === [a.name + '+' + b.name, ...rest].join();
        // Asked for either of them, both move in.
        const given = giveHome(1, b),
          left = sets().join() === rest.join(),
          money = townMoney();
        // Married to a home owner a moment ago: they move in there, and need no house of their own.
        giveHome(2, c);
        const d = allC()[3];
        wed(c, d);
        return [
          [courting, asOne, given, left],
          [
            who()[1] === a.name + '+' + b.name,
            money,
            homeText(a) === t('homes.with', { name: b.name }),
          ],
          [giveHome(3, d), homeSeekers().some(two => two.includes(d)), townMoney()],
        ];
      });
      eq(r[0], [true, true, true, true], 'who can be given a home');
      eq(r[1], [true, 7500, true], 'one house and one price for the two');
      eq(r[2], [false, false, 6000], 'just married to an owner');
    }),
  'a house with nobody left in it stays the town’s: someone else gets it for nothing': () =>
    town(5, async game => {
      const r = await game.evaluate(() => {
        const all = allC();
        openUp();
        S.manaCrystals = 9000;
        for (let i = 0; i < 6; i++) giveHome(i, all[i]);
        const full = [townMoney(), S.quarter.homes.map((_, i) => homeCost(i)), giveHome(0, all[6])];
        // One owner dies alone. The house stands empty, at no cost, also after a reload.
        const dead = all[2];
        S.champs = S.champs.filter(c => c !== dead);
        S.bench = S.bench.filter(c => c !== dead);
        recordLoss(dead);
        const said = ledger().news.filter(n => n.line === t('homes.empty')).length;
        save();
        setS(load());
        homesHour(evening(6));
        const next = allC().find(c => c.name === all[6].name),
          empty = [homeCost(2), validIsland(JSON.parse(localStorage.getItem('skyhold')))],
          given = [giveHome(2, next), who()[2] === next.name, townMoney()],
          news = ledger().news[0].line === t('homes.given', { who: next.name });
        return [full, said, empty, given, news];
      });
      eq(r[0], [0, Array(6).fill(null), false], 'all six bought, and none left for the seventh');
      eq(r.slice(1), [1, [0, true], [true, true, 0], true], 'empty, then given again');
    }),
  'the player goes on giving homes after the main character has died': () =>
    town(3, async game => {
      const r = await game.evaluate(() => {
        openUp();
        S.manaCrystals = 3000;
        const hero = allC().find(c => c.name === S.heroName),
          [a, b] = allC().filter(c => c !== hero);
        giveHome(0, hero);
        S.champs = S.champs.filter(c => c !== hero);
        S.bench = S.bench.filter(c => c !== hero);
        recordLoss(hero);
        return [!!hero, giveHome(0, a), giveHome(1, b), townMoney(), isHome(a), isHome(b)];
      });
      eq(r, [true, true, true, 0, true, true], 'the empty house, and a new one');
    }),
  'when an owner dies, their husband or wife keeps the home, even if just married': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c, d] = allC(),
          die = x => {
            S.champs = S.champs.filter(o => o !== x);
            S.bench = S.bench.filter(o => o !== x);
            recordLoss(x);
          },
          said = () => ledger().news.filter(n => n.line === t('homes.empty')).length;
        openUp();
        S.manaCrystals = 9000;
        wed(a, b);
        giveHome(0, a);
        giveHome(1, c);
        die(a);
        const widow = [who()[0] === b.name, isHome(b), !!b.life.married];
        // Married a moment ago: they had not even moved in.
        wed(c, d);
        const before = isHome(d);
        die(c);
        const just = [before, isHome(d), homeText(d), said()];
        // Alone again, and gone too: nobody is left there.
        die(b);
        die(d);
        return [widow, just, who(), said()];
      });
      eq(r[0], [true, true, false], 'the widow keeps it');
      eq(r[1], [false, true, 'Own home in the Inn Quarter', 0], 'the newlywed keeps it');
      eq(r.slice(2), [['', '', null, null, null, null], 2], 'then both stand empty');
    }),
  'newlyweds share one home: the one lived in longest, and the other stands empty': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c, d] = allC();
        openUp();
        S.quarter.homes[0] = { who: [a.name], day: 20 };
        S.quarter.homes[1] = { who: [b.name], day: 10 };
        S.quarter.homes[2] = { who: [c.name], day: 30 };
        wed(a, b);
        wed(c, d);
        homesHour(evening(5, 9));
        const names = [b.name + '+' + a.name, c.name + '+' + d.name];
        const got = [who()[0], homeCost(0), who()[1] === names[0], who()[2] === names[1]];
        // Someone dissolved into essence, or gone in any other way, does not keep a house.
        S.bench = S.bench.filter(x => x !== c && x !== d);
        S.champs = S.champs.filter(x => x !== c && x !== d);
        homesHour(evening(5, 10));
        return [got, who()[2], homeCost(2)];
      });
      eq(r, [['', 0, true, true], '', 0], 'the houses');
    }),
  'a home costs nothing a night, its people eat from the pantry, and mood there moves to 100': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = allC();
        openUp();
        S.quarter.homes[0] = { who: [a.name], day: 1 };
        S.quarter.homes[1] = { who: [b.name], day: 1 };
        for (const x of [a, b]) x.life.coin = 9;
        S.res.food = 78;
        const mood = [homeMood(a), homeMood(c)];
        for (let h = 0; h < 24; h++) homesHour(evening(5, h));
        const full = [purse(a), purse(b), S.res.food, homeMood(a)];
        // Two at home, one of them away: only the other eats, and 1 food is enough.
        S.res.food = 1;
        S.trip = { team: [b.name] };
        homesHour(evening(5, 8));
        const one = [S.res.food, homeMood(a)];
        delete S.trip;
        homesHour(evening(5, 9));
        const none = [S.res.food, homeMood(a)];
        S.res.food = 40;
        homesHour(evening(5, 10));
        return [mood, full, one, none, homeMood(a)];
      });
      eq(r, [[100, null], [9, 9, 30, 100], [0, 100], [0, 40], 100], 'purses, food and mood');
    }),
  'homes are there after closing the game, and a damaged quarter is noticed': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const [c, d] = allC();
        openUp();
        S.manaCrystals = 1500;
        giveHome(5, c);
        wed(c, d);
        // Two hours of the town's own time (hapTick): the newlywed moves in.
        S.hapT = worldNow() - 2 * 36e5;
        hapTick();
        const both = who()[5] === c.name + '+' + d.name;
        save();
        const raw = localStorage.getItem('skyhold');
        setS(load());
        const kept = [isHome(allC()[0]), isHome(allC()[1]), S.quarter.homes.length];
        // A damaged quarter is not read as a town without one.
        const bad = JSON.parse(raw);
        bad.quarter.homes = 'gone';
        const none = JSON.parse(raw);
        delete none.quarter;
        return [both, kept, validIsland(JSON.parse(raw)), validIsland(bad), validIsland(none)];
      });
      eq(r, [true, [true, true, 6], true, false, true], 'moved in, kept, and checked');
    }),
};
