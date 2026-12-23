// Herbs and ore without the Wildgate: what trips into the Mist find, and the town's herb garden
// and quarry.
const { withGame, eq, ok } = require('./lib');

// A party out in the Mist with nothing to fight, standing still.
const out = game =>
  game.evaluate(() => {
    Object.assign(S.res, { food: 60, wood: 60, stone: 0, herbs: 0, ore: 0 });
    fight(1, {});
    tripLeave();
    for (const g of trip().gobs) Object.assign(g, { dead: true, downAt: 1e9 });
  });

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
          const q = S.tripReport;
          raidClose();
          return [q.win, q.herbs, q.ore, S.res.herbs, S.res.ore];
        }, win);
      eq(await end(true), [true, 20, 10, 21, 10], 'home');
      eq(await end(false), [false, 0, 0, 1, 0], 'lost');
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
};
