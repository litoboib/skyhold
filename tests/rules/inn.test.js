// The Budget Inn (js/lodge.js): what a night costs and who gets a bed, the stable, its upgrades,
// and jobs for champions of the party and for those resting after a trip (js/town.js).
const { withGame, eq, ok } = require('./lib');

/* global day, live */
// A town whose clock is the test's: day(date, hour, minute) is a moment, live(time) lets the town
// live until then. Everyone starts with `coins` in their purse, nobody works, and the pantry is
// full. Walks bring no finds and no cheer, so only the rules looked at move crystals, food and mood.
function town(coins) {
  Object.assign(globalThis, {
    day: (date, hour, minute = 0) => new Date(2026, 2, date, hour, minute).getTime(),
    live: time => {
      setWorld(time);
      hapTick();
    },
  });
  const now = Date.now();
  Date.now = () => now;
  WANDER.find = WANDER.item = WANDER.cheer = LEISURE.spots.lodge.cheer = 0;
  // No tax to save for: these cases look at the inn alone. (Both together: tests/rules/tax.test.js.)
  TAX.due = 0;
  S.res.food = 5000;
  S.clearedAt = day(28, 0);
  S.hapT = day(1, 12);
  setWorld(S.hapT);
  for (const c of allC()) {
    delete c.wins;
    c.life = { coin: coins, trust: 0, training: 0, room: 'Fern' };
  }
}
const open = (n, coins, fn) =>
  withGame({ seed: 'inn' }, async game => {
    await game.found(n);
    await game.evaluate(town, coins);
    await fn(game);
  });

