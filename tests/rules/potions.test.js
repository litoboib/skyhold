// Potions: a costly second lifeline (js/potions.js, amounts in POTION, js/gear.js).
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');

// A town with an Apothecary of level l, a brewer in it, and these goods.
const brewer = (game, l = 1, res = { herbs: 100, food: 5000, crystals: 5000 }) =>
  game.evaluate(
    ({ l, res }) => {
      WANDER.find = WANDER.item = 0; // (a stroller could find some)
      S.manaCrystals = res.crystals;
      Object.assign(S.res, { herbs: res.herbs, food: res.food });
      S.plots[0] = { k: 'apoth', l, hp: maxHp({ l }), w: [S.bench[0].name] };
      jobFix();
    },
    { l, res },
  );

module.exports = {
  'a potion costs about 150, 400 or 1,000 crystals’ worth, healing and mana alike': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const worth = P =>
          Object.entries(P.cost).reduce(
            (a, [r, n]) => a + n * (r === 'crystals' ? 1 : MARKET.goods[r].price),
            0,
          );
        const of = f => Object.values(POTION).filter(P => P[f]);
        return {
          heal: of('heal').map(P => [P.size, P.heal, Math.round(worth(P))]),
          mana: of('mana').map(P => [P.size, P.mana, Math.round(worth(P))]),
          levels: of('heal').map(P => P.lv <= topLevel('apoth')),
          says: Object.values(POTION).map(P => P.d),
        };
      });
      eq(
        r.heal,
        [
          ['minor', 0.2, 148],
          ['regular', 0.4, 399],
          ['large', 0.7, 999],
        ],
        'healing',
      );
      eq(
        r.mana,
        [
          ['minor', 30, 148],
          ['regular', 60, 399],
          ['large', 120, 999],
        ],
        'mana',
      );
      eq(r.levels, [true, true, true], 'an Apothecary can be good enough for each');
      eq(
        [r.says[0], r.says[5]],
        ['Restores 20% of health.', 'Restores 120 mana.'],
        'said as it is',
      );
    }),

  'nothing is brewed, and no crystal spent, unless it was ordered; an order never renews itself':
    () =>
      withGame({ seed: 'brew' }, async game => {
        await game.found(4);
        await brewer(game);
        const r = await game.evaluate(() => {
          const p = S.plots[0],
            look = () => [townMoney(), S.res.herbs, potionsAll()],
            hours = n => {
              for (let h = 0; h < n; h++) prodHour();
            },
            start = look();
          hours(100);
          const idle = look(),
            ordered = brewStart(p, 'potionS', 2),
            paid = look(),
            twice = brewStart(p, 'potionS', 1);
          hours(200);
          return {
            start,
            idle,
            ordered,
            paid,
            twice,
            end: look(),
            brew: p.brew ?? null,
            made: p.made,
          };
        });
        eq(r.idle, r.start, 'a hundred hours without an order');
        eq([r.ordered, r.twice], [true, false], 'one order at a time');
        eq(r.paid, [5000 - 210, 96, 0], 'all paid at once');
        eq(r.end, [5000 - 210, 96, 2], 'two hundred hours later: the two, and nothing more paid');
        eq([r.brew, r.made], [null, 2], 'the order is done');
      }),

  'an order needs the right Apothecary, the whole price and at most five, or changes nothing': () =>
    withGame({ seed: 'brew' }, async game => {
      await game.found(4);
      await brewer(game, 1);
      const r = await game.evaluate(() => {
        const p = S.plots[0],
          all = () => JSON.stringify([S.manaCrystals, S.res, S.plots]),
          tries = [];
        const no = (k, n) => {
          const was = all();
          tries.push([brewStart(p, k, n), all() === was]);
        };
        no('potion', 1); // needs level 2
        no('tonicL', 1); // needs level 4
        for (const n of [0, -1, 1.5, NaN, 6]) no('potionS', n);
        no('stoneskin', 1);
        S.manaCrystals = 104;
        no('potionS', 1);
        S.manaCrystals = 5000;
        p.hp = 0;
        no('potionS', 1);
        Object.assign(p, { hp: 100, l: 2 });
        const two = brewStart(p, 'potion', 1);
        brewStop(p);
        p.l = 4;
        return { tries, two, four: brewStart(p, 'tonicL', 1) };
      });
      eq(r.tries, Array(10).fill([false, true]), 'refused, and nothing taken');
      eq([r.two, r.four], [true, true], 'a better Apothecary can');
    }),

  'every size is paid whole as it is ordered, at its own price for each, and one short buys none':
    () =>
      withGame({ seed: 'brew' }, async game => {
        await game.found(4);
        await brewer(game, 4);
        const r = await game.evaluate(() => {
          const p = S.plots[0],
            bad = [],
            have = cost => {
              S.manaCrystals = cost.crystals;
              Object.assign(S.res, { herbs: cost.herbs, food: cost.food });
            },
            left = () => [S.manaCrystals, S.res.herbs, S.res.food];
          for (const k of POTIONS)
            for (let n = 1; n <= BREW.most; n++) {
              const price = POTION[k].cost,
                all = Object.fromEntries(Object.entries(price).map(([g, v]) => [g, v * n]));
              // Exactly enough, and then one short of each thing in turn.
              have(all);
              const stock = S.res[k] || 0,
                yes = brewStart(p, k, n);
              if (!yes || left().join() !== '0,0,0') bad.push([k, n, left()]);
              if ((S.res[k] || 0) !== stock) bad.push([k, n, 'there before it was brewed']);
              delete p.brew;
              for (const g in all) {
                have({ ...all, [g]: all[g] - 1 });
                const was = left().join();
                if (brewStart(p, k, n) || p.brew || left().join() !== was) bad.push([k, n, g]);
              }
            }
          return bad;
        });
        eq(r, [], 'orders that took the wrong price');
      }),

  'only the living drink, in a battle that is going on, and a potion gives no shield or other help':
    () =>
      withGame({ seed: 'whodrinks' }, async game => {
        await game.found(1);
        const r = await game.evaluate(() => {
          window.skyAuto = true;
          startDungeon(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          const u = R.units[0],
            // What drinking k changes about them, their health and mana aside.
            drink = k => {
              u.c.inv = [{ k, q: 1 }, ...Array(9).fill(null)];
              Object.assign(u, { hp: 1, mp: 0, bagCd: 0 });
              const mark = () => [
                  u.wall || 0,
                  u.bub || 0,
                  (u.hots || []).length,
                  u.calm,
                  u.atk,
                  u.def,
                ],
                was = mark().join();
              raidUseItem(u, 0);
              return [u.c.inv[0], mark().join() === was];
            },
            alive = POTIONS.map(drink);
          const refused = set => {
            u.c.inv[0] = { k: 'potionL', q: 1 };
            Object.assign(u, { hp: 0, mp: 0, bagCd: 0 });
            set();
            raidUseItem(u, 0);
            return [u.hp, u.c.inv[0].q];
          };
          const dead = refused(() => (u.dead = true)),
            over = refused(() => ((u.dead = false), (R.over = true)));
          return { alive, dead, over };
        });
        eq(r.alive, Array(6).fill([null, true]), 'drunk, and nothing but health or mana changed');
        eq(
          [r.dead, r.over],
          [
            [0, 1],
            [0, 1],
          ],
          'the dead, and after the end: nothing, and it is kept',
        );
      }),

  'stopping gives back what the unfinished ones cost, never more': () =>
    withGame({ seed: 'brew' }, async game => {
      await game.found(4);
      await brewer(game);
      const r = await game.evaluate(() => {
        const p = S.plots[0],
          look = () => [townMoney(), S.res.herbs, S.res.potionS || 0, portal().held];
        const start = look();
        brewStart(p, 'potionS', 3);
        while (p.brew.n > 2) brewHour(p, 1);
        brewHour(p, 3);
        // (Were the price to change meanwhile, what was paid is what comes back.)
        POTION.potionS.cost = { crystals: 9999 };
        brewStop(p);
        const end = look();
        brewStop(p);
        return { start, end, again: look() };
      });
      const [c, h, , held] = r.start;
      eq(r.end, [c - 105, h - 2, 1, held], 'one made and paid for');
      eq(r.again, r.end, 'stopping twice');
    }),

  'found potions are mostly small ones, a large one is very rare, and they go to the store': () =>
    withGame({ seed: 'finds' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const n = {};
        S.stash = [];
        for (const k of Object.keys(POTION)) S.res[k] = 0;
        for (let i = 0; i < 20000; i++) {
          const it = newConsumable();
          n[it.k] = (n[it.k] || 0) + 1;
          stashAdd(it);
        }
        return { n, store: POTIONS.map(k => S.res[k]), stash: S.stash.map(it => it.k).sort() };
      });
      const { n } = r,
        kinds = ['potionS', 'potion', 'potionL', 'tonicS', 'tonic', 'tonicL'],
        all = kinds.reduce((a, k) => a + n[k], 0);
      eq(
        r.store,
        kinds.map(k => n[k]),
        'in the store',
      );
      eq(r.stash, ['firebomb', 'stoneskin'], 'the rest in the stash');
      ok(all > 9000 && all < 11000, 'as many potions in all as before: ' + all);
      ok((n.potionS + n.tonicS) / all > 0.75, 'mostly small');
      ok((n.potionL + n.tonicL) / all < 0.04, 'large ones rare');
    }),

  'by themselves champions keep a large potion for when a small one is too little': () =>
    withGame({ seed: 'sip' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          sip = (share, ...ks) => {
            c.inv = [...ks.map(k => ({ k, q: 1 })), null];
            return ks[sipAlone(c, share)] || '';
          },
          all = ['potionL', 'tonicL', 'potion', 'potionS'];
        return [
          sip(0.29, ...all),
          sip(0.15, ...all),
          sip(0.05, ...all),
          sip(0.05, 'potion', 'potionS'),
          sip(0.15, 'potionL', 'potionS'),
          sip(0.29, 'potionL'),
          sip(0.05, 'tonicL'),
        ];
      });
      eq(
        r,
        ['potionS', 'potion', 'potionL', 'potion', 'potionS', 'potionL', ''],
        'what they drink',
      );
    }),

  'the button drinks what was chosen, then the smallest of the same, and never for nothing': () =>
    withGame({ seed: 'sip' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.champs[0].inv = [
          { k: 'potionL', q: 1 },
          { k: 'tonicS', q: 2 },
          { k: 'potionS', q: 2 },
          ...Array(7).fill(null),
        ];
        startDungeon(1);
        const u = R.units[0],
          held = () => POTIONS.map(k => bagCount(u.c, k)),
          use = k => {
            u.bagCd = 0;
            return raidUseItem(
              u,
              u.c.inv.findIndex(it => it?.k === k),
            );
          };
        const ready = [potionReady(u.c), potionReady(u.c, 'potionL'), potionReady(u.c, 'tonicL')];
        const was = held(),
          refused = [use('potionL'), use('tonicS')],
          same = JSON.stringify(held()) === JSON.stringify(was);
        u.hp = 1;
        u.mp = 0;
        const said = [use('potionS'), use('tonicS')],
          got = [u.hp - 1 === Math.round(u.max * 0.2), u.mp];
        const soon = raidUseItem(u, 0);
        use('potionL');
        const then = potionReady(u.c, 'potionL');
        u.c.inv = u.c.inv.map(() => null);
        return { ready, refused, same, said, got, soon, then, none: potionReady(u.c, 'potion') };
      });
      eq(r.ready, ['potionS', 'potionL', 'tonicS'], 'what the button drinks');
      ok(/full health/.test(r.refused[0]) && /full/.test(r.refused[1]), r.refused.join(' / '));
      ok(r.same, 'a refused potion is kept');
      eq(
        [r.said, r.got],
        [
          ['', ''],
          [true, 30],
        ],
        'a fifth of their health, 30 mana',
      );
      ok(/moment/.test(r.soon), 'a second between two: ' + r.soon);
      eq([r.then, r.none], ['potionS', ''], 'when the chosen one is gone, and with none');
    }),

  'every kind packs from the store by itself and goes back to it': () =>
    withGame({ seed: 'pack' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        c.inv = Array(10).fill(null);
        POTIONS.forEach((k, i) => (S.res[k] = i + 1));
        const packed = POTIONS.map((k, i) => packPotion(c, i + 1, k)),
          left = potionsAll(),
          bag = POTIONS.map(k => bagCount(c, k));
        returnPotion(
          c,
          c.inv.findIndex(it => it?.k === 'tonicL'),
        );
        c.inv.forEach((it, i) => it && toStash(c, i));
        return { packed, left, bag, back: POTIONS.map(k => S.res[k]), held: potionsHeld(c) };
      });
      eq(r.packed, Array(6).fill(''), 'packed');
      eq([r.left, r.bag], [0, [1, 2, 3, 4, 5, 6]], 'by kind');
      eq([r.back, r.held], [[1, 2, 3, 4, 5, 6], 0], 'and back');
    }),

  'an older save’s potions become Regular ones, as many and as strong, once': () =>
    withGame(async game => {
      const s = JSON.parse(
        fs.readFileSync(path.join(__dirname, '../saves/2026-12-24-f0e59d2.json'), 'utf8'),
      );
      eq(s.v, 6, 'a save from just before');
      s.res.potion = 3;
      s.stash = [
        { k: 'tonic', q: 4 },
        { k: 'firebomb', q: 1 },
        { k: 'potion', q: 2 },
      ];
      s.champs[0].inv = [{ k: 'potion', q: 2 }, { k: 'tonic', q: 1 }, ...Array(8).fill(null)];
      s.plots[0] = { k: 'apoth', l: 3, hp: 180, w: [], prog: 4.5, made: 7 };
      const r = await game.evaluate(raw => {
        const once = text => {
          localStorage.removeItem('skyhold-good');
          localStorage.setItem('skyhold', text);
          setS(load());
          finishLoad();
          save();
          const { potion, tonic } = POTION,
            p = S.plots[0];
          return {
            store: POTIONS.map(k => S.res[k] || 0),
            stash: S.stash.map(it => it.k),
            bag: S.champs[0].inv.filter(Boolean).map(it => [it.k, it.q]),
            brew: [p.prog ?? null, p.brew ?? null, p.made],
            strong: [potion.heal, tonic.mana, potion.size, tonic.size],
          };
        };
        const a = once(raw);
        return [a, once(localStorage.getItem('skyhold'))];
      }, JSON.stringify(s));
      eq(r[0].store, [0, 5, 0, 0, 4, 0], 'all in the store');
      eq(r[0].stash, ['firebomb'], 'the stash keeps the rest');
      eq(
        r[0].bag,
        [
          ['potion', 2],
          ['tonic', 1],
        ],
        'the bags as they were',
      );
      eq(r[0].brew, [null, null, 7], 'nothing half brewed');
      eq(r[0].strong, [0.4, 60, 'regular', 'regular'], 'as strong as before');
      eq(r[1], r[0], 'loaded twice');
    }),

  'each size takes its own hours of work, and what is left of an hour goes to the next in the order':
    () =>
      withGame({ seed: 'hours' }, async game => {
        await game.found(4);
        await brewer(game, 4);
        const r = await game.evaluate(() => {
          const p = S.plots[0],
            // The hour of work in which each potion of an order was finished.
            done = (k, n, step) => {
              S.manaCrystals = 1e5;
              S.res.herbs = 1e4;
              S.res[k] = 0;
              if (!brewStart(p, k, n)) return 'no order';
              const at = [];
              for (let h = step; p.brew && h < 500; h += step) {
                const had = S.res[k];
                brewHour(p, step);
                for (let i = had; i < S.res[k]; i++) at.push(+h.toFixed(2));
              }
              return at;
            },
            hours = k => POTION[k].hours,
            out = { alike: POTIONS.map(k => [k, hours(k)]), sizes: {} };
          for (const k of POTIONS) out.sizes[k] = done(k, 2, 1).join() === [hours(k), 2 * hours(k)].join(); // prettier-ignore
          // Half as much again in every hour: the odd half is not lost between two of them.
          const h = hours('potionS');
          out.three = [done('potionS', 3, 1.5), [1, 2, 3].map(n => Math.ceil((n * h) / 1.5) * 1.5)];
          // So much work in one hour that the whole order is done, and no more than the order.
          out.at_once = done('potionS', 3, 10 * h);
          out.after = p.brew ?? null;
          // What was left of that hour does not begin the next order.
          brewStart(p, 'potionS', 1);
          out.next = p.brew.h;
          brewHour(p, h - 0.5);
          out.almost = S.res.potionS;
          brewHour(p, 0);
          out.nobody = S.res.potionS;
          brewHour(p, 0.5);
          out.done = S.res.potionS;
          return out;
        });
        eq(r.alike.slice(0, 3).map(x => x[1]), r.alike.slice(3).map(x => x[1]), 'healing and mana alike'); // prettier-ignore
        const [s, m, l] = r.alike.map(x => x[1]);
        ok(s > 0 && s < m && m < l, `a larger one takes longer: ${[s, m, l]}`);
        ok(
          Object.values(r.sizes).every(Boolean),
          'each when it is due: ' + JSON.stringify(r.sizes),
        );
        eq(r.three[0], r.three[1], 'nothing lost between two');
        eq([r.at_once.length, r.after], [3, null], 'never more than was ordered');
        eq([r.next, r.almost, r.nobody, r.done], [0, 3, 3, 4], 'a new order begins from nothing');
      }),

  'an order waits while nobody brews or the Apothecary lies in ruins, and goes on after repair, building and a closed game':
    () =>
      withGame({ seed: 'waits' }, async game => {
        await game.found(4);
        await brewer(game);
        const r = await game.evaluate(() => {
          const plot = () => S.plots[0],
            hours = n => {
              for (let h = 0; h < n; h++) prodHour();
            },
            at = () => [plot().brew?.n ?? 0, plot().brew ? +plot().brew.h.toFixed(4) : 0, townMoney(), S.res.herbs], // prettier-ignore
            who = plot().w,
            out = {};
          brewStart(plot(), 'potionS', 3);
          hours(1);
          const one = at();
          out.works = one[1] > 0 || one[0] < 3;
          plot().w = [];
          hours(30);
          out.nobody = JSON.stringify(at()) === JSON.stringify(one);
          Object.assign(plot(), { w: who, hp: 0 });
          hours(30);
          out.ruins = JSON.stringify(at()) === JSON.stringify(one);
          // Given up while it lies in ruins: what was paid comes back all the same.
          const kept = JSON.stringify(plot().brew),
            had = townMoney();
          brewStop(plot());
          out.back = townMoney() - had;
          plot().brew = JSON.parse(kept);
          S.manaCrystals -= out.back;
          S.res.herbs -= 6;
          // Whole again and a level better, and the game closed and opened in between.
          Object.assign(plot(), { hp: 140, l: 2 });
          save();
          setS(load());
          finishLoad();
          out.reload = JSON.stringify(at()) === JSON.stringify(one);
          // (Counted hour by hour: the Gazette keeps its last 50 lines, and 200 hours can fill it.)
          const news = () => ledger().news.filter(n => n.line === t('brew.done', { what: POTION.potionS.n })).length; // prettier-ignore
          out.told = 0;
          for (let h = 0; h < 200; h++) {
            const before = news();
            hours(1);
            out.told += Math.max(0, news() - before);
          }
          out.end = [S.res.potionS, plot().brew ?? null, plot().made];
          out.paid = JSON.stringify(at().slice(2)) === JSON.stringify(one.slice(2));
          return out;
        });
        eq(r.works, true, 'an hour of work counts');
        eq([r.nobody, r.ruins, r.reload], [true, true, true], 'nothing lost, nothing done');
        eq(r.back, 3 * 105, 'three times the price of one');
        eq(r.end, [3, null, 3], 'in the end all three');
        eq([r.paid, r.told], [true, 1], 'nothing more is paid, and the Gazette says so once');
      }),

  'packing takes only what is there and fits, and says which of the two it was': () =>
    withGame({ seed: 'pack' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          look = () => [S.res.tonic, bagCount(c, 'tonic')],
          out = {};
        c.inv = Array(10).fill({ k: 'ring', p: 1, n: 'R' });
        c.inv[0] = { k: 'tonic', q: 3 };
        c.inv[1] = null;
        S.res.tonic = 9;
        // Two more beside the three, and five in the empty place.
        out.most = potionsMost(c, 'tonic');
        out.tooMany = [packPotion(c, 8, 'tonic') === t('inv.full'), ...look()];
        out.none = [0, -1, NaN].map(n => packPotion(c, n, 'tonic') === t('inv.noPotion'));
        out.other = packPotion(c, 1, 'tonicL') === t('inv.noPotion');
        out.same = look();
        out.fits = [packPotion(c, 7, 'tonic'), ...look()];
        out.stacks = c.inv.filter(it => it?.k === 'tonic').map(it => it.q);
        // Back into the store one at a time: whether more are left in that place.
        c.inv[2] = { k: 'potionS', q: 2 };
        out.held = potionsHeld(c);
        out.back = [returnPotion(c, 2), returnPotion(c, 2), c.inv[2]];
        S.res.tonic = 1;
        out.few = [potionsMost(c, 'tonic'), packPotion(c, 3, 'tonic') === t('inv.noPotion')];
        out.is = [isPotion({ k: 'tonicL', q: 1 }), isPotion({ k: 'ring', p: 1 }), isPotion(null)];
        return out;
      });
      eq(r.most, 7, 'as many as there is room for');
      eq(r.tooMany, [true, 9, 3], 'one more than fits: nothing moves');
      eq([r.none, r.other, r.same], [[true, true, true], true, [9, 3]], 'none asked for, or none there'); // prettier-ignore
      eq([r.fits, r.stacks], [['', 2, 10], [5, 5]], 'five to a place'); // prettier-ignore
      eq([r.held, r.back], [12, [true, false, null]], 'carried in all, and given back');
      eq(r.few, [1, true], 'more than the store has');
      eq(r.is, [true, false, false], 'what is a potion');
    }),
};
