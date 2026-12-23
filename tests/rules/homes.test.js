// The Inn Quarter and its six homes (js/homes.js): how the quarter opens, who buys a home and
// when, and who keeps it.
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
  'while the quarter is closed, as in every old save, nobody has a home or can buy one': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        earn(c, 500);
        homesHour(evening());
        const bought = buyHome(c);
        // An old save says nothing about the quarter; it loads, and the quarter is closed.
        save();
        setS(load());
        const old = S.champs[0];
        return [bought, purse(old), quarterOpen(), isHome(old), homeMood(old), homeText(old)];
      });
      eq(r, [false, 500, false, false, null, ''], 'closed');
    }),
  'a champion buys a home for 60 one evening, once 7 are left for their tax': () =>
    town(1, async game => {
      const r = await game.evaluate(() => {
        const [c] = S.champs,
          out = [],
          hour = (coin, h, d) => {
            resident(c).coin = coin;
            homesHour(evening(d, h));
            out.push([isHome(c), purse(c)]);
          };
        openUp();
        hour(66, 19, 5);
        hour(67, 12, 6);
        S.trip = { team: [c.name] };
        hour(67, 19, 6);
        delete S.trip;
        hour(67, 19, 7);
        const money = townMoney();
        // They have a home: another evening with a full purse buys nothing more.
        hour(300, 19, 8);
        return [out, who(), money, townMoney(), homeText(c), ledger().news.map(n => n.line)];
      });
      eq(
        r[0],
        [
          [false, 66],
          [false, 67],
          [false, 67],
          [true, 7],
          [true, 300],
        ],
        'one short; at noon; away in the Mist; that evening; and only once',
      );
      ok(r[1][0] && r[1].slice(1).every(h => h === null), 'the first house is theirs: ' + r[1]);
      eq(r[2], r[3], 'the town neither pays nor earns');
      eq(r[4], 'Own home in the Inn Quarter', 'where they live');
      ok(r[5][0].endsWith('bought a home in the Inn Quarter for ◆ 60.'), 'the news: ' + r[5][0]);
    }),
  'a married couple pays together and shares the home; courting is not enough': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        const [a, b] = allC(),
          tryWith = (x, y) => {
            openUp();
            S.quarter.homes = Array(6).fill(null);
            a.life.coin = x;
            b.life.coin = y;
            homesHour(evening());
            return [purse(a), purse(b), isHome(a), isHome(b)];
          };
        a.life.partner = b.name;
        b.life.partner = a.name;
        const courting = tryWith(40, 40);
        wed(a, b);
        const out = [
          courting,
          tryWith(40, 40),
          tryWith(50, 24),
          tryWith(24, 50),
          tryWith(40, 33), // one crystal short between them
          tryWith(100, 6), // the other cannot pay their own next tax
        ];
        S.trip = { team: [b.name] };
        out.push(tryWith(40, 40));
        delete S.trip;
        tryWith(40, 40);
        return [
          out,
          who().filter(Boolean).length,
          homeText(a) === t('homes.with', { name: b.name }),
        ];
      });
      eq(
        r[0],
        [
          [40, 40, false, false],
          [10, 10, true, true],
          [7, 7, true, true],
          [7, 7, true, true],
          [40, 33, false, false],
          [100, 6, false, false],
          [40, 40, false, false],
        ],
        'purses after, and whether each has a home',
      );
      eq(r.slice(1), [1, true], 'one house for the two');
    }),
  'there are six homes: whoever has saved most buys first, and the seventh waits for one': () =>
    town(5, async game => {
      const r = await game.evaluate(() => {
        const all = allC();
        openUp();
        all.forEach((c, i) => (c.life.coin = 70 + i));
        homesHour(evening());
        const first = all.map(c => isHome(c)),
          left = all.map(purse);
        // One owner dies alone: the house stands empty, and the next evening it is sold again.
        const dead = all[7];
        S.champs = S.champs.filter(c => c !== dead);
        S.bench = S.bench.filter(c => c !== dead);
        recordLoss(dead);
        const empty = who().filter(h => h === null).length,
          said = ledger().news.some(n => n.line === t('homes.empty'));
        homesHour(evening(6));
        return [first, left, empty, said, isHome(all[1]), isHome(all[0]), who().includes(null)];
      });
      eq(r[0], [false, false, true, true, true, true, true, true], 'the six with the most saved');
      eq(r[1], [70, 71, 12, 13, 14, 15, 16, 17], 'only they have paid');
      eq(r.slice(2), [1, true, true, false, false], 'after a death');
    }),
  'when an owner dies, their husband or wife keeps the home, even if just married': () =>
    town(4, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c, d] = allC(),
          die = x => {
            S.champs = S.champs.filter(o => o !== x);
            S.bench = S.bench.filter(o => o !== x);
            recordLoss(x);
          };
        openUp();
        wed(a, b);
        a.life.coin = b.life.coin = 40;
        c.life.coin = 67;
        homesHour(evening());
        die(a);
        const widow = [who()[0] === b.name || who()[1] === b.name, isHome(b), !!b.life.married];
        // Married a moment ago: they had not even moved in.
        wed(c, d);
        const before = isHome(d);
        die(c);
        const just = [before, isHome(d), homeText(d)];
        // Alone again, and gone too: nobody is left there.
        die(b);
        die(d);
        return [widow, just, who()];
      });
      eq(r[0], [true, true, false], 'the widow keeps it');
      eq(r[1], [false, true, 'Own home in the Inn Quarter'], 'the newlywed keeps it');
      eq(r[2], Array(6).fill(null), 'then all stand empty');
    }),
  'newlyweds share one home: the first bought, and the other is for sale again': () =>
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
        const got = [who()[0], who()[1] === names[0], who()[2] === names[1]];
        // Someone dissolved into essence, or gone in any other way, does not keep a house.
        S.bench = S.bench.filter(x => x !== c && x !== d);
        S.champs = S.champs.filter(x => x !== c && x !== d);
        homesHour(evening(5, 10));
        return [got, who()[2]];
      });
      eq(r, [[null, true, true], null], 'the houses');
    }),
  'a home costs nothing a night, its people eat from the pantry, and mood there moves to 90': () =>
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
      eq(r, [[90, null], [9, 9, 30, 90], [0, 90], [0, 40], 90], 'purses, food and mood');
    }),
  'the town’s own hours sell homes, and they are there after closing the game': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        openUp();
        c.life.coin = 80;
        // Two days of hours, as the town catches up on them (hapTick).
        S.hapT = worldNow() - 48 * 36e5;
        hapTick();
        const bought = isHome(c),
          raw = localStorage.getItem('skyhold');
        setS(load());
        const kept = [isHome(S.champs[0]), S.quarter.homes.length];
        // A damaged quarter is not read as a town without one.
        const bad = JSON.parse(raw);
        bad.quarter.homes = 'gone';
        const none = JSON.parse(raw);
        delete none.quarter;
        return [bought, kept, validIsland(JSON.parse(raw)), validIsland(bad), validIsland(none)];
      });
      eq(r, [true, [true, 6], true, false, true], 'bought, kept, and checked');
    }),
};
