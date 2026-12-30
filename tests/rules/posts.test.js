// Work that waits for whoever goes out on a trip or into a battle (js/posts.js).
const { withGame, eq } = require('./lib');

/* global day, work, posts, reload */
// A town of three in the party and two in the reserve. work() gives the party a cook, a farmer and
// a guard who patrols; posts() says who works where (by number, the party first) and who is waited
// for; reload() closes the game and opens it again from its save.
function town() {
  const now = Date.now();
  Date.now = () => now;
  const all = allC().map(c => c.name),
    who = n => (n ? all.indexOf(n) : null);
  Object.assign(globalThis, {
    day: (date, hour, minute = 0) => new Date(2026, 2, date, hour, minute).getTime(),
    work: () => {
      S.plots = S.plots.map(() => null);
      S.plots[2] = { k: 'farm', l: 2, hp: 100, w: [all[1]] };
      S.lodge.chefs = [all[0]];
      S.def.guards = [{ n: all[2], pat: true }];
    },
    posts: () => [
      S.lodge.chefs.map(who),
      S.plots[2].w.map(who),
      S.def.guards.map(g => [who(g.n), g.pat]),
      (S.posts || []).map(p => who(p.n)).sort(),
    ],
    reload: () => {
      save();
      raidForget();
      RUN.busy = false;
      setS(load());
      for (const f of [lodgeFix, hpFix, defFix, jobFix]) f();
      recoverMist();
      backToWork();
      finishLoad();
    },
  });
  S.res.food = 500;
  S.clearedAt = day(28, 0);
  S.hapT = day(1, 9);
  setWorld(S.hapT);
  for (const c of allC()) c.life = { coin: 0, trust: 0, training: 0, room: 'Fern' };
}
const open = fn =>
  withGame({ seed: 'posts' }, async game => {
    await game.found(2);
    await game.evaluate(town);
    await fn(game);
  });
const WORKING = [[0], [1], [[2, true]], []],
  WAITING = [[null], [], [], [0, 1, 2]];

