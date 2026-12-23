// The portal (js/portal.js): it fills by itself, calls champions by itself, and never lets a town
// fall for good.
const { withGame, eq, ok } = require('./lib');

module.exports = {
  'the portal calls a champion by itself once it holds the price, and saves at once': () =>
    withGame({ seed: 'portal' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        S.portal = { held: 0 };
        S.manaCrystals = 0;
        const out = [portalPrice()];
        townGain(5998);
        portalHour();
        out.push([portal().held, portalWaits(), allC().length]); // one short
        townGain(2);
        portalHour();
        const c = S.bench.at(-1);
        const saved = JSON.parse(localStorage.getItem('skyhold'));
        out.push([
          [portal().held, townMoney(), allC().length, S.portal.came === c.name],
          [saved.bench.at(-1).name === c.name, saved.portal.held],
          [Object.values(c.eq).filter(Boolean).length > 1, c.lv],
        ]);
        portalHour(); // nobody else comes for nothing
        out.push([allC().length, portalPrice()]);
        return out;
      });
      eq(r[0], 3000, 'the price with four in town');
      eq(r[1], [2999, { crystals: 1, bed: '' }, 4], 'one crystal short');
      eq(
        r[2],
        [
          [0, 3000, 5, true],
          [true, 0],
          [true, 1],
        ],
        'the newcomer, the save, their kit',
      );
      eq(r[3], [5, 3750], 'afterwards');
    }),
  'a champion costs 750 for each one living in town, and never less than 1,500': () =>
    withGame(async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const three = S.champs.slice();
        return [0, 1, 2, 3, 4, 10].map(n => {
          S.champs = three.slice(0, n);
          S.bench = Array.from({ length: Math.max(0, n - 3) }, () => ({ ...three[0] }));
          return portalPrice();
        });
      });
      eq(r, [1500, 1500, 1500, 2250, 3000, 7500], 'prices');
    }),
  'the portal waits for a free bed: a cook needs none, a wrecked inn has none': () =>
    withGame(async game => {
      await game.found(2); // five champions, five beds
      const r = await game.evaluate(() => {
        S.portal = { held: 10000 };
        const n = () => {
            portalHour();
            return [allC().length, portalWaits().bed];
          },
          out = [n()];
        S.lodge.chefs = [S.bench[0].name];
        S.lodge.hp = 0;
        out.push(n());
        S.lodge.hp = 200;
        out.push(n());
        S.lodge.lv = 2;
        out.push(n());
        return [out, S.portal.held];
      });
      eq(
        r,
        [
          [
            [5, 'full'],
            [5, 'wrecked'],
            [6, 'full'],
            [7, ''],
          ],
          10000 - 3750 - 4500,
        ],
        'champions, and why it waits',
      );
    }),
  'with fewer than three free the portal draws 150 crystals a day, up to the price': () =>
    withGame(async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const three = S.champs.slice(),
          day = n => {
            S.champs = three.slice(0, n);
            S.portal = { held: 0 };
            for (let h = 0; h < 24; h++) portalHour();
            return S.portal.held;
          };
        const days = [day(3), day(2), day(1)];
        // A wrecked inn keeps them waiting, but the mist does not fill the portal past its price.
        S.lodge.hp = 0;
        for (let h = 0; h < 24 * 30; h++) portalHour();
        return [...days, S.portal.held, allC().length];
      });
      eq(r, [0, 150, 150, 1500, 1], 'three, two, one alive; a month of waiting');
    }),
  'with nobody left the days fly by, the town suffers once, and someone new comes': () =>
    withGame({ seed: 'empty' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.plots[0] = { k: 'farm', l: 2, hp: 140, w: [] };
        S.plots[1] = { k: 'smithy', l: 1, hp: 9, w: [] };
        Object.assign(S.res, { food: 500, wood: 70, herbs: 8 });
        S.ing = { carrot: 5 };
        S.portal = { held: 0 };
        S.manaCrystals = 40;
        S.breakQ = 2;
        const dead = allC().map(c => c.name);
        S.fallen = dead.map(n => ({ n, r: 'Tank', L: 1 }));
        S.champs = [];
        S.bench = [];
        const t0 = worldNow(),
          lost = [townLost(), townEmpty()];
        hapTick(); // (up to date)
        let secs = 0,
          news = 0;
        while (!allC().length && secs < 200) {
          secs++;
          skipDays();
          checkBreak();
          hapTick();
          if (secs === 5) S.res.food = 3; // (it spoils once, not every hour)
        }
        news = S.journal.news.filter(n => n.line === t('lost.empty.news')).length;
        const c = allC()[0];
        return {
          lost,
          secs,
          days: Math.round((worldNow() - t0) / 864e5),
          stores: [S.res.food, S.ing, S.res.wood, S.res.herbs, S.manaCrystals],
          hp: [S.plots[0].hp, S.plots[1].hp, S.lodge.hp],
          alive: [allC().length, dead.includes(c.name), c.lv, S.fallen.length],
          calm: [S.breakQ, worldNow() - S.clearedAt < 36e5 * 5],
          after: [skipDays(), S.portal.empty, S.portal.held, news],
        };
      });
      eq(r.lost, [false, true], 'the town has not fallen: it is empty');
      ok(r.secs >= 55 && r.secs <= 65, 'about a minute: ' + r.secs + ' seconds');
      eq(r.days, 10, 'days');
      eq(r.stores, [3, {}, 70, 8, 40], 'the pantry spoils, once; the rest stays');
      eq(r.hp, [35, 9, 50], 'every building needs repair');
      eq(r.alive, [1, false, 1, 5], 'a beginner comes, and the dead stay dead');
      eq(r.calm, [0, true], 'no dungeon break waits for the newcomer');
      eq(r.after, [false, undefined, 0, 1], 'and time runs as usual again');
    }),
  'the newcomer’s dice are the game’s own': () =>
    withGame({ seed: 'same' }, async a =>
      withGame({ seed: 'same' }, async b => {
        const come = game =>
          game.evaluate(() => {
            summon();
            S.portal = { held: 2250 };
            portalHour();
            return allC().map(c => [c.name, c.role, c.star, c.tier]);
          });
        const [x, y] = [await come(a), await come(b)];
        eq(x.length, 4, 'someone came');
        eq(x, y, 'the same seed, the same newcomer');
      }),
    ),
};
