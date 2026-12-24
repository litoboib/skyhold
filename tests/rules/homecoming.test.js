// The end of a trip into the Mist (js/trip.js): what the party found reaches the town, who has to
// rest, and the monsters that come hunting meanwhile. (Its crystals are in money.test.js, its dead
// in death.test.js, how it counts for the inn in inn.test.js.)
const { withGame, eq, ok } = require('./lib');

/* global away, over */
// A party out in the Mist with a full pack, seen from the town; over(win) ends the trip.
function setting() {
  const now = Date.now();
  Date.now = () => now;
  Object.assign(globalThis, {
    away() {
      S.res.food = S.res.wood = 60;
      fight(1, {});
      tripLeave();
      const m = trip().mist;
      Object.assign(m, { wood: 7, stone: 5, herbs: 4, ore: 3, crystals: 90 });
      m.gear = [
        { k: 'chest', p: 9, n: 'Found coat' },
        { k: 'mana', q: 2 },
      ];
      return trip();
    },
    over(win) {
      const r = trip();
      if (!win) for (const u of r.units) Object.assign(u, { dead: true, hp: 0 });
      tripFinish(win);
    },
  });
}

module.exports = {
  'what the party gathered and found is the town’s when they come home, once, and told in the report':
    () =>
      withGame({ seed: 'brought' }, async game => {
        await game.found(1);
        await game.evaluate(setting);
        const r = await game.evaluate(() => {
          away();
          const had = { ...S.res },
            stash = S.stash.length,
            team = S.champs.map(c => c.name);
          over(true);
          const kept = JSON.parse(localStorage.getItem('skyhold')),
            gain = s => ['wood', 'stone', 'herbs', 'ore'].map(k => s.res[k] - had[k]),
            { win, home, fallen, wood, stone, herbs, ore, gear, rest } = S.tripReport,
            told = { win, all: home.join() === team.join(), fallen, rest, gear };
          // The timer goes on, and the game is opened again: nothing comes twice.
          tripTick();
          const saved = [gain(kept), kept.stash.length - stash, !!kept.trip, !!kept.mistRun];
          setS(load());
          recoverMist();
          tripTick();
          return {
            saved,
            told: { ...told, goods: [wood, stone, herbs, ore] },
            after: [gain(S), S.stash.length - stash, !!trip()],
            found: S.stash.slice(stash).map(it => it.n || it.k + it.q),
          };
        });
        eq(r.saved, [[7, 5, 4, 3], 2, false, false], 'in the town, in the same save as the end');
        eq(r.after, [[7, 5, 4, 3], 2, false], 'and only once');
        eq(r.found, ['Found coat', 'mana2'], 'in the stash');
        eq(r.told.goods, [7, 5, 4, 3], 'the report says so');
        eq([r.told.win, r.told.all, r.told.fallen, r.told.rest], [true, true, [], 30], 'and who');
        eq(r.told.gear.length, 2, 'and the gear');
      }),
  'of a party that never comes home, nothing it gathered reaches the town': () =>
    withGame({ seed: 'nothing' }, async game => {
      await game.found(1);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        away();
        // (What the dead wore may be found, by chance: here it is not.)
        for (const u of trip().units) Object.assign(u.c, { eq: {}, inv: [] });
        const had = JSON.stringify([S.res, S.stash, S.manaCrystals, S.portal]);
        over(false);
        const { win, crystals, share, wood, stone, herbs, ore, gear, home, fallen } = S.tripReport;
        return {
          same: JSON.stringify([S.res, S.stash, S.manaCrystals, S.portal]) === had,
          told: [win, crystals, share, wood, stone, herbs, ore, gear, home, fallen.length],
          last: S.last,
        };
      });
      eq(r.same, true, 'the town’s goods, stash and crystals');
      eq(r.told, [false, 0, 0, 0, 0, 0, 0, [], [], 3], 'the report promises nothing');
      eq(r.last, 'loss');
    }),
  'whoever comes home rests 30 days before the next trip; everyone else can go at once': () =>
    withGame({ seed: 'rest' }, async game => {
      await game.found(4);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const DAY = 864e5,
          tired = S.champs.slice(),
          fresh = S.bench.slice(0, 3),
          goes = () => {
            S.res.food = S.res.wood = 60;
            fight(1, {});
            const out = !!trip();
            return [out, tripWhy() !== ''];
          };
        away();
        const second = tripWhy(fresh) === t('trip.why.one');
        over(true);
        const from = worldNow(),
          rests = tired.map(c => (c.restUntil - from) / DAY),
          others = fresh.map(c => restLeft(c));
        const soon = goes();
        setWorld(from + 30 * DAY - 1000);
        const almost = goes();
        // The reserve goes instead.
        [S.champs, S.bench] = [fresh, [...tired, ...S.bench.slice(3)]];
        const instead = goes();
        over(true);
        [S.champs, S.bench] = [tired, [...fresh, ...S.bench.slice(3)]];
        setWorld(from + 30 * DAY);
        return { second, rests, others, soon, almost, instead, then: goes() };
      });
      eq(r.second, true, 'one party out there at a time');
      eq([r.rests, r.others], [Array(3).fill(30), ['', '', '']], 'days of rest');
      eq(r.soon, [false, true], 'not at once, and it says why');
      eq(r.almost, [false, true], 'nor a second before the 30 days are over');
      eq(r.instead[0], true, 'the reserve can go');
      eq(r.then[0], true, 'rested, they can go again');
    }),
  'monsters come hunting by the chance of the hour: none in the first two, twice as likely asleep':
    () =>
      withGame({ seed: 'ambush' }, async game => {
        await game.found(1);
        await game.evaluate(setting);
        const r = await game.evaluate(() => {
          const r = away(),
            m = r.mist,
            h = m.hour,
            was = { ...TRIP.ambush };
          // The hours, from the landing on, in which hunters come, with these chances for an hour.
          // (Whoever came goes back to its post at once.)
          const hunts = (chances, from, to, state = {}) => {
            Object.assign(TRIP.ambush, was, chances);
            Object.assign(m, { sleepUntil: 0, lantern: false, hunt: 1e9 }, state);
            m.rollAt = Math.max(from, was.grace) * h;
            const got = [];
            for (r.t = from * h; r.t < to * h; r.t += 1) {
              withBattle(r, () => tripAmbush(r, r.units));
              const came = r.gobs.filter(g => g.hunting);
              if (came.length) got.push([Math.floor(r.t / h), came.length]);
              for (const g of came) Object.assign(g, { hunting: false, aggro: false });
            }
            return got;
          };
          const always = { day: 1, night: 1 };
          const out = {
            chances: [was.day, was.night, was.asleep, was.grace],
            day: hunts({ day: 1, night: 0 }, 0, 24),
            night: hunts({ day: 0, night: 1 }, 0, 24),
            lit: hunts({ day: 0, night: 1 }, 0, 24, { lantern: true }),
            never: hunts({ day: 0, night: 0 }, 0, 24),
            half: hunts({ day: 0.5 }, 24, 36).length,
            asleep: hunts({ day: 0.5 }, 24, 36, { sleepUntil: 1e9 }).length,
            next: hunts(always, 30, 33).length,
          };
          // 3000 hours of daylight with the real chance.
          let n = 0;
          for (let i = 0; i < 250; i++) n += hunts({}, 24, 36).length;
          Object.assign(TRIP.ambush, was);
          return { ...out, real: n / 3000 };
        });
        const hours = (from, to, n) => Array.from({ length: to - from }, (_, i) => [from + i, n]);
        eq(r.chances, [0.1, 0.18, 2, 2], 'one hour in ten by day, more at night');
        eq(r.day, hours(2, 12, 1), 'by day: one, each hour after the second');
        eq(r.night, hours(12, 24, 2), 'at night: two');
        eq(r.lit, hours(12, 24, 1), 'at night with a lantern: one');
        eq(r.never, [], 'no chance, nobody');
        ok(r.half > 0 && r.half < 12, 'half the hours, awake: ' + r.half);
        eq([r.asleep, r.next], [12, 3], 'asleep: twice as likely, so every hour');
        ok(Math.abs(r.real - 0.1) < 0.03, 'about one hour in ten: ' + r.real);
      }),
};
