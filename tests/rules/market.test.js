// The open market (js/market.js): selling without a limit at a price that falls, buying at one
// that is always higher. The numbers are the owner's (docs/proposals/ECONOMY.md).
const { withGame, eq, ok } = require('./lib');

// Sells food eight times, some days from now, and waits for the price to come back.
const sales = (/** @type {number} */ later) =>
  withGame(async game => {
    await game.found(0);
    const r = await game.evaluate(later => {
      setWorld(worldNow() + later * 864e5);
      const all = () => townMoney() + portal().held;
      Object.assign(S.res, { food: 500, wood: 500 });
      const had = all(),
        quoted = sellPays('food', 10),
        got = [],
        levels = [priceLevel('food')];
      for (let i = 0; i < 8; i++) {
        got.push(sell('food', 10));
        levels.push(priceLevel('food'));
      }
      const paid = all() - had,
        low = priceLevel('food'),
        others = priceLevel('wood'),
        back = [];
      for (let day = 0; day < 5; day++) {
        setWorld(worldNow() + 864e5);
        back.push(priceLevel('food'));
      }
      return { quoted, got, levels, paid, low, others, back, left: S.res.food };
    }, later);
    eq(r.got[0], r.quoted, 'the price shown is the price paid');
    ok(
      r.levels.every((n, i) => !i || n < r.levels[i - 1]),
      'each sale lowers the price: ' + r.levels,
    );
    ok(
      r.got.every((n, i) => n > 0 && (!i || n <= r.got[i - 1])) && r.got[7] <= 0.6 * r.got[0],
      'ten bring less and less: ' + r.got,
    );
    eq([r.paid, r.left], [r.got.reduce((a, b) => a + b), 420], 'the town has it, the food is gone');
    ok(Math.abs(r.low - 0.45) < 0.01 && r.others === 1, 'only what was sold got cheaper: ' + r.low);
    ok(r.back[0] < 0.8 && r.back[2] < 0.95, 'it takes several days: ' + r.back);
    ok(r.back[4] > 0.97, 'and then it is back: ' + r.back);
  });

