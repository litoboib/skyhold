// What a summoned champion starts with: one weapon and basic clothes (js/gear.js).
const { withGame, ok, eq } = require('./lib');

module.exports = {
  'every champion starts with a worn weapon for their class': () =>
    withGame(async game => {
      await game.found(10);
      const bad = await game.evaluate(() => {
        return allC()
          .filter(
            c =>
              !(
                c.eq.main &&
                /^Worn /.test(c.eq.main.n) &&
                c.eq.main.p === STARTER_P &&
                canUse(c, c.eq.main.k)
              ),
          )
          .map(c => c.name + ' ' + (c.cls || c.role));
      });
      ok(!bad.length, 'no proper starting weapon: ' + bad.join(', '));
    }),

  'every new champion is summoned wearing basic clothes': () =>
    withGame(async game => {
      await game.found(10);
      const r = await game.evaluate(() => {
        const rec = S.bench[0],
          bad = allC()
            .filter(c => !STARTER_CLOTHES.every(([slot, b]) => c.eq[slot] && c.eq[slot].b === b))
            .map(c => c.name);
        // What the five pieces give together.
        const sum = { hp: 0, def: 0, atk: 0 };
        for (const [slot] of STARTER_CLOTHES)
          for (const [s, v] of Object.entries(itemStats(rec.eq[slot]))) sum[s] += v;
        return { bad, sum, drops: Array.from({ length: 400 }, () => newItem(5).b) };
      });
      eq(r.bad, [], 'everyone wears the starter clothes');
      eq(r.sum, { hp: 5, def: 1, atk: 0 }, 'very little defense');
      ok(!r.drops.some(b => /^(cloth_shirt|cloth_pants|basic_)/.test(b || '')), 'they never drop');
    }),

  'whoever comes, and by whatever way, has that one weapon (a tank a shield too), those five clothes, and nothing more':
    () =>
      withGame({ seed: 'arrivals' }, async game => {
        const r = await game.evaluate(() => {
          // The five of the opening come first, and one of them is chosen.
          openingStep();
          openingTake(2);
          const unarmed = S.champs[0].eq.main ?? null;
          openingGift(); // (the townspeople hold the chosen one's weapon until now)
          const five = [...S.champs, ...S.bench],
            bad = [],
            classes = new Set(),
            least = Math.min(...Array.from({ length: 300 }, () => newItem(1).p)),
            look = (c, way) => {
              const { main, ...rest } = c.eq,
                { start, startOff } = WIELD[c.role === 'damage' ? c.cls : c.role] || WIELD_DEFAULT,
                worn = Object.entries(rest).filter(([, it]) => it),
                all = [main, ...worn.map(([, it]) => it)];
              classes.add(c.cls || c.role);
              const right =
                // (A bow is a kind of its own, not one of several.)
                (main?.b || main?.k) === start &&
                (startOff === 'buckler') === (c.role === 'tank') &&
                worn
                  .map(([slot, it]) => slot + it.b)
                  .sort()
                  .join() ===
                  STARTER_CLOTHES.map(([slot, b]) => slot + b)
                    .concat(startOff ? 'off' + startOff : [])
                    .sort()
                    .join() &&
                // Common, of the lowest power there is, and no rune or name of its own.
                all.every(it => !it.g && !it.r && !it.saga && it.p < least) &&
                c.inv.length === 10 &&
                c.inv.every(it => it === null);
              if (!right) bad.push([way, c.name, c.cls || c.role, all.map(it => it?.n), c.inv]);
            };
          // The first party of a town, whatever its hero is.
          for (const role of ['tank', 'healer', 'damage', 'enhancer', 'sabotager'])
            for (let i = 0; i < 12; i++) {
              S.used = [];
              const hero = { name: 'Aria', role, star: 2, tier: 2, v: 1, hero: true };
              addCls(hero);
              summon(hero);
              for (const c of S.champs) look(c, 'first party');
            }
          // Through the portal, until a legend has come too.
          S.bench = [];
          let legends = 0;
          for (let i = 0; i < 3000 && (i < 300 || !legends); i++) {
            const c = newcomer();
            look(c, c.legend ? 'legend' : 'portal');
            if (c.legend) legends++;
            S.bench = [];
          }
          return { bad: bad.slice(0, 3), n: bad.length, classes: [...classes], legends, five: five.length, unarmed }; // prettier-ignore
        });
        eq([r.bad, r.n], [[], 0], 'who came with something else');
        eq(r.classes.length, 9, 'of every class: ' + r.classes);
        eq(
          [r.five, r.unarmed],
          [5, null],
          'the five of the opening, the chosen one unarmed at first',
        );
        ok(r.legends > 0, 'a legend among them');
      }),

  'older champions with empty hands get one weapon, once': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const old = {
          name: 'O',
          role: 'damage',
          cls: 'Archer',
          star: 1,
          tier: 1,
          v: 1,
          inv: Array(10).fill(null),
          eq: {},
        };
        const armed = {
          name: 'A',
          role: 'tank',
          star: 1,
          tier: 1,
          v: 1,
          inv: Array(10).fill(null),
          eq: { main: { k: 'weapon2h', p: 9, n: 'G' } },
        };
        ensureInv(old);
        ensureInv(armed);
        delete old.eq.main;
        ensureInv(old);
        // (A tank of a kept town: clothed already, so not summoned now.)
        const tank = { name: 'T', role: 'tank', star: 1, tier: 1, v: 1, inv: Array(10).fill(null), eq: {}, sc: 1 }; // prettier-ignore
        ensureInv(tank);
        return [armed.eq.main.n, !!old.sw, old.eq.main, tank.eq.main.b, tank.eq.off];
      });
      eq(r, ['G', true, null, 'sword', null], 'kept own weapon, no second starter, no shield');
    }),
};
