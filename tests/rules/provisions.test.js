// What a party meets out in the Mist whatever it does (js/mist.js): its meals and its hunger, how
// strong and how rich the monsters are, what comes back behind it, the weather, and the watchtower.
// (What it packs is in packing.test.js, what a gathering site gives in gather.test.js.)
const { withGame, eq, ok } = require('./lib');

/* global away, pass */
// away(pack): a party out in the Mist, watched by nobody. pass(r, hours, each): lets that many
// hours of the trip go by, nothing happening but what the land and the stomach do, calling each(hour)
// after every tenth of an hour.
function setting() {
  const now = Date.now();
  Date.now = () => now;
  Object.assign(globalThis, {
    away(pack = {}) {
      S.res.food = S.res.wood = 200;
      fight(1, pack);
      tripLeave();
      return trip();
    },
    pass(r, hours, each = () => {}) {
      const h = r.mist.hour,
        from = Math.round((r.t / h) * 10);
      withBattle(r, () => {
        for (let i = from + 1; i <= from + hours * 10; i++) {
          r.t = (i * h) / 10;
          mistMeals(r, h / 10);
          each(i / 10);
        }
      });
    },
  });
}

module.exports = {
  'with less food than days they go hungry on the day the player is told, and starve 34 hours later':
    () =>
      withGame({ seed: 'less food' }, async game => {
        await game.found(2);
        await game.evaluate(setting);
        const out = await game.evaluate(() => {
          const lives = {};
          for (const fed of [7, 6, 2]) {
            const r = away({ fed }),
              had = r.units.map(u => u.hp);
            let hungry = null,
              hurt = false;
            const fell = [];
            pass(r, 168, hour => {
              if (hungry === null && r.units.some(u => u.unfed)) hungry = hour;
              for (const u of r.units)
                if (u.dead && !fell.some(f => f[0] === u.name)) fell.push([u.name, hour]);
              hurt ||= r.units.some((u, i) => !u.dead && u.hp !== had[i]);
            });
            lives[fed] = {
              hungry,
              hurt,
              fell: fell.map(f => f[1]),
              left: r.mist.rations,
              bar: r.units.map(u => Math.round(u.hunger ?? 100)),
              told: r.mist.log.map(l => l.text),
              names: r.units.map(u => u.name),
            };
            raidForget();
            delete S.trip;
            for (const c of allC()) delete c.restUntil;
          }
          return { lives, goneText: t('trip.foodGone') };
        });
        const { 7: full, 6: thin, 2: low } = out.lives;
        eq(
          [full.hungry, full.fell, full.left],
          [null, [], 0],
          'food for every day: none is missed',
        );
        // The first meal is at noon of the first day (hour 12), and then there is one every day.
        eq([thin.hungry, thin.fell], [156, []], 'a day short: hungry on day 7, and home in time');
        eq(thin.bar, [64, 64, 64], '3 of 100 an hour for the last 12 hours');
        eq(low.hungry, 60, 'food for 2 days: hungry on day 3');
        eq(low.fell.length, 3, 'nobody lives without food');
        ok(
          low.fell.every(h => h > 60 + 33 && h <= 60 + 34),
          'they starve within the 34th hour: ' + low.fell,
        );
        eq(
          [full.hurt, thin.hurt, low.hurt],
          [false, false, false],
          'meals and hunger leave health be',
        );
        ok(low.told.includes(out.goneText), 'the player is told that the food is gone');
        for (const n of low.names)
          ok(
            low.told.some(s => s.includes(n + ' has starved')),
            'the player is told that ' + n + ' starved',
          );
      }),

  'a meal is one food each, the hungriest first; it ends their hunger and heals nobody': () =>
    withGame({ seed: 'meals' }, async game => {
      await game.found(2);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const r = away(),
          m = r.mist,
          meal = (food, hungers, dead = -1) => {
            m.rations = food;
            r.units.forEach((u, i) =>
              Object.assign(u, {
                hunger: hungers[i],
                unfed: hungers[i] < 100,
                hp: 7,
                mp: 3,
                dead: i === dead,
              }),
            );
            m.nextMeal = r.t; // (now)
            withBattle(r, () => mistMeals(r, 0));
            return [
              m.rations,
              r.units.map(u => u.hunger),
              r.units.map(u => u.unfed),
              r.units.every(u => u.hp === 7 && u.mp === 3),
              r.msg,
            ];
          },
          next = m.nextMeal / m.hour;
        const out = {
          one: meal(1, [50, 20, 80]),
          two: meal(2, [50, 20, 80]),
          all: meal(9, [50, 20, 80]),
          fallen: meal(2, [50, 20, 80], 1),
          days: (() => {
            m.rations = 7;
            r.units.forEach(u => (u.dead = false));
            return foodDays(r);
          })(),
          next,
        };
        return { ...out, short: t('trip.foodShort'), gone: t('trip.foodGone') };
      });
      eq(r.next, 12, 'the first meal');
      eq(r.one.slice(0, 4), [0, [50, 100, 80], [true, false, true], true], 'one food');
      eq(r.one[4], r.gone, 'it was the last');
      eq(r.two.slice(0, 4), [0, [100, 100, 80], [false, false, true], true], 'two');
      eq(r.all.slice(0, 4), [6, [100, 100, 100], [false, false, false], true], 'enough for all');
      eq(r.fallen.slice(0, 2), [0, [100, 20, 100]], 'the fallen eat nothing');
      eq(r.days, 2, '7 food lasts three of them 2 days');
    }),

  'what they slew or emptied is back after 48 hours, out of their sight; bosses and quarry never are':
    () =>
      withGame({ seed: 'refill' }, async game => {
        await game.found(2);
        await game.evaluate(setting);
        const r = await game.evaluate(() => {
          const r = away(),
            m = r.mist,
            at = (x, y) => r.units.forEach((u, i) => Object.assign(u, { x: x + i * 20, y }));
          Object.assign(m, { rations: 1e6, contract: null });
          // The party stands by one monster; another, a boss, a contract's quarry and a gathering
          // site lie more than 500 away from it.
          const far = (a, b) => Math.hypot(a.hx - b.hx, a.hy - b.hy) > 700,
            plain = r.gobs.filter(g => !g.boss),
            near = plain[0],
            away_ = plain.filter(g => far(g, near)),
            [gone, quarry] = away_,
            boss = r.gobs.find(g => g.boss && far(g, near)),
            site = r.map.chests.find(c => Math.hypot(c.x - near.hx, c.y - near.hy) > 700);
          at(near.hx, near.hy);
          quarry.elite = 'The quarry';
          for (const g of [near, gone, quarry, boss])
            Object.assign(g, { dead: true, hp: 0, crystals: 0, aggro: true, x: 5, y: 5 });
          r.map.camps[gone.camp].freed = true;
          const empty = { open: true, leftWood: 0, leftStone: 0, leftHerbs: 0, leftOre: 0 },
            here = { x: near.hx, y: near.hy };
          Object.assign(site, empty);
          r.map.chests.push(Object.assign(here, empty));
          const back = {},
            from = r.t / m.hour,
            look = hour => {
              // (As it comes back: a moment later it may be roaming again.)
              if (!gone.dead && !back.gone)
                back.as = [
                  gone.hp === gone.max,
                  gone.x === gone.hx,
                  gone.y === gone.hy,
                  gone.aggro,
                ];
              for (const [k, there] of Object.entries({
                near: !near.dead,
                gone: !gone.dead,
                quarry: !quarry.dead,
                boss: !boss.dead,
                site: !site.open,
                here: !here.open,
              }))
                if (there) back[k] ??= Math.round((hour - from) * 10) / 10;
            };
          pass(r, 60, look);
          const early = { ...back };
          at(near.hx, near.hy - 495);
          pass(r, 1, look);
          const within = [back.near, back.here];
          at(near.hx, near.hy - 540);
          pass(r, 30, look);
          return {
            early,
            within,
            back,
            freed: r.map.camps[gone.camp].freed,
            carries: [0, TRIP.crystals.each * (1 + band(r.map, r.map.camps[gone.camp]))].includes(
              gone.crystals,
            ),
            site: ['leftWood', 'leftStone', 'leftHerbs', 'leftOre'].filter(k => k in site),
          };
        });
        // (The land is looked over five times an hour, and first an hour after the landing.)
        const about48 = h => h >= 48 && h <= 49.5;
        ok(about48(r.early.gone), 'a slain monster: ' + r.early.gone);
        ok(about48(r.early.site), 'an emptied site: ' + r.early.site);
        // (undefined: not back)
        eq(r.within, [undefined, undefined], 'neither while the party is within 500');
        ok(r.back.near > 60 && r.back.here > 60, 'but once it has left: ' + r.back.near);
        eq([r.back.boss, r.back.quarry], [undefined, undefined], 'a boss, a quarry');
        eq(r.back.as, [true, true, true, false], 'whole again, at its post, and calm');
        eq([r.freed, r.carries], [false, true], 'its camp is held again; it carries what any may');
        eq(r.site, [], 'the site is as full as a new one');
      }),

  'the deeper a camp, the stronger and the richer its monsters': () =>
    withGame({ seed: 'depth' }, async game => {
      await game.found(2);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const byDepth = [0, 1, 2, 3].map(() => ({ hp: [], atk: [], carried: new Set() }));
        let carrying = 0,
          all = 0;
        const bosses = new Set();
        for (let i = 0; i < 12; i++) {
          const r = away();
          for (const g of r.gobs) {
            if (g.boss) {
              bosses.add(g.crystals);
              continue;
            }
            const K = MONSTER[g.k],
              d = byDepth[band(r.map, r.map.camps[g.camp])];
            d.hp.push(g.max / (K.hp || 1));
            d.atk.push(g.atk / (K.atk || 1));
            if (g.crystals) d.carried.add(g.crystals);
            carrying += g.crystals > 0;
            all++;
          }
          raidForget();
          delete S.trip;
          for (const c of allC()) delete c.restUntil;
        }
        const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
        return {
          hp: byDepth.map(d => mean(d.hp) / mean(byDepth[1].hp)),
          atk: byDepth.map(d => mean(d.atk) / mean(byDepth[1].atk)),
          carried: byDepth.map(d => [...d.carried]),
          share: carrying / all,
          bosses: [...bosses],
        };
      });
      const like = (got, want, why) =>
        got.forEach((x, i) => ok(Math.abs(x - want[i]) < 0.04, `${why}, depth ${i}: ${x}`));
      like(r.hp, [0.65, 1, 1.5, 2.2], 'health');
      like(r.atk, [0.65, 1, 1.4, 1.9], 'attack');
      eq(r.carried, [[25], [50], [75], [100]], 'crystals on those that carry any');
      eq(r.bosses, [300], 'on a boss, always');
      ok(Math.abs(r.share - 0.14) < 0.05, 'about one in seven carries some: ' + r.share);
    }),

  'it rains, or snows in the frozen east, for a third of every 16 hours; every other half day is night':
    () =>
      withGame({ seed: 'sky' }, async game => {
        await game.found(1);
        await game.evaluate(setting);
        const r = await game.evaluate(() => {
          const r = away(),
            skies = { woods: '', frost: '' },
            nights = [];
          r.mist.rations = 1e6;
          for (const [land, x] of [
            ['woods', r.map.divide - 200],
            ['frost', r.map.divide + 200],
          ]) {
            r.t = 0;
            r.mist.nextMeal = 1e9;
            pass(r, 48, hour => {
              r.lead.x = x;
              skies[land] += r.mist.weather[0];
              if (land === 'woods' && hour % 1 === 0.5) nights.push(+nightAt(r));
            });
          }
          return { skies, nights };
        });
        for (const [land, wet] of [
          ['woods', 'R'],
          ['frost', 'B'],
        ]) {
          // (The first tenth of an hour still has the sky of where they stood before.)
          const s = r.skies[land].slice(1),
            share = [...s].filter(x => x === wet).length / s.length;
          ok(Math.abs(share - 1 / 3) < 0.02, `${land}: wet for ${share} of the time`);
          ok(/^[CRB]+$/.test(s) && !s.includes(wet === 'R' ? 'B' : 'R'), `${land}: ${s}`);
          eq(s.match(new RegExp(wet + '+', 'g')).length, 3, 'once in every 16 hours');
        }
        const half = n => Array(12).fill(n);
        eq(r.nights, [...half(0), ...half(1), ...half(0), ...half(1)], 'they land at dawn');
      }),

  'a watchtower costs 6 wood and 100 crystals, once, and warns 4 seconds before hunters come': () =>
    withGame({ seed: 'warned' }, async game => {
      await game.found(1);
      await game.evaluate(setting);
      const r = await game.evaluate(() => {
        const can = (wood, crystals, watchtower) =>
          canBuildTower({ res: { wood }, manaCrystals: crystals, watchtower });
        const out = {
          can: [can(6, 100), can(5, 100), can(6, 99), can(60, 1000, true)],
        };
        const r = away(),
          m = r.mist,
          words = [t('raid.mist.tower1', { left: 4 }), t('raid.mist.tower2', { left: 4 })];
        // (Everyone out of reach of everyone, so that nothing else is said in the same moment.)
        for (const g of r.gobs) Object.assign(g, { x: 1e5, y: 1e5, hx: 1e5, hy: 1e5, spd: 0 });
        const warnings = (tower, lantern, hour) => {
          for (const g of r.gobs) Object.assign(g, { aggro: false, hunting: false });
          S.watchtower = tower;
          Object.assign(m, { lantern, rollAt: 1e9, nextMeal: 1e9, warned: 0 });
          r.t = hour * m.hour;
          m.hunt = r.t + 6;
          const told = [];
          withBattle(r, () => {
            for (let i = 0; i < 119; i++) {
              r.msg = '';
              for (const u of r.units) Object.assign(u, { hp: u.max, dead: false });
              raidStep(0.05);
              if (words.includes(r.msg)) told.push([words.indexOf(r.msg) + 1, m.hunt - r.t]);
            }
          });
          return told;
        };
        out.day = warnings(true, false, 26);
        out.night = warnings(true, false, 38);
        out.lit = warnings(true, true, 38);
        out.none = warnings(false, false, 38);
        return out;
      });
      eq(r.can, [true, false, false, false], 'who can build one');
      for (const [when, n] of [
        ['day', 1],
        ['night', 2],
        ['lit', 1],
      ]) {
        eq(r[when].length, 1, when + ': warned once');
        eq(r[when][0][0], n, when + ': how many come');
        ok(Math.abs(r[when][0][1] - 4) < 0.1, `${when}: ${r[when][0][1]} seconds before`);
      }
      eq(r.none, [], 'without a tower, no warning');
    }),
};
