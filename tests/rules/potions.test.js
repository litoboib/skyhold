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
};
