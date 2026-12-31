// Work in the town (prodHour in js/town.js): what a farm, a smithy and a patrol bring
// in each hour, and what makes it more or less. (The herb garden and the quarry are in
// gather.test.js, the inn's cooks in keeping.test.js, brewing in
// potions.test.js, wages in money.test.js.)
const { withGame, eq, ok } = require('./lib');

/* global sky, plot */
// sky(k): an hour with this weather begins, at noon if there is one. plot(...): the town's only
// building, with these workers.
function setting() {
  const now = Date.now();
  Date.now = () => now;
  WANDER.find = 0; // (a stroller could bring something in)
  Object.assign(globalThis, {
    sky(k) {
      const day = new Date(2026, 0, 1, 12).getTime();
      for (let i = 0; i < 4 * 364; i++) {
        setWorld(day + i * 6 * 36e5);
        if (wxNow().k === k) return true;
      }
      return false;
    },
    plot(k, l, workers, more = {}) {
      S.plots = S.plots.map(() => null);
      S.def.guards = [];
      S.lodge.rooms = S.lodge.rooms.map(() => null); // (no guests to feed)
      S.lodge.chefs = [];
      for (const c of allC()) Object.assign(c, { star: 1, sk: {} });
      return (S.plots[0] = { k, l, hp: 100, w: workers.map(c => c.name), ...more });
    },
  });
}

