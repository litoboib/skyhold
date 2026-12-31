// The game closed and opened again on the goblin road, and other moments in which somebody is out while the town
// lives on: nobody is lost, and nobody is in two places.
const { withGame, eq } = require('./lib');

/* global play, reopened */
// Set up in the game: play(ms) is so much real time with the page open; reopened() closes and opens the game as
// js/main.js does.
function tools() {
  let now = Date.now();
  Date.now = () => now;
  Object.assign(globalThis, {
    play(ms) {
      for (; ms > 0; ms -= 30000) {
        now += Math.min(ms, 30000);
        worldNow();
        if (!RUN.busy) hapTick();
      }
    },
    reopened() {
      save();
      // (Nothing of the battle is left, as in a page just opened; the same in Node and in the built game.)
      raidForget();
      RUN.busy = false;
      setS(load());
      lodgeFix();
      jobFix();
      hapTick();
      recoverMist();
      backToWork();
      finishLoad();
      if (S.road?.run) roadResume();
    },
  });
  S.clearedAt = worldNow() + 90 * DAY;
  S.hapT = worldNow();
}
const road = async (n, fn) => {
  let value;
  await withGame(
    {
      seed: 'roadhome',
      query: '?road=goblins',
      init: () => {
        if (!window.location) window.location = { search: '?road=goblins' };
      },
    },
    async game => {
      await game.found(n);
      await game.evaluate(tools);
      value = await game.evaluate(fn);
    },
  );
  return value;
};