module.exports = {
  'a night at the inn costs 20 crystals once, whatever the clock does, and needs no battle won':
    () =>
      open(0, 200, async game => {
        const r = await game.evaluate(() => {
          const gold = S.manaCrystals || 0;
          live(day(1, 19));
          const before = [allC().map(c => purse(c)), allC().map(c => sleeps(c))];
          live(day(1, 20));
          const evening = [allC().map(c => purse(c)), allC().map(c => sleeps(c))];
          // The same night again and again, by the hour, and after the save was put away and loaded.
          for (const h of [21, 22, 23]) live(day(1, h, 30));
          setS(JSON.parse(JSON.stringify(S)));
          innNight(day(2, 1));
          live(day(2, 19, 59));
          const until = allC().map(c => purse(c));
          // Three days caught up on at once: three nights.
          live(day(5, 19, 59));
          const caught = allC().map(c => purse(c));
          // An hour of the town's day that is late each time never makes a night twice or not at all.
          S.hapT = day(5, 19, 57);
          for (let h = 1; h <= 48; h++) live(S.hapT + 36e5 + (h === 1 || h === 6 ? 6 * 60000 : 0));
          return {
            before,
            evening,
            until,
            caught,
            late: allC().map(c => purse(c)),
            town: (S.manaCrystals || 0) - gold,
          };
        });
        eq(
          r.before,
          [
            [200, 200, 200],
            ['evening', 'evening', 'evening'],
          ],
          'before the evening',
        );
        eq(
          r.evening,
          [
            [180, 180, 180],
            ['bed', 'bed', 'bed'],
          ],
          'the first evening',
        );
        eq(r.until, [180, 180, 180], 'until the next evening');
        eq(r.caught, [120, 120, 120], 'three days later');
        eq(r.late, [80, 80, 80], 'two more nights');
        eq(r.town, 0, 'the innkeeper keeps it, not the town');
      }),

  'who cannot pay sleeps in the stable and sinks toward 40; a fed guest rises toward 70': () =>
    open(1, 0, async game => {
      const r = await game.evaluate(() => {
        const [a, b, cook, c] = allC();
        S.lodge.chefs = [cook.name];
        a.life.coin = 1000;
        b.life.coin = 19;
        a.hap = b.hap = 55;
        for (const x of [a, b]) x.wish = [];
        // Someone who lived here free until now is asked like everyone else.
        S.lodge.rooms = [c.name, null, null, null, null];
        a.soc = 50;
        const wxs = Object.values(WX);
        for (const w of wxs) delete w.hap;
        live(day(2, 12));
        live(day(4, 12));
        return {
          where: [a, b, cook, c].map(x => sleeps(x)),
          why: [b, c].map(x => homeTxt(x)),
          nights: b.life.stable.nights,
          purse: [a, b, c].map(x => purse(x)),
          mood: [Math.round(a.hap), Math.round(b.hap)],
          share: [mood(a).m, mood(b).m],
        };
      });
      eq(r.where, ['bed', 'stable', 'kitchen', 'stable'], 'who sleeps where');
      eq(r.why, Array(2).fill('Stable: could not pay ◆ 20'), 'why');
      eq(r.nights, 3, 'nights in the stable');
      eq(r.purse, [940, 19, 0], 'purses');
      eq(r.mood, [70, 40], 'mood');
      eq(r.share, [1, 0.95], 'health and attack');
    }),

  'guests keep their beds while they pay; a free one goes to the longest in the stable': () =>
    open(5, 100, async game => {
      const r = await game.evaluate(() => {
        const all = allC(),
          names = l => l.map(n => (n ? all.findIndex(c => c.name === n) : null));
        live(day(1, 21));
        // Five beds: the party first, then the reserve in its order.
        const first = names(S.lodge.rooms),
          full = all.slice(5).map(c => c.life.stable.why);
        // The seventh has waited longer than the sixth and the eighth.
        all[6].life.stable.nights = 4;
        all[1].life.coin = 0;
        live(day(2, 21));
        const second = names(S.lodge.rooms);
        // The one who lost their bed does not get it back before those who waited.
        all[1].life.coin = 100;
        all[3].life.coin = 19;
        live(day(3, 21));
        return { first, full, second, third: names(S.lodge.rooms) };
      });
      eq(r.first, [0, 1, 2, 3, 4], 'the first evening');
      eq(r.full, ['full', 'full', 'full'], 'why the others have none');
      eq(r.second, [0, 6, 2, 3, 4], 'one could not pay');
      eq(r.third, [0, 6, 2, 5, 4], 'another could not');
    }),

  'a bed or furniture never puts anyone behind with the tax': () =>
    open(0, 80, async game => {
      const r = await game.evaluate(() => {
        const c = allC()[0];
        return [
          keepForTax(c),
          bedWhy(c, 0),
          // What should be put aside by now: all but the price of a bed, then one more.
          bedWhy(c, 60),
          bedWhy(c, 61),
          spare(c, 61),
          (S.lodge.chefs = [c.name]) && spare(c, 61),
        ];
      });
      eq(r, [0, '', '', 'tax', -1, 19], 'the tax');
    }),

  'nobody pays while out in the Mist; whoever comes home in the night pays for it once': () =>
    open(2, 200, async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = S.champs,
          home = S.bench[0],
          names = S.champs.map(x => x.name);
        for (const x of allC()) x.wish = [];
        S.lodge.chefs = [S.bench[1].name];
        live(day(1, 21));
        S.trip = { team: names };
        a.hap = b.hap = 62;
        const food = S.res.food;
        live(day(2, 19));
        const out = [food - S.res.food, a.hap, purse(a)];
        live(day(4, 23, 10));
        const away = [purse(a), purse(home), sleeps(a), S.lodge.rooms.includes(a.name)];
        // One comes home at midnight; another in the morning, too late for that night.
        S.trip = { team: [b.name, c.name] };
        live(day(5, 1, 10));
        const late = [purse(a), sleeps(a)];
        live(day(5, 8, 10));
        S.trip = { team: [c.name] };
        live(day(5, 18, 10));
        const waits = [purse(a), purse(b), sleeps(b), b.hap];
        live(day(5, 21, 10));
        return { out, away, late, waits, evening: [a, b, c].map(x => purse(x)), bed: sleeps(b) };
      });
      eq(r.out, [22, 62, 180], 'out: only the guest at home eats, and their mood stands still');
      eq(r.away, [180, 120, 'mist', false], 'three nights later, their bed is free again');
      eq(r.late, [160, 'bed'], 'home in the night');
      eq(r.waits, [160, 180, 'evening', 62], 'home by day: they wait, and lose no spirits');
      eq([r.evening, r.bed], [[140, 160, 180], 'bed'], 'the next evening');
    }),

  'a paid bed is theirs again the same night after an hour in the kitchen, and is not paid twice':
    () =>
      open(1, 200, async game => {
        const r = await game.evaluate(() => {
          const c = S.champs[0],
            out = [];
          const note = () => out.push([purse(c), sleeps(c)]);
          live(day(1, 20, 10));
          note();
          S.lodge.rooms = S.lodge.rooms.map(n => (n === c.name ? null : n));
          S.lodge.chefs[0] = c.name;
          live(day(1, 21, 10));
          note();
          S.lodge.chefs[0] = null;
          live(day(1, 22, 10));
          note();
          // Again, but by now somebody else has every bed: the stable, for that night.
          S.lodge.rooms = S.lodge.rooms.map(() => S.bench[0].name);
          live(day(1, 23, 10));
          note();
          return [...out, c.life.stable.why];
        });
        eq(r, [[180, 'bed'], [180, 'kitchen'], [180, 'bed'], [180, 'stable'], 'full']);
      }),

  'each new level asks for three more trips brought home; a lost one does not count': () =>
    open(0, 0, async game => {
      const r = await game.evaluate(() => {
        Object.assign(S.res, { wood: 9999, stone: 9999 });
        S.manaCrystals = 9999;
        S.unlocked = 60; // (cleared dungeon levels no longer count)
        const out = [];
        for (const win of [true, false, true, true]) {
          S.res.food = 60;
          S.champs.forEach(c => delete c.restUntil);
          fight(1, {});
          tripFinish(win);
          raidClose();
          out.push([S.tripsHome || 0, lodgeReady()]);
        }
        S.res.wood = S.res.stone = S.manaCrystals = 900;
        const raised = [lodgeRaise(), S.lodge.lv, S.lodge.rooms.length, S.lodge.chefs.length],
          paid = [S.res.wood, S.res.stone, S.manaCrystals].map(n => 900 - n),
          again = lodgeRaise();
        // An old save keeps the level it has, and starts counting at nothing.
        S.lodge.lv = 3;
        delete S.tripsHome;
        lodgeFix();
        return { out, raised, paid, again, old: [S.lodge.lv, lodgeReady(), lodgeTrips(4)] };
      });
      eq(
        r.out,
        [
          [1, false],
          [1, false],
          [2, false],
          [3, true],
        ],
        'trips home',
      );
      eq(r.raised, [true, 2, 10, 2], 'level 2');
      eq(r.paid, [200, 140, 600], 'at its price');
      eq(r.again, false, 'level 3 asks for three more');
      eq(r.old, [3, false, 9], 'an old save');
    }),

  'the party and those resting after a trip work, and earn their keep': () =>
    open(2, 0, async game => {
      const r = await game.evaluate(() => {
        const [cook, farmer, guard] = S.champs,
          [resting, idle] = S.bench;
        for (const c of allC()) c.restUntil = day(20, 0);
        S.plots = S.plots.map(() => null);
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [farmer.name] };
        S.plots[1] = { k: 'farm', l: 1, hp: 100, w: [resting.name] };
        S.lodge.chefs = [cook.name];
        S.def.guards = [{ n: guard.name, pat: false }];
        const free = jobEligible().map(c => c.name);
        for (const f of [lodgeFix, defFix, jobFix]) f();
        S.res.food = 0;
        S.hapT = day(1, 6);
        live(day(1, 18));
        const wages = [cook, farmer, guard, resting, idle].map(c => purse(c));
        for (const f of [lodgeFix, defFix, jobFix]) f();
        return {
          free: free.length === 1 && free[0] === idle.name,
          wages,
          grown: S.plots[0].made > 30 && S.plots[1].made > 30,
          skill: [cook.sk.cook, farmer.sk.farm, guard.sk.guard, resting.sk.farm],
          jobs: allC().map(c => hasJob(c.name)),
          strolling: freeChamps().map(c => c.name === idle.name),
          idle: freeReserve().length,
        };
      });
      ok(r.free, 'only the one without a job is offered another');
      const pay = r.wages[0];
      ok(pay > 0, 'work pays');
      eq(r.wages, [pay, pay, pay, pay, 0], 'the same day of pay for each');
      ok(r.grown, 'both farms grew food');
      eq(r.skill, [12, 12, 12, 12], 'hours of practice');
      eq(r.jobs, [true, true, true, true, false], 'they keep their jobs');
      eq(r.strolling, [true], 'only the idle one has free time');
      eq(r.idle, 1, 'one of the reserve has nothing to do');
    }),

  'a day of work pays the same however late the hours come': () =>
    open(1, 1000, async game => {
      const r = await game.evaluate(() => {
        const c = S.bench[0];
        S.def.guards = [{ n: c.name, pat: false }];
        S.hapT = day(1, 10, 57);
        // What each day pays, with the bed it buys. First on time, then as a town that looks at the
        // clock every few minutes: at 11:57 and 16:57 just before the hours that pay, and then at
        // 13:03 and 18:03, just after them.
        const pay = [];
        for (let d = 0; d < 4; d++) {
          const had = purse(c);
          for (let h = 0; h < 24; h++)
            live(S.hapT + 36e5 + (d && (h === 1 || h === 6) ? 6 * 60000 : 0));
          pay.push(purse(c) - had + INN.night);
        }
        return pay;
      });
      ok(r[0] > 0, 'a day pays');
      eq(r, Array(4).fill(r[0]), 'every day the same');
    }),

  'they leave their work to go out or into a battle; the reserve works on': () =>
    open(2, 0, async game => {
      const r = await game.evaluate(() => {
        const [cook, farmer, guard] = S.champs,
          [miller, watch] = S.bench,
          jobs = () => [cook, farmer, guard, miller, watch].map(c => +hasJob(c.name)),
          work = () => {
            S.plots[0] = { k: 'farm', l: 2, hp: 100, w: [farmer.name, miller.name] };
            S.lodge.chefs = [cook.name];
            S.def.guards = [guard, watch].map(c => ({ n: c.name, pat: false }));
          };
        const out = [];
        // The dungeon, and a trip.
        work();
        fight(1);
        out.push(jobs());
        raidFinish(false);
        raidClose();
        work();
        fight(1, {});
        out.push(jobs());
        tripFinish(true);
        raidClose();
        // A trip that cannot start (they must rest) costs nobody their work.
        work();
        fight(1, {});
        out.push([S.trip || null, jobs()]);
        // The dungeon breaks: the whole party fights, guards from their post.
        S.breakQ = 1;
        startDefense();
        const fighting = R.units.map(u => u.name);
        out.push(
          [cook, farmer, guard, miller, watch].map(c => +fighting.includes(c.name)),
          jobs(),
        );
        return { out, news: ledger().news.filter(n => /work waits for them/.test(n.line)).length };
      });
      eq(r.out[0], [0, 0, 0, 1, 1], 'after entering the dungeon');
      eq(r.out[1], [0, 0, 0, 1, 1], 'after setting out');
      eq(r.out[2], [null, [1, 1, 1, 1, 1]], 'refused');
      eq(r.out[3], [1, 1, 1, 0, 1], 'who defends the town');
      eq(r.out[4], [0, 0, 1, 1, 1], 'work after the break');
      eq(r.news, 3, 'told in the news');
    }),
};