module.exports = {
  'a farm hand grows 3 food an hour: more with stars, skill and the farm’s level, and by the weather':
    () =>
      withGame({ seed: 'farm' }, async game => {
        await game.found(4);
        await game.evaluate(setting);
        const r = await game.evaluate(() => {
          const [a, b] = S.bench,
            grows = (weather, l, workers, change = () => {}) => {
              if (!sky(weather)) return weather + ' never comes';
              const p = plot('farm', l, workers);
              change(p);
              const had = S.res.food;
              prodHour();
              return Math.round((S.res.food - had) * 1000) / 1000;
            };
          return {
            one: grows('clear', 1, [a]),
            shown: JOB.farm.rate.x,
            two: grows('clear', 1, [a, b]),
            level3: grows('clear', 3, [a]),
            star3: grows('clear', 1, [a], () => (a.star = 3)),
            skilled: grows('clear', 1, [a], () => (a.sk = { farm: 24 })),
            nobody: grows('clear', 1, []),
            wrecked: grows('clear', 1, [a], p => (p.hp = 0)),
            rain: grows('rain', 1, [a]),
            snow: grows('snow', 1, [a]),
            heat: grows('heat', 1, [a]),
            storm: grows('storm', 1, [a]),
            learnt: (grows('clear', 1, [a]), a.sk.farm),
          };
        });
        eq(r.one, 3, 'one farm hand');
        eq(r.shown, 3, 'as the farm’s own screen says');
        eq(r.two, 6, 'two');
        eq(r.level3, 3.9, '15% more for each level of the farm');
        eq(r.star3, 3.6, '10% more for each star');
        eq(r.skilled, 3.3, '10% more for each level of skill');
        eq([r.nobody, r.wrecked], [0, 0], 'nobody at work, or a wrecked farm');
        eq([r.rain, r.snow, r.heat, r.storm], [3.75, 2.1, 2.55, 2.25], 'rain, snow, heat, storm');
        eq(r.learnt, 1, 'an hour learnt');
      }),

  'a smith makes a piece of gear in 3 hours, for 3 ore and 2 wood': () =>
    withGame({ seed: 'crafts' }, async game => {
      await game.found(4);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const a = S.bench[0],
          plenty = { wood: 100, ore: 100 },
          // How many are made after each of these hours of work, and what is left then.
          works = (hours, res) => {
            const p = plot('smithy', 1, [a]);
            Object.assign(S.res, res);
            S.stash = [];
            const made = [];
            for (let i = 0; i < hours; i++) {
              a.sk = {}; // (no faster for having learnt)
              sky('clear');
              prodHour();
              made.push(S.stash.length);
            }
            return { made, left: [S.res.wood, S.res.ore], told: p.made || 0 };
          },
          out = { smith: works(7, plenty) };
        // Nothing to work with for days: 5 pieces' worth of work waits, and no more.
        const idle = works(60, { ore: 2, wood: 9 });
        out.idle = [idle.made.at(-1), ...idle.left];
        Object.assign(S.res, plenty);
        prodHour();
        out.later = S.stash.length;
        out.shown = JOB.smithy.rate.x;
        return out;
      });
      eq(r.smith.made, [0, 0, 1, 1, 1, 2, 2], 'hour by hour');
      eq(r.smith.left, [96, 94], 'the wood and ore of two pieces');
      eq(r.smith.told, 2, 'and the smithy tells how many');
      eq(r.idle, [0, 9, 2], 'one ore short: nothing is made, and nothing is used up');
      eq(r.later, 5, 'the work done meanwhile was not all lost');
      ok(Math.abs(r.shown - 1 / 3) < 1e-9, 'as the smithy’s own screen says');
    }),

  'a patrol finds 3 to 8 wood or stone about once in 15 hours, but nothing in a storm or fog': () =>
    withGame({ seed: 'patrol' }, async game => {
      await game.found(4);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const g = S.bench[0],
          finds = (weather, pat, hours) => {
            plot('farm', 1, []);
            const got = [];
            for (let i = 0; i < hours; i++) {
              sky(weather);
              S.def.guards = [{ n: g.name, pat }];
              const had = { ...S.res };
              prodHour();
              for (const k of ['wood', 'stone'])
                if (S.res[k] !== had[k]) got.push(S.res[k] - had[k]);
            }
            return got;
          };
        S.def.found = {};
        const clear = finds('clear', true, 1500),
          told = Object.values(S.def.found).reduce((a, b) => a + b, 0);
        return {
          clear,
          told,
          storm: finds('storm', true, 200).length,
          fog: finds('fog', true, 200).length,
          watch: finds('clear', false, 200).length,
        };
      });
      // (1500 hours: 100 finds expected, and more than 60 or fewer than 140 one time in 20,000.)
      ok(r.clear.length > 60 && r.clear.length < 140, 'finds in 1500 hours: ' + r.clear.length);
      eq([Math.min(...r.clear), Math.max(...r.clear)], [3, 8], 'each find');
      eq(
        r.told,
        r.clear.reduce((a, b) => a + b, 0),
        'the screen tells what they found so far',
      );
      eq([r.storm, r.fog, r.watch], [0, 0, 0], 'in a storm, in fog, and a guard on watch');
    }),

  'a rune takes 6 times in 10, more with the best apprentice’s study and own element, and never surely':
    () =>
      withGame({ seed: 'runes' }, async game => {
        await game.found(4);
        const r = await game.evaluate(() => {
          const [a, b] = S.bench,
            // The apprentices' levels of study (24 hours each), and the element of the first.
            chance = (levels, el) => {
              [a, b].forEach((c, i) =>
                Object.assign(c, {
                  el: i ? 'earth' : el,
                  sk: { arcane: 24 * ((levels[i] || 1) - 1) },
                }),
              );
              return Math.round(1000 * enchChance([a, b].slice(0, levels.length), 'fire')) / 1000;
            };
          const out = {
            none: enchChance([], 'fire'),
            novice: chance([1], 'water'),
            studied: chance([5], 'water'),
            best: chance([2, 5], 'water'),
            own: chance([1], 'fire'),
            // Their own element counts only for the best of them.
            lesser: chance([2, 5], 'fire'),
            most: chance([10], 'fire'),
            cost: [4, 20].map(p => enchCost({ k: 'ring', p })),
            shown: [price(160), price(400)],
          };
          // And that is how often it does take.
          const tower = { k: 'tower', l: 1, w: [a.name], hp: 100 },
            it = newItem(4);
          chance([1], 'water');
          let took = 0;
          for (let i = 0; i < 2000; i++) {
            S.manaCrystals = S.res.ore = 9999;
            it.r = undefined; // (nobody pays for a rune it already has)
            took += enchant(tower, it, 'fire');
          }
          out.took = took / 2000;
          return out;
        });
        eq(
          [r.none, r.novice, r.studied, r.best],
          [0, 0.6, 0.72, 0.72],
          'nobody, a novice, level 5',
        );
        eq([r.own, r.lesser, r.most], [0.7, 0.72, 0.95], 'their own element; at most 95 in 100');
        eq(
          r.cost.map(c => [c.crystals, c.ore]),
          [
            [r.shown[0], 3],
            [r.shown[1], 7],
          ],
          'stronger gear costs more',
        );
        // (2000 tries: more than 0.05 off one time in 200,000.)
        ok(Math.abs(r.took - 0.6) < 0.05, 'took: ' + r.took);
      }),

  'a building has 100 health and 40 more for each level, and helps nobody while it is wrecked':
    () =>
      withGame({ seed: 'wreck' }, async game => {
        await game.found(2);
        const r = await game.evaluate(() => {
          const c = S.champs[0],
            of = (k, hp) => {
              S.plots = S.plots.map(() => null);
              if (k) S.plots[0] = { k, l: 3, hp };
              calcB();
              const s = stats(c);
              return [s.hp, s.atk];
            };
          return {
            health: [1, 2, 10].map(l => maxHp({ l })),
            bare: of(''),
            barracks: [of('barracks', 1), of('barracks', 0)],
            forge: [of('forge', 1), of('forge', 0)],
          };
        });
        eq(r.health, [100, 140, 460], 'at levels 1, 2 and 10');
        const { bare, barracks, forge } = r;
        ok(barracks[0][0] > bare[0] && barracks[0][1] === bare[1], 'barracks give health');
        ok(forge[0][1] > bare[1] && forge[0][0] === bare[0], 'a forge gives attack');
        eq([barracks[1], forge[1]], [bare, bare], 'wrecked, they give nothing');
      }),

  'what is said of a champion’s day: guard, chef, jail, the Mist, a job or free time; and who may work':
    () =>
      withGame({ seed: 'whatjob' }, async game => {
        await game.found(7);
        const r = await game.evaluate(() => {
          const [chef, guard, held, hand, free] = S.bench,
            says = c => jobTxt(c);
          S.lodge.chefs = [chef.name];
          S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [hand.name] };
          S.def = { ...S.def, guards: [{ n: guard.name, pat: 1 }] };
          held.jail = { at: worldNow() + 36e5, debt: 5 };
          const at = {
              chef: says(chef),
              patrol: says(guard),
              hand: says(hand),
              free: says(free),
              held: says(held),
            },
            watch = ((S.def.guards[0].pat = 0), says(guard)),
            spare = [jobNote(free), jobNote(S.champs[0])];
          free.restUntil = worldNow() + 36e5;
          spare.push(jobNote(free) === t('trip.resting', { left: restLeft(free) }));
          delete free.restUntil;
          fight(1, {});
          return {
            at,
            watch,
            spare,
            out: says(S.champs[0]),
            want: {
              chef: t('work.chef'),
              patrol: t('work.guardPatrol'),
              hand: t('work.at', { job: JOB.farm.t, place: BLD.farm.n.toLowerCase() }),
              free: t('work.free', { what: leisureTxt(free) }),
              held: t('lodge.at.jail'),
            },
            words: [t('work.guardWatch'), t('work.inParty'), t('trip.away')],
          };
        });
        eq(r.at, r.want, 'at home');
        eq([r.watch, r.spare, r.out], [r.words[0], ['', r.words[1], true], r.words[2]], 'the rest');
      }),

  'the Magic Tower waits for its dungeon level, and nothing else does': () =>
    withGame({ seed: 'tower' }, async game => {
      const r = await game.evaluate(() => {
        const shut = n => {
          S.unlocked = n;
          return Object.keys(BLD).filter(bldLocked);
        };
        return [shut(TOWER.unlock - 1), shut(TOWER.unlock), bldLocked('farm')];
      });
      eq(r, [['tower'], [], ''], 'what cannot be built yet: before, and at that level');
    }),
};
