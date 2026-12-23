// Mana crystals: the town's money, each champion's purse, prices, and what brings crystals in
// (js/money.js, js/economy.js). Gold is gone; the amounts are the owner's (docs/proposals/ECONOMY.md).
const { withGame, eq, ok } = require('./lib');

module.exports = {
  'the town and a champion pay only what they have, and money never goes below nothing': () =>
    withGame(async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        S.manaCrystals = 0;
        resident(c).coin = 0;
        townGain(20);
        townGain(-5);
        townGain(NaN);
        townGain(Infinity);
        earn(c, 4);
        earn(c, NaN);
        return [
          [townPay(11), townMoney(), townPay(4), townMoney(), townPay(-1), townPay(NaN)],
          [pays(c, 5), purse(c), pays(c, 3), purse(c), pays(c, NaN), purse(c)],
        ];
      });
      eq(r[0], [false, 10, true, 6, false, false], 'the town');
      eq(r[1], [false, 4, true, 1, false, 1], 'a champion');
    }),
  'half of all the town receives fills the portal, and no odd crystal is lost': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const out = [];
        S.manaCrystals = 0;
        for (const n of [10, 7, 7, 1, 1, 1]) {
          townGain(n);
          out.push([townMoney(), portal().held]);
        }
        return out;
      });
      eq(
        r,
        [
          [5, 5],
          [9, 8],
          [12, 12],
          [13, 12],
          [13, 13],
          [14, 13],
        ],
        'the town’s, the portal’s',
      );
    }),
  'a price is paid whole or not at all': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        S.res.wood = 20;
        S.manaCrystals = 2;
        const short = [spend({ wood: 20, crystals: 3 }), S.res.wood, S.manaCrystals];
        S.manaCrystals = 3;
        return [short, [spend({ wood: 20, crystals: 3 }), S.res.wood, S.manaCrystals]];
      });
      eq(
        r,
        [
          [false, 20, 2],
          [true, 0, 0],
        ],
        'short by one crystal, then enough',
      );
    }),
  'every price is five times what it was in gold': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        // What each thing cost in gold.
        const wrong = [],
          same = (what, now, gold) => {
            if (now !== 5 * gold) wrong.push([what, now, gold]);
          };
        const B = { workshop: 15, smithy: 10, apoth: 20, memorial: 10, tower: 60 };
        for (const k in BLD)
          for (let l = 0; l < 10; l++)
            same(k + ' ' + l, bcost(k, l).crystals || 0, Math.round((B[k] || 0) * 1.5 ** l));
        for (let n = 2; n <= 5; n++) same('inn ' + n, lodgeCost(n).crystals, 120 * (n - 1));
        for (let n = 1; n <= 5; n++) same('wall ' + n, wallCost(n).crystals, 20 * n);
        const F = { lamp: 6, shelf: 10, couch: 20, rug: 25, statue: 15 };
        for (const f in FURNITURE) same(f, FURNITURE[f].cost.crystals || 0, F[f] || 0);
        [200, 400, 800, 1500, 3000].forEach((g, i) =>
          same('promotion ' + (i + 1), PROMOTE[i + 1].cost.crystals, g),
        );
        const K = { stoneguard: 150, bloom: 150, ember: 150, starweave: 200, hexmoth: 200 };
        for (const s of SKINS) same(s.id, s.p, K[s.id] || 250);
        for (let p = 1; p < 200; p++)
          same('rune at power ' + p, enchCost({ p }).crystals, Math.round(20 + 3 * p));
        same('retraining a mage', RETRAIN, 80);
        for (let d = 0; d <= 100; d += 5)
          same(
            'repair to ' + d,
            repairCost([
              { k: 'helm', durability: d },
              { k: 'chest', durability: d },
            ]),
            Math.ceil((200 - 2 * d) / 25),
          );
        // What never had a price in gold is 25 times what it was in crystals.
        const m = board(S, 'woods').map(o => o.reward);
        for (const [what, now, was] of [
          ['a lantern', expeditionPlan(3, { lantern: true }).cost, 2],
          ['a watchtower', TOWER_COST.crystals, 4],
          ['a torch on the way', COST.torch, 1],
          ['contracts', m[0] + m[1] + m[2], 4 + 6 + 5],
          ['contracts done halfway', TRIP.part, 1],
          ['a rescued scout’s part', board({ scoutsSaved: 9 }, 'woods')[0].reward - m[0], 2],
          ['a promise', PAY.promise, 3],
          ['the cache by the well', PAY.well, 1],
        ])
          if (now !== 25 * was) wrong.push([what, now, was]);
        // Nothing asks for gold any more, and nothing holds any.
        const asks = JSON.stringify([
          BLD,
          FURNITURE,
          PROMOTE,
          ENCHANT,
          WANDER,
          RESI,
          RESN,
          fresh(),
        ]);
        return [wrong, /gold/i.test(asks)];
      });
      eq(r, [[], false], 'prices that differ, and any gold left');
    }),
  'a practice bout pays nothing, however often the button is pressed': () =>
    withGame(async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        resident(c).coin = 0;
        for (let day = 0; day < 7; day++) {
          for (let i = 0; i < 3; i++) townAction('train', c);
          setWorld(worldNow() + 864e5);
        }
        return [purse(c), c.life.training, townMoney() + portal().held];
      });
      eq(r, [0, 7, 0], 'purse, training, the town');
    }),
  'the daily tournament is on hold, and every promise can be kept without it': () =>
    withGame(async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        const [a, b] = S.champs,
          news = () => S.journal?.news.length || 0;
        for (const c of [a, b]) resident(c).coin = 0;
        const said = townAction('duel', a, b),
          held = [said, purse(a) + purse(b), a.life.duel ?? null, relV(a.name, b.name), news()];
        // Someone who longs for a rematch: the promise is given, and one practice bout keeps it.
        const longs = Object.keys(origins).filter(k => origins[k][2] === 'train'),
          kept = longs.map(pers => {
            a.pers = pers;
            delete a.life.quest;
            delete a.life.trained;
            townAction('accept', a);
            const given = [a.life.quest.kind, !!a.life.quest.done];
            townAction('train', a);
            return [...given, !!a.life.quest.done];
          });
        // One switch brings it back.
        TOURNAMENT.on = true;
        townAction('duel', a, b);
        return [held, kept, purse(a) + purse(b)];
      });
      eq(r[0], ['Unavailable right now.', 0, null, 0, 0], 'refused, and nothing happened');
      eq(
        r[1],
        [
          ['train', false, true],
          ['train', false, true],
        ],
        'the promises of the hot-headed and the stubborn',
      );
      eq(r[2], 50, 'the prize, once it is back');
    }),
  'only a dungeon win pays crystals; turning back at once does not': () =>
    withGame({ seed: 'pay' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const all = () => townMoney() + portal().held,
          play = (win, back) => {
            const before = all();
            fight(1);
            raidFinish(win, back);
            raidForget();
            RUN.busy = false;
            return all() - before;
          };
        return [play(false, true), play(true, false)];
      });
      eq(r, [0, 60], 'crystals');
    }),
  'each further win of a day pays half, chests too, and a new day starts over': () =>
    withGame({ seed: 'again' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const all = () => townMoney() + portal().held,
          // One battle for the goblin town, with this many chests opened on the way.
          play = (win, open) => {
            const had = all(),
              goods = S.res.wood;
            fight(1);
            const chests = R.map.chests;
            chests.slice(0, open).forEach(c => {
              Object.assign(R.lead, { x: c.x, y: c.y });
              delveStep(0);
            });
            const found = R.haul;
            raidFinish(win, !win);
            const told = R.result.match(/next win today would pay ◆(\d+)|no more crystals/);
            raidForget();
            RUN.busy = false;
            for (const c of allC()) c.hp = undefined;
            return [all() - had, found, told && (told[1] || 'none'), S.res.wood > goods];
          };
        setWorld(new Date(2026, 5, 1, 1).getTime());
        const day = [play(false, 1), ...Array.from({ length: 7 }, () => play(true, 0))];
        setWorld(worldNow() + 864e5);
        const next = [play(true, 6), play(true, 6), play(false, 6)];
        return [day, next];
      });
      eq(
        r[0],
        [
          [0, 10, null, true], // the chest's crystals stay behind with a retreat
          [60, 0, '30', true],
          [30, 0, '15', true],
          [15, 0, '7', true],
          [7, 0, '3', true],
          [3, 0, '1', true],
          [1, 0, 'none', true],
          [0, 0, 'none', true],
        ],
        'one day: what it paid, what the chests held, what the next would pay, and wood as ever',
      );
      eq(
        r[1],
        [
          [120, 60, '30', true],
          [60, 30, '15', true],
          [0, 12, null, true],
        ],
        'the next day, with all six chests opened',
      );
    }),
  'strollers and patrols find goods, never money': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        S.res.food = 1e6;
        S.def.guards = S.bench.slice(0, 2).map(c => ({ n: c.name, pat: true }));
        S.portal = { held: 0 };
        const hour = () => {
          S.breakQ = 0;
          setWorld(worldNow() + 36e5);
          hapTick();
        };
        hour();
        const bills = () => allC().reduce((a, c) => a + c.tax.at, 0) / (TAX.every * 24 * 36e5),
          first = bills();
        for (let h = 1; h < 24 * 60; h++) hour();
        const goods = Object.keys(S.def.found).sort(),
          strolled = S.wlog.some(e => e.f),
          tax = Math.round(bills() - first) * TAX.due;
        return [townMoney() + portal().held - tax, goods, strolled, 'gold' in S.res];
      });
      // (All the town may receive is the tax the two guards pay from their wages: js/tax.js.)
      eq(r, [0, ['stone', 'wood'], true, false], 'other crystals, and both kinds of finds');
    }),
  'a third of what a trip brings goes to its survivors in equal parts, the rest to the town': () =>
    withGame({ seed: 'share' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const out = [];
        for (const [n, k] of [
          [150, 3],
          [151, 3],
          [100, 1],
          [8, 3],
          [0, 2],
        ]) {
          S.manaCrystals = 0;
          S.portal = { held: 0 };
          for (const c of S.champs) resident(c).coin = 0;
          const each = tripPay(n, S.champs.slice(0, k));
          out.push([each, S.champs.map(purse), townMoney() + portal().held]);
        }
        return out;
      });
      eq(
        r,
        [
          [16, [16, 16, 16], 102],
          [16, [16, 16, 16], 103],
          [33, [33, 0, 0], 67],
          [0, [0, 0, 0], 8],
          [0, [0, 0, 0], 0],
        ],
        'each survivor’s part, the purses, the town with its portal',
      );
    }),
  'the pay reaches those who came home, and a lost party brings nothing': () =>
    withGame({ seed: 'home' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const out = [];
        for (const win of [true, false]) {
          S.res.food = 60;
          S.manaCrystals = 0;
          S.portal = { held: 0 };
          for (const c of allC()) {
            delete c.restUntil;
            resident(c).coin = 0;
          }
          fight(1, { region: 'woods' });
          const run = R;
          run.mist.crystals = 90;
          // One falls on the first trip; nobody comes back from the second.
          (win ? run.units.slice(0, 1) : run.units).forEach(u => {
            u.hp = 0;
            u.dead = true;
          });
          raidFinish(win);
          raidForget();
          RUN.busy = false;
          const q = S.tripReport;
          out.push([q.crystals, q.share, allC().map(purse), townMoney() + portal().held]);
        }
        return out;
      });
      eq(
        r,
        [
          [90, 15, [15, 15], 60],
          [0, 0, [], 0],
        ],
        'home, then lost',
      );
    }),
  'monsters in the Mist carry about a sixth of what they did, and bosses always carry theirs': () =>
    withGame({ seed: 'carry' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        let sum = 0;
        for (let i = 0; i < 200; i++) {
          giveCrystals(R);
          sum += R.gobs.reduce((n, g) => n + g.crystals, 0);
        }
        const bosses = R.gobs.filter(g => g.boss).map(g => g.crystals);
        return [sum / 200, bosses, R.gobs.every(g => Number.isInteger(g.crystals))];
      });
      // Before: 1 to 4 each and three times as many for a boss, 292 in all; now 25 times a sixth.
      ok(r[0] > 1250 && r[0] < 1750, 'crystals out there at the start: ' + r[0]);
      eq(r.slice(1), [[300, 300], true], 'bosses, and whole crystals');
    }),
};