module.exports = {
  'whoever falls on the road is named, whether all fall, the rest go on, or the rest go home':
    async () => {
      const r = await road(2, async () => {
        const out = {},
          fell = us => us.forEach(u => Object.assign(u, { hp: 0, dead: true })),
          calm = () => {
            R.gobs = [];
            R.units.forEach(u => (u.calm = RAID.calm));
          };
        roadSetOut();
        const [a, b, c] = R.units;
        R.lead = a;
        fell([c]);
        calm();
        Object.assign(a, R.map.exit);
        roadTravel();
        out.on = [
          R.road.i,
          R.msg.includes(c.name),
          R.msgT > 3,
          S.champs.some(x => x.name === c.name),
        ];
        const [, d] = R.units;
        R.lead = R.units[0];
        fell([d]);
        calm();
        Object.assign(R.lead, R.map.entrance);
        roadTravel(true);
        out.home = [
          R.over,
          R.result.includes(b.name),
          R.result.includes(a.name),
          !!S.road.run,
          RUN.busy,
        ];
        raidClose();
        roadSetOut();
        fell(R.units);
        roadStep();
        out.lost = [R.over, R.result.includes(a.name), !!S.road.run];
        return out;
      });
      eq(r.on, [1, true, true, false]);
      eq(r.home, [true, true, false, false, false]);
      eq(r.lost, [true, true, false]);
    },
  'whose last day for the tax runs out on the road goes to jail at home, and is never buried':
    async () => {
      const r = await road(0, async () => {
        allC().forEach((c, i) => {
          c.life = { coin: i === 1 ? 0 : 900000, trust: 0, training: 0, room: 'x' };
          c.tax = { at: worldNow() + (i === 1 ? 0.9 : 20) * DAY };
        });
        const names = allC().map(c => c.name),
          poor = S.champs[1];
        play(1000);
        taxTold(taxAsk());
        play(57 * 60000);
        roadSetOut();
        play(6 * 60000);
        R.units.forEach(u => (u.calm = 99));
        reopened();
        const out = [R.units.filter(u => !u.dead).length, !!S.champs[1].jail];
        R.gobs.forEach(g => (g.aggro = false));
        R.units.forEach(u => (u.calm = 99));
        Object.assign(R.lead, R.map.entrance);
        roadTravel(true);
        play(60000);
        const lives = allC().map(c => c.name);
        return [
          out,
          names.every(n => lives.includes(n)),
          !!S.champs.concat(S.bench).find(c => c.name === poor.name)?.jail,
          S.fallen?.length || 0,
        ];
      });
      eq(r, [[3, false], true, true, 0]);
    },
  'a walk saved with someone who is in jail by now goes on without them': async () => {
    const r = await road(0, async () => {
      roadSetOut();
      save();
      const c = S.champs[0];
      c.jail = { at: worldNow(), debt: 1000 };
      RUN.busy = false;
      const went = roadResume(),
        lead = R.units.includes(R.lead) && !R.lead.dead;
      R.units.forEach(u => (u.calm = 99));
      Object.assign(R.lead, R.map.entrance);
      return [
        went,
        lead,
        R.units.length,
        roadTravel(true),
        allC().includes(c),
        S.fallen?.length || 0,
      ];
    });
    eq(r, [true, true, 2, true, true, 0]);
  },
  'their work waits through every reopening on the road, and is told of once': async () => {
    const r = await road(0, async () => {
      S.manaCrystals = 9999;
      Object.assign(S.res, { wood: 999, stone: 999 });
      buildOrRaise(0, 'farm');
      const n = S.champs[0].name;
      S.plots[0].w = [n];
      roadSetOut();
      for (let i = 0; i < 3; i++) reopened();
      const out = [S.plots[0].w.length, S.posts.length];
      const told = ledger().news.filter(x => x.line === t('work.left', { names: n })).length;
      R.units.forEach(u => (u.calm = 99));
      Object.assign(R.lead, R.map.entrance);
      roadTravel(true);
      return [out, told, S.plots[0].w.includes(n)];
    });
    eq(r, [[0, 1], 1, true]);
  },
  'a party that falls on the road leaves nothing to resume': async () => {
    const r = await road(1, async () => {
      roadSetOut();
      save();
      R.units.forEach(u => raidFall(u, 'x'));
      roadStep();
      reopened();
      return [!!S.road.run, RUN.busy, S.champs.length, S.fallen.length];
    });
    eq(r.slice(0, 2), [false, false]);
    eq(r[3], 3);
  },
  'a find on the road pays the same however many battles were won that day': async () => {
    const r = await road(0, () => {
      S.dayWins = { day: dayId(), n: 6 };
      roadSetOut();
      const c = R.map.chests.find(x => x.find && !(x.guard >= 0));
      const had = S.manaCrystals || 0;
      Object.assign(R.lead, { x: c.x, y: c.y });
      for (let i = 0; i < 40 && !c.open; i++) delveStep(0.05);
      // (Half of what comes in is put by for the portal.)
      return [c.open, (S.manaCrystals || 0) - had];
    });
    eq(r, [true, 5]);
  },
  'whoever is out in the Mist shares no meal with those at home': async () => {
    const r = await road(1, () => {
      const home = S.bench[0];
      S.res.food = 5000;
      for (const c of S.champs) relAdd(c.name, home.name, 70);
      fight(1, { fed: 7 });
      tripLeave();
      S.evts = [];
      for (let i = 0; i < 400; i++) bfEvents();
      return S.evts.filter(e => e.a === home.name || e.b === home.name).length;
    });
    eq(r, 0);
  },
  'the work of a party that has just set out for the Mist is in the save with them': async () => {
    const r = await road(0, () => {
      S.manaCrystals = 9999;
      Object.assign(S.res, { food: 500, wood: 999, stone: 999 });
      buildOrRaise(0, 'farm');
      S.plots[0].w = [S.champs[0].name];
      save();
      fight(1, { fed: 7 });
      const kept = JSON.parse(localStorage.getItem('skyhold'));
      return [!!kept.trip, kept.posts?.length];
    });
    eq(r, [true, 1]);
  },
  'a husband or wife grieves for more than a friend': async () => {
    const r = await road(0, () => {
      const [a, b] = S.champs;
      resident(a).partner = b.name;
      resident(b).partner = a.name;
      a.life.married = b.life.married = true;
      relAdd(a.name, b.name, 90);
      bury([b], { by: 'x' });
      return griefFor(b.name, 1).includes(t('rel.griefWed', { name: a.name, dead: b.name }));
    });
    eq(r, true);
  },
};
