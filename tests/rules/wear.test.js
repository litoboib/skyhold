// Worn gear and mending it (js/wear.js): in the town for crystals, in the Mist from the pack.
// (How fast a trip wears it is in keeping.test.js and tripgear.test.js.)
const { withGame, eq } = require('./lib');

module.exports = {
  'the town mends worn pieces together: 5 crystals for every 25 points, paid once or not at all':
    () =>
      withGame({ seed: 'mend' }, async game => {
        await game.found(2);
        const r = await game.evaluate(() => {
          const c = S.champs[0],
            pieces = [c.eq.main, c.eq.chest, { k: 'potion', q: 3 }, null],
            worn = (a, b) => {
              c.eq.main.durability = a;
              c.eq.chest.durability = b;
            },
            now = () => [townMoney(), durability(c.eq.main), durability(c.eq.chest)],
            out = {};
          worn(100, 100);
          S.manaCrystals = 100;
          out.whole = [repairCost(pieces), townRepair(pieces), ...now()];
          // 10 and 16 points: 26 together, which is one part of 25 and a bit.
          worn(90, 84);
          out.price = [repairCost(pieces), repairCost(pieces.slice(0, 1))];
          S.manaCrystals = 9;
          out.poor = [townRepair(pieces), ...now()];
          S.manaCrystals = 100;
          RUN.busy = true;
          out.fight = [townRepair(pieces), ...now()];
          RUN.busy = false;
          out.mended = [townRepair(pieces), ...now()];
          out.again = [townRepair(pieces), ...now()];
          out.potion = pieces[2];
          return out;
        });
        eq(r.whole, [0, false, 100, 100, 100], 'nothing to mend, nothing to pay');
        eq(r.price, [10, 5], 'the price of 26 points, and of 10');
        eq(r.poor, [false, 9, 90, 84], 'one crystal short: nothing is mended, nothing taken');
        eq(r.fight, [false, 100, 90, 84], 'not in a battle');
        eq(r.mended, [true, 90, 100, 100], 'paid once, as good as new');
        eq(r.again, [false, 90, 100, 100], 'a second tap costs nothing');
        eq(r.potion, { k: 'potion', q: 3 }, 'a potion does not wear');
      }),
  'gear below 30 in 100 gives a fifth less, and all of it again once mended': () =>
    withGame({ seed: 'low' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const it = { k: 'chest', p: 40, n: 'Coat' },
          at = d => {
            it.durability = d;
            return itemStats(it);
          };
        return [at(100), at(30), at(29), at(0), at(100)];
      });
      const [whole, thirty, low, none, mended] = r,
        less = Object.fromEntries(
          Object.entries(whole).map(([k, v]) => [k, v - Math.floor(v / 5 + 1e-9)]),
        );
      eq(
        Object.values(whole).some(v => v >= 10),
        true,
        'a piece worth something',
      );
      eq([thirty, mended], [whole, whole], 'as good as new down to 30');
      eq([low, none], [less, less], 'below that a fifth less, however worn');
    }),
  'mending in the Mist makes what the living wear whole, for its price, and heals nobody': () =>
    withGame({ seed: 'field' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        // One wears a strong piece, so that its wear shows in their health.
        S.champs[0].eq.chest = { k: 'chest', p: 60, n: 'Plate', durability: 100 };
        fight(1, true);
        const m = R.mist,
          [a, b, dead] = R.units,
          full = { max: a.max, atk: a.atk, def: a.def },
          main = u => durability(u.c.eq.main);
        for (const g of R.gobs) g.dead = true;
        Object.assign(m, { wood: 5, stone: 9, rollAt: 1e9 });
        const before = [craft(R, 'mend') === t('field.unavailable'), m.wood, m.stone];
        // Worn low enough to count, and set out again in it.
        for (const u of R.units) for (const it of Object.values(u.c.eq)) it.durability = 20;
        const was = eqBonus(a.c),
          bond = bondMul(a.c, S.champs);
        S.champs[0].eq.chest.durability = 100;
        const lost = Math.round((eqBonus(a.c).hp - was.hp) * bond);
        S.champs[0].eq.chest.durability = 20;
        a.max -= lost;
        a.hp = 7;
        Object.assign(dead, { dead: true, hp: 0, buried: true });
        R.t = 1000;
        const foe = R.gobs[0];
        Object.assign(foe, { dead: false, aggro: true });
        const hunted = [craft(R, 'mend') === t('field.unavailable'), main(b), m.stone];
        Object.assign(foe, { dead: true, aggro: false });
        craft(R, 'mend');
        const after = {
          paid: [m.wood, m.stone],
          worn: [main(a), main(b), main(dead)],
          hp: a.hp,
          max: a.max - full.max,
          lost: lost > 0,
        };
        // Wear counts again from here only: ten more seconds are one point.
        R.t = 1010;
        m.duration = 1e9;
        wearParty(R);
        return { before, hunted, after, later: main(b) };
      });
      eq(r.before, [true, 5, 9], 'nothing worn: nothing to do, nothing taken');
      eq(r.hunted, [true, 20, 9], 'not while a monster is after them');
      eq(r.after.paid, [4, 6], 'a wood and three stone');
      eq(r.after.worn, [100, 100, 20], 'the living’s gear is whole; the dead’s is left');
      eq([r.after.hp, r.after.lost, r.after.max], [7, true, 0], 'health they could have, not have');
      eq(r.later, 99, 'the wear before the mending is not counted again');
    }),
};
