// Herbs and ore without the Wildgate: what trips into the Mist find, and the town's herb garden
// and quarry.
const { withGame, eq, ok } = require('./lib');

// A party out in the Mist with nothing to fight, standing still.
// (Its clock stands still too: on the built file the party walks on by itself between a case's
// steps, and picks up herbs of its own.)
const out = game =>
  game.evaluate(() => {
    const now = Date.now();
    Date.now = () => now;
    Object.assign(S.res, { food: 60, wood: 60, stone: 0, herbs: 0, ore: 0 });
    fight(1, {});
    tripLeave();
    for (const g of trip().gobs) Object.assign(g, { dead: true, downAt: 1e9 });
  });

// Real time stands still from before the first dice are thrown: only the days a case plays go by, so
// a busy machine does not change its dice. Always the same morning (as in days.js): the hour a town
// starts at changes who fights when, and so who is hurt.
const stopClock = () => {
  const start = new Date(2026, 0, 5, 8).getTime();
  Date.now = () => start;
};

module.exports = {
  'a gathering site gives herbs and ore beside its wood and stone, more the deeper it lies': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(2);
      await out(game);
      const r = await game.evaluate(() => {
        const r = trip(),
          m = r.mist;
        return [0, 1, 2, 3].map(zone => {
          Object.assign(m, { wood: 0, stone: 0, herbs: 0, ore: 0 });
          const c = { x: 300, y: r.map.h - (zone + 0.5) * (r.map.h / 4), open: false };
          gatherMist(r, c);
          return [m.wood + m.stone, m.herbs, m.ore, c.open];
        });
      });
      eq(
        r,
        [
          [5, 1, 0, true],
          [10, 2, 1, true],
          [15, 3, 1, true],
          [20, 4, 2, true],
        ],
        'wood and stone, herbs, ore, emptied',
      );
    }),

  'they weigh in the pack, and what does not fit waits at the site': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(2);
      await out(game);
      const r = await game.evaluate(() => {
        const r = trip(),
          m = r.mist,
          free = loadInfo(r).free;
        m.herbs = 3;
        m.ore = 2;
        const weigh = free - loadInfo(r).free;
        m.stone = loadInfo(r).free - 6 + m.stone;
        const had = m.stone,
          c = { x: 300, y: 20, open: false };
        gatherMist(r, c);
        const some = [m.herbs - 3 > 0, m.ore - 2 > 0, m.wood > 0, c.open, loadInfo(r).free];
        const all = () =>
          m.herbs - 3 + c.leftHerbs === 4 &&
          m.ore - 2 + c.leftOre === 2 &&
          m.wood + m.stone - had + c.leftWood + c.leftStone === 20;
        const kept = all();
        // Full: nothing more is taken, and nothing is lost.
        const before = JSON.stringify([m, c]);
        const full = gatherMist(r, c) === t('field.full') && before === JSON.stringify([m, c]);
        // Room again: the rest.
        m.stone -= 30;
        c.blocked = false;
        gatherMist(r, c);
        m.stone += 30;
        return { weigh, some, kept, full, rest: all() && c.open };
      });
      eq(r.weigh, 3, 'five of them weigh 3');
      eq(r.some, [true, true, true, false, 0], 'some of each');
      ok(r.kept && r.full && r.rest, 'nothing lost: ' + JSON.stringify(r));
    }),

  'a full pack is told of once at each site, however often the party walks by': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        R.gobs = [];
        const m = R.mist,
          c = R.map.chests[0],
          other = R.map.chests[1],
          // The party goes to that place; whether the full pack is told of there.
          at = (x, y) => {
            R.msgT = 0;
            for (const u of R.units) Object.assign(u, { x, y });
            delveStep(0.05);
            return R.msgT > 0 && R.msg === t('field.full');
          },
          away = () => at(c.x, c.y + 400);
        Object.assign(m, { finds: [], contract: null });
        m.stone += loadInfo(R).free;
        const told = [at(c.x, c.y), away(), at(c.x, c.y), away(), at(c.x, c.y)];
        const there = at(other.x, other.y);
        // Room again: they take some, and a pack that is full once more is told of once more.
        m.stone -= 4;
        away();
        const takes = [at(c.x, c.y), m.wood > 0];
        away();
        m.stone += loadInfo(R).free;
        return { told, there, takes, again: at(c.x, c.y) };
      });
      eq(r, {
        told: [true, false, false, false, false],
        there: true,
        takes: [false, true],
        again: true,
      });
    }),
  'a party that comes home brings them, a lost one nothing': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(4);
      const end = win =>
        game.evaluate(win => {
          for (const c of allC()) delete c.restUntil;
          Object.assign(S.res, { food: 60, wood: 60, stone: 0, herbs: 1, ore: 0 });
          fight(1, {});
          Object.assign(R.mist, { herbs: 20, ore: 10 });
          if (win) R.t = R.mist.duration;
          else for (const u of R.units) raidHurtUnit(u, 1e9, R.gobs[0], '');
          raidStep(0.05);
          const q = S.tripReport,
            told = S.journal.news.find(n => n.line.includes('Mist'))?.line;
          raidClose();
          return [q.win, q.herbs, q.ore, S.res.herbs, S.res.ore, told];
        }, win);
      const back = n => `Back from the Mist · ${n} survivors.`;
      eq(await end(true), [true, 20, 10, 21, 10, back(3)], 'home');
      eq(await end(false), [false, 0, 0, 1, 0, back(0)], 'lost');
    }),

  'a trip under way in a save from before herbs and ore carries on': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(2);
      await out(game);
      const r = await game.evaluate(() => {
        let r = trip();
        delete r.mist.herbs;
        delete r.mist.ore;
        const [half, whole] = r.map.chests;
        Object.assign(half, { leftWood: 1, leftStone: 2, blocked: true });
        half.y = whole.y = r.map.h * 0.7; // (the second zone)
        half.x = whole.x = 300;
        save();
        recoverMist();
        r = trip();
        const m = r.mist,
          load = loadInfo(r).weight,
          [a, b] = r.map.chests;
        gatherMist(r, a);
        const first = [m.wood, m.stone, m.herbs, m.ore, a.open];
        gatherMist(r, b);
        return { load: Number.isFinite(load), first, then: [m.herbs, m.ore, b.open] };
      });
      eq(r.load, true, 'the pack weighs something');
      eq(r.first, [1, 2, 0, 0, true], 'a site half emptied before has only what was left');
      eq(r.then, [2, 1, true], 'the next has herbs and ore');
    }),

  'the herb garden and the quarry give 6 for a day’s work, whoever works there': () =>
    withGame({ seed: 'steady' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        WANDER.find = 0; // (a stroller could find herbs)
        while (S.bench.length < 3) summonOne();
        const [a, b, c] = S.bench;
        Object.assign(S.res, { herbs: 0, ore: 0, food: 50 });
        b.star = 5;
        b.sk = { quarry: 240 };
        S.plots[0] = { k: 'garden', l: 1, hp: 100, w: [a.name, c.name] };
        S.plots[1] = { k: 'quarry', l: 3, hp: 100, w: [b.name] };
        jobFix();
        const workers = S.plots.slice(0, 2).map(p => p.w.length);
        const day = () => {
          const had = [S.res.herbs, S.res.ore];
          for (let h = 0; h < 24; h++) prodHour();
          return [S.res.herbs - had[0], S.res.ore - had[1]];
        };
        const both = day();
        // Nobody at work, or a wrecked building: nothing.
        S.plots[0].w = [];
        S.plots[1].hp = 0;
        const none = day();
        return {
          workers,
          both,
          none,
          skill: a.sk.herb,
          made: S.plots.slice(0, 2).map(p => p.made),
        };
      });
      eq(r.workers, [1, 1], 'one worker each, at any level');
      eq(r.both, [6, 6], 'a day of work');
      eq(r.none, [0, 0], 'no work, no herbs or ore');
      eq([r.skill, r.made], [24, [6, 6]], 'hours worked, and made so far');
    }),

  // The proof the plan asked for before the Wildgate closed (docs/proposals/NEXT_DECISIONS.md, 5b).
  // The town starts from nothing and gathers its wood and stone in the goblin town, going there
  // only when it is short of them; nobody goes on a trip, which would bring more. Everyone has work
  // from the first day, in a building or on guard, so everyone pays the tax three times by
  // themselves (docs/proposals/ECONOMY.md: nobody may be lost with steady work).
  'a town that never uses the Wildgate brews, forges and pays every tax for 90 days': () =>
    withGame({ seed: 'town', init: stopClock }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        window.skyAuto = true;
        const want = ['garden', 'quarry', 'farm', 'apoth', 'smithy'],
          at = k => S.plots.find(p => p?.k === k),
          made = k => at(k)?.made || 0,
          days = [];
        let battles = 0,
          asked = 0,
          quiet = [];
        for (let day = 0; day < 91; day++) {
          const missing = () => want.filter(k => !at(k)),
            next = missing()[0];
          if (next ? !afford(bcost(next, 0)) : S.res.wood < 10) {
            fight(1);
            // (These only bring wood and stone. How often somebody falls there is measured by npm run
            // balance; here one unlucky town in a hundred would fail the proof about work and tax.)
            for (const u of R.units) u.hp = u.max = 1e6;
            for (let n = 0; !R.over && n < 40000; n++) raidStep(0.05);
            raidClose();
            battles++;
          }
          for (const k of missing())
            if (spend(bcost(k, 0)))
              S.plots[S.plots.indexOf(null)] = { k, l: 1, hp: maxHp({ l: 1 }), w: [] };
          // Each morning the work is shared out: what the store can feed, then the gathering.
          takeOff(allC().map(c => c.name));
          const free = allC().map(c => c.name),
            work = (k, when = true) => {
              const p = at(k);
              if (when && p && free.length && !p.w.length) p.w = [free.shift()];
            };
          work('farm', S.res.food < 30);
          // From the second month on the player orders a small potion whenever the town can pay it.
          if (day === 30) quiet = [made('apoth'), S.res.herbs];
          if (day >= 30 && at('apoth') && !at('apoth').brew) brewStart(at('apoth'), 'potionS', 1);
          work('apoth', !!at('apoth')?.brew);
          work('smithy', S.res.ore >= 6);
          for (const k of want) work(k);
          for (const n of free) S.def.guards.push({ n, pat: true });
          for (let h = 0; h < 24; h++) {
            setWorld(worldNow() + 36e5);
            hapTick();
            jobFix();
            asked += taxAsk().length;
          }
          days.push([made('apoth'), made('smithy'), battles]);
        }
        return {
          quiet,
          crystals: townMoney(),
          month: days[29],
          battles,
          forged: made('smithy'),
          stash: S.stash.length,
          late: days[89].map((n, i) => n - days[79][i]),
          asked,
          bills: allC().map(c => Math.round((c.tax.at - worldNow()) / 864e5)),
          jail: allC().filter(jailed).length,
          fallen: (S.fallen || []).length,
          gate: [S.exp || null, S.lastExp || null, S.trip || null],
        };
      });
      eq(r.gate, [null, null, null], 'nobody went out');
      // The plan once promised about 3 potions a day from the garden's 6 herbs. The owner overruled
      // that (24 December 2026: potions are to be very costly, a second lifeline). Now nothing is
      // brewed until it is ordered and paid for, and what holds a town back is its crystals, not
      // its herbs. The gear is as it was: about 2 pieces a day, after the first days of building.
      eq(r.quiet[0], 0, 'no potion without an order');
      ok(r.quiet[1] >= 100, 'the herbs wait in the store: ' + r.quiet[1]);
      ok(r.month[1] >= 50, 'gear in the first month: ' + r.month);
      ok(r.stash >= r.forged, 'what the smith forged is in the stash: ' + r.stash);
      ok(r.late[1] >= 18, 'and it goes on: the last ten days made ' + r.late);
      ok(r.late[0] >= 1 && r.late[0] <= 15, 'some potions, far fewer than 3 a day: ' + r.late);
      ok(r.month[2] <= 8 && !r.fallen, `${r.month[2]} short battles, ${r.fallen} fallen`);
      // Three bills of 1,000 each, and the next comes in 29 days: nobody was even asked about.
      eq([r.asked, r.jail, r.bills], [0, 0, [29, 29, 29, 29, 29]], 'asked, in jail, next bills');
    }),
};
