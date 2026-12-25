// The town's defenses (js/defenses.js, startDefense in js/raid.js): when the dungeon breaks, who
// stands at the gate, how much harder guards fight, and what those who get in do. (A break fought
// to its end, and closing the game in the middle of one, are in battle.test.js; the dead in
// death.test.js.)
const { withGame, eq, ok } = require('./lib');

module.exports = {
  'the dungeon breaks every 5 days; while the player is away at most 6 breaks wait, and the next is a day off':
    () =>
      withGame({ seed: 'breaks' }, async game => {
        await game.found(1);
        const r = await game.evaluate(() => {
          const now = Date.now();
          Date.now = () => now;
          const out = [];
          for (const days of [4.99, 5, 11, 29, 400]) {
            S.breakQ = 0;
            S.clearedAt = worldNow() - days * DAY;
            const broke = checkBreak(),
              again = checkBreak();
            out.push([
              broke,
              S.breakQ,
              again,
              Math.round((S.clearedAt + LIMIT - worldNow()) / DAY),
            ]);
          }
          // Breaks already waiting count towards the 6.
          S.breakQ = 5;
          S.clearedAt = worldNow() - 400 * DAY;
          checkBreak();
          return { out, most: S.breakQ };
        });
        eq(
          r.out,
          [
            [false, 0, false, 0], // (a quarter of an hour left)
            [true, 1, false, 5],
            [true, 2, false, 4],
            [true, 5, false, 1],
            [true, 6, false, 1],
          ],
          'broke, how many wait, broke again at once, days until the next',
        );
        eq(r.most, 6);
      }),

  'the party, the guards and whoever has no job defend; workers, cooks, prisoners and travellers do not':
    () =>
      withGame({ seed: 'gate' }, async game => {
        await game.found(7);
        const r = await game.evaluate(() => {
          const [guard, worker, cook, prisoner, ...idle] = S.bench,
            names = l => l.map(c => c.name).sort();
          S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [worker.name] };
          S.def.guards = [{ n: guard.name, pat: false }];
          S.lodge.chefs = [cook.name];
          prisoner.jail = { debt: 7, at: worldNow() + 30 * DAY };
          const home = names(defenders()),
            wanted = names([...S.champs, guard, ...idle]);
          // The party has jobs too, and one of them, a cook, leaves the kitchen for the fight.
          const own = S.champs[1];
          S.lodge.chefs = [own.name];
          const withCook = names(defenders()).includes(own.name),
            now = names(defenders());
          S.breakQ = 1;
          startDefense();
          const fight = {
            there: names(R.units.map(u => u.c)).join(),
            n: R.gobs.length,
            level: Math.ceil(mon(1).count * RAID.share),
            boss: R.gobs.some(g => g.boss),
            guards: S.def.guards.map(g => g.n).join() === guard.name,
            kitchen: S.lodge.chefs.includes(own.name),
          };
          raidForget();
          RUN.busy = false;
          S.trip = { team: names(S.champs) };
          return {
            home,
            wanted,
            withCook,
            now,
            fight,
            away: names(defenders()),
            left: names([guard, ...idle, cook]),
          };
        });
        eq(r.home, r.wanted, 'who defends');
        eq(r.withCook, true, 'the party always fights, whatever its jobs');
        const { there, n, level, boss, guards, kitchen } = r.fight;
        eq(there, r.now.join(), 'and all of them are at the gate');
        // (The level has 30, and half of that since a party is three.)
        eq([n, level], [4, 15], 'a quarter of the level’s monsters');
        eq([boss, guards, kitchen], [false, true, false], 'no boss; guards keep their post');
        eq(r.away, r.left, 'while the party is in the Mist');
      }),

  'with nobody home, the town reads of as many goblins as its defenders would have met': () =>
    withGame({ seed: 'empty' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.breakQ = 2;
        startDefense();
        const met = R.gobs.length;
        raidForget();
        RUN.busy = false;
        S.trip = { team: allC().map(c => c.name) };
        startDefense();
        const [said, dmg] = t('raid.unguarded', {
          n: met,
          mon: mon(1).name.toLowerCase(),
          dmg: '|',
        }).split('|');
        return {
          met,
          fight: !!R,
          report: S.report.startsWith(said) && S.report.length > said.length + dmg.length,
          first: S.report.slice(0, 60),
          waves: S.breakQ,
        };
      });
      eq([r.met, r.fight, r.waves], [4, false, 1], 'met at the gate; no fight; one break is over');
      ok(r.report, 'it says: ' + r.first);
    }),

  'guards fight a quarter harder, 1% more for each level of the job, and on patrol half of that':
    () =>
      withGame({ seed: 'guards' }, async game => {
        await game.found(4);
        const r = await game.evaluate(() => {
          const c = S.bench[0],
            fighter = (guards, hours) => {
              c.sk = { guard: hours };
              S.def.guards = guards;
              S.breakQ = 1;
              startDefense();
              const u = R.units.find(u => u.name === c.name),
                got = [u.max, u.atk, u.hp === u.max];
              raidForget();
              RUN.busy = false;
              return got;
            },
            plain = fighter([], 0),
            more = (pat, hours) => {
              const [max, atk, whole] = fighter([{ n: c.name, pat }], hours);
              return [max, plain[0], atk / plain[1], whole];
            };
          return {
            watch: more(false, 0),
            patrol: more(true, 0),
            veteran: more(false, 4 * 24),
            master: more(false, 9999),
          };
        });
        for (const [who, share] of [
          ['watch', 1.25],
          ['patrol', 1.125],
          ['veteran', 1.29],
          ['master', 1.34],
        ]) {
          const [hp, plain, atk, whole] = r[who];
          // (Health is a whole number.)
          ok(Math.abs(hp - plain * share) < 0.51, `${who}: health ${hp}, of ${plain} × ${share}`);
          ok(Math.abs(atk - share) < 1e-6, `${who}: attack × ${atk}`);
          eq(whole, true, who + ' starts at full health');
        }
      }),

  'the town has 3 guard posts and 2 more for each watchtower that stands; whoever has no post left goes free':
    () =>
      withGame({ seed: 'posts' }, async game => {
        await game.found(9);
        const r = await game.evaluate(() => {
          const names = S.bench.map(c => c.name),
            guards = () => S.def.guards.map(g => g.n),
            put = n => (S.def.guards = names.slice(0, n).map(n => ({ n, pat: false })));
          S.plots = S.plots.map(() => null);
          const out = { bare: gSlots() };
          S.plots[0] = { k: 'watch', l: 3, hp: 180 };
          S.plots[1] = { k: 'watch', l: 1, hp: 0 }; // (wrecked)
          out.tower = gSlots();
          put(6);
          defFix();
          out.kept = guards().join() === names.slice(0, 5).join();
          S.plots[0].hp = 0;
          defFix();
          out.wrecked = guards().length;
          // Nobody guards from jail, from the Mist, or while they work or cook.
          put(3);
          S.trip = { team: [names[0]] };
          S.lodge.chefs = [names[1]];
          defFix();
          out.away = guards().join() === names[2];
          delete S.trip;
          S.lodge.chefs = [];
          put(3);
          S.bench[0].jail = { debt: 7, at: worldNow() + DAY };
          S.plots[2] = { k: 'farm', l: 1, hp: 100, w: [names[2]] };
          defFix();
          out.jailed = guards().join() === names[1];
          return out;
        });
        eq(r, { bare: 3, tower: 5, kept: true, wrecked: 3, away: true, jailed: true });
      }),

  'those who get in kill up to half the residents, never the last one, and hit buildings by how many they are':
    () =>
      withGame({ seed: 'inside' }, async game => {
        await game.found(1);
        const r = await game.evaluate(() => {
          const blows = [],
            // What a break does to a town of `pop` with these many strong buildings.
            raid = (f, pop, n = 5, hp = 1e6) => {
              S.pop = pop;
              S.lodge.hp = 0;
              S.plots = S.plots.map((p, i) => (i < n ? { k: 'farm', l: 1, hp } : null));
              const said = breakDamage(f);
              return { left: S.pop, lost: S.plots.map(p => (p ? hp - p.hp : 0)), said };
            };
          const out = {
            all: raid(1, 100).left,
            half: raid(0.5, 100).left,
            few: raid(0.1, 9).left,
            last: raid(1, 1).left,
            two: raid(1, 2).left,
            none: raid(0, 100),
          };
          // The blows: one building takes them all.
          const sum = f => {
            let got = 0;
            for (let i = 0; i < 200; i++) got += raid(f, 100, 1).lost[0];
            return got / 200;
          };
          Object.assign(S.def, { wall: 0 });
          S.b.watch = 0;
          out.full = sum(1);
          out.third = sum(1 / 3);
          out.least = sum(0.01);
          for (let i = 0; i < 200; i++) blows.push(raid(0.01, 100, 1).lost[0]);
          out.blow = [Math.min(...blows), Math.max(...blows)];
          const soft = (wall, watch) => {
            S.def.wall = wall;
            S.b.watch = watch;
            return Math.round(dmul() * 1000) / 1000;
          };
          out.walls = [soft(0, 0), soft(3, 0), soft(0, 5), soft(3, 5), soft(10, 10)];
          soft(5, 0);
          out.behind = sum(1);
          soft(0, 0);
          // Wrecked buildings are not hit again.
          const low = raid(1, 100, 3, 10);
          out.wrecked = [low.lost.slice(0, 3), low.said.includes(t('def.wreckedMany', { n: 3 }))];
          return out;
        });
        eq([r.all, r.half, r.few], [50, 75, 8], 'residents left when all, half, a tenth get in');
        eq([r.last, r.two], [1, 1], 'someone always lives');
        eq([r.none.left, r.none.said], [100, ''], 'nobody in, nothing lost');
        // At level 1 a blow is 48, give or take 30%; six of them if every invader gets in.
        ok(r.blow[0] >= 33 && r.blow[1] <= 63 && r.blow[1] > 55, 'one blow: ' + r.blow);
        const near = (got, want, why) => ok(Math.abs(got / want - 1) < 0.05, `${why}: ${got}`);
        near(r.full, 6 * 48, 'all of them: six blows');
        near(r.third, 2 * 48, 'a third: two');
        near(r.least, 48, 'one at the least');
        eq(r.walls, [1, 0.76, 0.8, 0.608, 0.4], 'walls and watchtowers soften it, to 40% at most');
        near(r.behind, 6 * 48 * 0.6, 'behind five levels of walls');
        eq(r.wrecked, [[10, 10, 10], true], 'three wrecked, each for what it had');
      }),

  'each level of the walls costs its number times 40 wood, 80 stone and the same crystals': () =>
    withGame(async game => {
      const r = await game.evaluate(() => [wallCost(1), wallCost(3), COST.wall]);
      eq(r[0], { wood: 40, stone: 80, crystals: r[2] });
      eq(r[1], { wood: 120, stone: 240, crystals: 3 * r[2] });
    }),
};