module.exports = {
  // On each of the three days prices go round in, whatever today is: on a cheap one two sales in a
  // row can bring the same whole crystals, though the price fell in between.
  'every sale lowers the price of that good alone, and days bring it back': async () => {
    for (let later = 0; later < 3; later++) await sales(later);
  },
  'one champion’s work sold day by day settles at about a day’s pay, for every good': () =>
    withGame({ seed: 'farmer' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        // What a champion makes in a day of work: on a farm (they get better at it: the average of
        // their first 37 days), in a herb garden, and on patrol (measured).
        // (A plain worker in fair weather: every star of theirs makes more, and so does rain, and
        // heat, snow and storms make less. The dice and the day are not this test's to choose.)
        S.bench[0].star = 1;
        while (wxMul('farm') !== 1) setWorld(worldNow() + 4 * 36e5);
        const farm = { k: 'farm', l: 1, hp: 100, w: [S.bench[0].name] };
        S.plots[0] = farm;
        for (let h = 0; h < 37 * 24; h++) prodHour();
        const food = farm.made / 37,
          // (Patrols bring wood one day and stone another.)
          days = {
            food: [{ food }],
            herbs: [{ herbs: 6 }],
            patrol: [{ wood: 8 }, { stone: 8 }],
          },
          earned = {};
        for (const k in days)
          for (const workers of [1, 2, 4]) {
            setS(fresh());
            let sum = 0;
            for (let day = 0; day < 36; day++) {
              const made = days[k][day % days[k].length];
              for (const g in made) {
                S.res[g] = made[g] * workers;
                const pay = sell(g, S.res[g]);
                if (day >= 6) sum += pay;
              }
              setWorld(worldNow() + 864e5);
            }
            earned[k + ' ' + workers] = sum / 30;
          }
        return [earned, PAY.day];
      });
      const [earned, pay] = r;
      for (const k of ['food', 'herbs', 'patrol']) {
        const [one, two, four] = [1, 2, 4].map(n => earned[k + ' ' + n]);
        ok(Math.abs(one - pay) <= 6, `${k}: one earns ${one} a day, not about ${pay}`);
        ok(two > one && two / 2 < one, `${k}: two earn less each: ${one}, ${two}`);
        ok(four > two && four / 4 < two / 2, `${k}: and four less again: ${two}, ${four}`);
      }
    }),
  'no order of buying and selling ends with more money': () =>
    withGame({ seed: 'market' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const all = () => townMoney() + portal().held,
          out = [];
        // The dearest day to sell never pays what the cheapest day to buy asks, for one or many.
        let most = {},
          least = {};
        for (let day = 0; day < 24; day++) {
          setWorld(worldNow() + 864e5);
          for (const g of goods)
            for (const n of [1, 2, 3, 10, 100]) {
              most[g] = Math.max(most[g] || 0, sellPays(g, n) / n);
              least[g] = Math.min(least[g] || Infinity, buyCosts(g, n) / n);
            }
        }
        for (const g of goods) if (!(least[g] > most[g])) out.push([g, least[g], most[g]]);
        // And so it goes for 300 dealers who trade as the dice fall, over many days, and end with
        // the goods they began with.
        const deals = { buy: 0, sell: 0 };
        for (let i = 0; i < 300; i++) {
          const g = goods[i % goods.length];
          delete S.market;
          S.manaCrystals = 100000;
          S.portal = { held: 0 };
          S.res[g] = 40;
          const had = all();
          for (let k = 0; k < 30; k++) {
            const n = pick([1, 2, 5, 10, 40]);
            if (rand() < 0.5) deals.buy += Number(buy(g, n));
            else deals.sell += Number(sell(g, n) > 0);
            if (rand() < 0.3) setWorld(worldNow() + rand() * 3 * 864e5);
          }
          const n = S.res[g] - 40;
          // Whoever holds more sells it on the best of the next days; whoever holds less buys back.
          if (n < 0) buy(g, -n);
          else if (n > 0) {
            delete S.market;
            S.res[g] -= n;
            townGain(Math.floor(n * most[g]));
          }
          if (S.res[g] !== 40 || all() > had) out.push([g, i, S.res[g], all() - had]);
        }
        return [out, deals.buy > 1000, deals.sell > 1000];
      });
      eq(r, [[], true, true], 'who gained, and whether they traded at all');
    }),
  'a hoard sold at once brings little, whatever its size': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const out = [];
        for (const n of [10000, 1e9])
          for (let day = 0; day < 3; day++) {
            const time = worldNow() + 864e5;
            setS(fresh());
            setWorld(time);
            S.manaCrystals = 0;
            for (const g of goods) S.res[g] = n;
            for (const g of goods) sell(g, n);
            const again = goods.map(g => sell(g, 1)); // nothing left there, and nobody pays today
            out.push([townMoney(), portal().held, again.every(x => !x), sell('food', 10)]);
          }
        return out;
      });
      // (The tax is 1,000 a month for each champion.)
      for (const [town, held, spent, more] of r) {
        ok(town > 200 && town < 300, 'the town gets a small part of one month’s tax: ' + town);
        ok(Math.abs(town - held) <= 1, 'and the portal as much: ' + held);
        eq([spent, more], [true, 0], 'nothing more that day');
      }
    }),
  'only what is there can be sold, and only what can be paid is bought': () =>
    withGame(async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        Object.assign(S.res, { wood: 9, stone: 0 });
        S.manaCrystals = buyCosts('stone', 10) - 1;
        const had = S.manaCrystals,
          no = [
            sell('wood', 10),
            sell('wood', -3),
            sell('wood', NaN),
            sell('stone', 1),
            buy('stone', 10),
            buy('stone', -2),
            buy('stone', NaN),
          ],
          same = [S.res.wood, S.res.stone, S.manaCrystals - had, S.market];
        S.manaCrystals++;
        const lines = [
          townAction('buy', null, null, 'stone', 10),
          townAction('sell', null, null, 'wood', 12), // three were used since the button was drawn
          townAction('sell', null, null, 'wood', 10),
          townAction('buy', null, null, 'stone', 10),
          townAction('sell', null, null, 'crystals', 10),
        ];
        return [no, same, lines, S.res.stone, S.res.wood];
      });
      eq(r[0], [0, 0, 0, 0, false, false, false], 'refused');
      eq(r[1], [9, 0, 0, null], 'and nothing changed');
      ok(
        /^Bought 10 stone/.test(r[2][0]) && /^Sold 9 wood for \d+ /.test(r[2][1]),
        r[2].join(' | '),
      );
      eq(r[2][2], 'There is nothing to sell, or nobody pays for more wood today.', 'no wood left');
      eq(r[2].slice(3), ['Not enough crystals.', 'Choose an item.'], 'the other lines');
      eq([r[3], r[4]], [10, 0], 'stone and wood');
    }),
  'buying costs 1.6 times the day’s price, a tenth less from the trader whose good it is': () =>
    withGame({ seed: 'buying' }, async game => {
      const r = await game.evaluate(() => {
        // Each good's price is 0.9, 1 and 1.1 times its own on three days, one after another.
        const own = { food: 1.45, wood: 14, stone: 14, herbs: 21 },
          seen = {};
        for (let day = 0; day < 12; day++) {
          setWorld(new Date(2026, 2, 3 + day, 12).getTime());
          for (const g of goods) {
            const guest = visitor()[2] === g,
              times = buyCosts(g, 10000) / 10000 / own[g] / (guest ? 1.44 : 1.6);
            (seen[g] ||= []).push(Math.round(times * 100) / 100);
            // However much was sold today: the discount is only for whoever sells.
            S.res[g] = 500;
            const before = buyCosts(g, 10);
            sell(g, 500);
            if (buyCosts(g, 10) !== before) seen[g].push('cheaper after a sale');
          }
        }
        return seen;
      });
      for (const g in r) {
        const from = [0.9, 1, 1.1].indexOf(r[g][0]);
        eq(
          r[g],
          r[g].map((_, i) => [0.9, 1, 1.1][(from + i) % 3]),
          g,
        );
        eq(r[g].length, 12, g);
      }
    }),
  'the market is kept in the save, and broken prices are damage': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const s = m => ({ ...fresh(), market: m }),
          good = { level: 0.4, at: 5 };
        return [
          validIsland(s(undefined)),
          validIsland(s({ food: good })),
          ...[7, { food: 1 }, { food: { level: 2, at: 5 } }, { food: { level: 0.4 } }].map(m =>
            validIsland(s(m)),
          ),
        ];
      });
      eq(r, [true, true, false, false, false, false], 'which saves are whole');
    }),
};
