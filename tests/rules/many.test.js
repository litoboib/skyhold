// Several at once: camp kits made from the pack on a trip (js/pack.js) and potions packed into a
// bag (js/inventory.js). N at once must be exactly N one at a time, and never more than there is.
const { withGame, eq } = require('./lib');

// Runs `code` in a game of its own (the same seed each time), out on a trip.
const onTrip = async (code, arg) => {
  let r;
  await withGame({ seed: 'many' }, async game => {
    await game.found(1);
    // (All in one go: a trip keeps real time, so between two calls it would move on.)
    const go = (code, arg) => {
      S.res.food = 50;
      fight(1, {});
      R.gobs.forEach(g => (g.aggro = false));
      R.speed = 1;
      Object.assign(R.mist, { wood: 20, stone: 6, crystals: 30, kits: 1 });
      return eval('(' + code + ')')(arg);
    };
    r = await game.evaluate(
      ([go, code, arg]) => eval('(' + go + ')')(code, arg),
      [String(go), String(code), arg],
    );
  });
  return r;
};

module.exports = {
  'five camp kits at once are exactly five made one by one': async () => {
    const make = each => {
      const said = each.map(n => craft(R, 'kits', n));
      delete R.mist.at; // (the real time of the last save)
      return { said, trip: JSON.stringify(R.mist), town: JSON.stringify(S.res), dice: rand() };
    };
    const one = await onTrip(make, [1, 1, 1, 1, 1]),
      all = await onTrip(make, [5]);
    eq(all.said, ['5 camp kits packed'], 'said');
    eq([all.trip, all.town, all.dice], [one.trip, one.town, one.dice], 'the same trip and dice');
    const m = JSON.parse(all.trip);
    eq([m.wood, m.stone, m.crystals, m.kits], [5, 1, 30, 6], 'paid and made');
  },
  'no more camp kits than the wood and stone make, and nothing else in numbers': async () => {
    const r = await onTrip(() => {
      const m = R.mist,
        all = () => JSON.stringify(m),
        was = all(),
        most = [kitsMost(R)],
        price = fieldRecipes(R, 6)[0];
      const no = [7, 0, -1, 1.5, NaN].map(n => craft(R, 'kits', n));
      no.push(craft(R, 'dropWood', 2), craft(R, 'torch', 2));
      R.gobs[0].aggro = true;
      no.push(craft(R, 'kits', 2));
      R.gobs[0].aggro = false;
      const same = all() === was;
      craft(R, 'kits', 6);
      most.push(kitsMost(R));
      return { most, price: [price.cost, price.label, price.enabled], no, same, kits: m.kits };
    });
    eq(r.most, [6, 0], 'the most, before and after');
    eq(r.price, ['18 wood · 6 stone', '6 camp kits', true], 'the price of six');
    eq(r.no, Array(8).fill('Check supplies and wait until safe.'), 'refused');
    eq([r.same, r.kits], [true, 7], 'a refusal takes nothing');
  },
  'potions packed at once lie as if packed one by one, and never more than there are or fit': () =>
    withGame({ seed: 'many' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const stack = BAG.stack,
          ring = { k: 'ring', p: 3, n: 'Ring' },
          c = S.champs[0],
          fill = () => {
            c.inv = c.inv.map(() => ({ ...ring }));
            c.inv[1] = null;
            c.inv[4] = { k: 'potion', q: stack - 1 };
            S.res.potion = 50;
          },
          look = () => JSON.stringify([c.inv, S.res.potion]);
        fill();
        const most = potionsMost(c),
          start = look(),
          tooMany = [packPotion(c, most + 1), look() === start];
        for (let i = 0; i < most; i++) packPotion(c);
        const single = look();
        const full = packPotion(c);
        fill();
        const said = packPotion(c, most),
          same = look() === single;
        fill();
        S.res.potion = 1;
        const short = [potionsMost(c), packPotion(c, 2), S.res.potion];
        return { room: most - stack, tooMany, full, said, same, short };
      });
      eq(r.room, 1, 'an empty place and the last of a stack');
      eq(r.tooMany, ['Inventory is full.', true], 'one too many: none');
      eq([r.full, r.said, r.same], ['Inventory is full.', '', true], 'the same bag and stock');
      eq(r.short, [1, 'No whole potion available in town.', 1], 'more than the town has');
    }),
};