module.exports = {
  'guards of a wrecked watchtower keep their work: they are named, wait, and are back once it stands':
    async () => {
      await withGame({ seed: 'tower' }, async game => {
        await game.found(3);
        await game.evaluate(town);
        const r = await game.evaluate(() => {
          S.lodge.chefs = S.lodge.chefs.map(() => null);
          S.plots = S.plots.map(() => null);
          S.plots[0] = { k: 'watch', l: 1, hp: 100 };
          const names = allC()
              .map(c => c.name)
              .slice(0, 5),
            on = () => S.def.guards.map(g => names.indexOf(g.n)),
            out = [];
          S.def.guards = names.map((n, i) => ({ n, pat: i === 4 }));
          defFix();
          out.push(on());
          S.plots[0].hp = 0;
          defFix();
          backToWork();
          defFix();
          out.push(
            on(),
            (S.posts || []).map(p => names.indexOf(p.n)),
          );
          out.push(names.slice(3).every(n => JSON.stringify(ledger()).includes(n)));
          S.plots[0].hp = 100;
          backToWork();
          defFix();
          out.push(on(), !!S.posts, S.def.guards[4].pat);
          // The same when they were out while it fell.
          leaveJobs(names.slice(3));
          S.plots[0].hp = 0;
          backToWork();
          S.plots[0].hp = 100;
          backToWork();
          out.push(on());
          return out;
        });
        eq(r, [
          [0, 1, 2, 3, 4],
          [0, 1, 2],
          [3, 4],
          true,
          [0, 1, 2, 3, 4],
          false,
          true,
          [0, 1, 2, 3, 4],
        ]);
      });
    },
  'their work waits during a battle, which costs no pay, and the news says it once': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        work();
        const news = ledger().news.length;
        setWorld(day(1, 11, 58));
        hapTick();
        fight(1);
        const during = posts();
        // Pay falls due at noon, while they fight.
        setWorld(day(1, 12, 3));
        raidFinish(true);
        const after = posts();
        hapTick();
        const told = ledger().news.slice(0, ledger().news.length - news),
          pay = S.champs.map(c => purse(c));
        return {
          during,
          after,
          pay: pay.every(n => n > 0 && n === pay[0]),
          told: told.filter(n => /work/.test(n.line)).length,
        };
      });
      eq(r.during, WAITING, 'in the battle');
      eq(r.after, WORKING, 'after it');
      eq(r.pay, true, 'paid at noon as if they had not left');
      eq(r.told, 1, 'told once');
    }),

  'their work waits while they defend the town, and guards keep theirs': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        work();
        S.breakQ = 1;
        startDefense();
        const during = posts();
        raidFinish(true);
        return [during, posts()];
      });
      eq(r[0], [[null], [], [[2, true]], [0, 1]], 'the town attacked');
      eq(r[1], WORKING, 'afterwards');
    }),

  'their work waits through a trip, and through closing the game in the middle of it': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        work();
        fight(1, {});
        const out = [posts()];
        reload();
        out.push(posts(), !!trip());
        for (const f of [lodgeFix, defFix, jobFix]) f();
        out.push(posts());
        tripFinish(true);
        out.push(posts());
        raidClose();
        return out;
      });
      eq(r, [WAITING, WAITING, true, WAITING, WORKING], 'setting out, reloaded, and home');
    }),

  'closing the game in the middle of a battle costs nobody their work': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        work();
        fight(1);
        const during = posts();
        reload();
        return [during, posts()];
      });
      eq(r, [WAITING, WORKING], 'in the battle, and opened again');
    }),

  'a post given to someone else is gone, and so is a post of the dead': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        const [cook, farmer] = S.champs,
          [miller, watch] = S.bench;
        work();
        fight(1, {});
        // The kitchen is given away, and all the room in the farm; the guard dies out there.
        S.lodge.chefs[0] = miller.name;
        S.plots[2].l = 1;
        S.plots[2].w = [watch.name];
        jobFix();
        const out = [posts()];
        const guard = trip().units.find(u => u.name === S.champs[2].name);
        guard.dead = true;
        guard.hp = 0;
        buryFallen(trip());
        jobFix();
        out.push(posts());
        tripFinish(true);
        raidClose();
        out.push(
          posts(),
          [cook, farmer].map(c => hasJob(c.name)),
        );
        // Nothing comes back once the others leave.
        S.lodge.chefs = [null];
        S.plots[2].w = [];
        jobFix();
        out.push(posts());
        return out;
      });
      eq(r[0], [[3], [4], [], [1, 2]], 'given away');
      eq(r[1], [[3], [4], [], [1]], 'the guard is dead');
      eq(r[2], [[3], [4], [], []], 'home, with the farm full');
      eq(r[3], [false, false], 'they are free');
      eq(r[4], [[null], [], [], []], 'gone for good');
    }),

  'the player can give one waiting post away and leave the others': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        const [, farmer] = S.champs,
          [miller] = S.bench;
        work();
        S.plots[2].l = 3;
        S.lodge.chefs = [null];
        S.plots[2].w = [S.champs[0].name, farmer.name];
        fight(1, {});
        const shown = waiting('plot', 2).map(p => p.n === farmer.name);
        dropPost(farmer.name);
        S.plots[2].w.push(miller.name);
        tripFinish(true);
        raidClose();
        return [shown, posts()];
      });
      eq(r[0], [false, true], 'who the farm waits for');
      eq(r[1], [[null], [3, 0], [[2, true]], []], 'one is back, beside the new farmer');
    }),

  'a trip that ends while others fight brings only its own people back to work': () =>
    open(async game => {
      const r = await game.evaluate(() => {
        const [cook, farmer, guard] = S.champs,
          [miller, watch] = S.bench;
        work();
        fight(1, {});
        tripLeave();
        S.champs = [miller, watch];
        S.bench = [cook, farmer, guard];
        S.plots[2].w = [miller.name];
        fight(1);
        const both = posts();
        withBattle(trip(), () => tripFinish(true));
        const one = posts();
        raidFinish(true);
        raidClose();
        return [both, one, posts()];
      });
      eq(r[0], [[null], [], [], [0, 1, 2, 3]], 'all away');
      eq(r[1], [[0], [1], [[2, true]], [3]], 'the trip is home, the battle goes on');
      eq(r[2], [[0], [1, 3], [[2, true]], []], 'everyone is back');
    }),
};
