// Bags, the stash and what champions wear (js/inventory.js): moving gear and potions never makes or
// loses any, and what each piece is worth.
const { withGame, eq, ok } = require('./lib');

const inTown = (seed, fn) => () =>
  withGame({ seed }, async game => {
    await game.found(1);
    await fn(game);
  });

module.exports = {
  'two hands hold one two-handed weapon, or two pieces; what is taken off goes to the bag': inTown(
    'hands',
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0], // (a tank)
          out = {};
        const sword = { k: 'weapon1h', b: 'sword', p: 5, n: 'Sword' },
          great = { k: 'weapon2h', b: 'greatsword', p: 5, n: 'Greatsword' },
          shield = { k: 'shield', b: 'kite_shield', p: 5, n: 'Shield' };
        const hands = () => [c.eq.main?.n || '-', c.eq.off?.n || '-'],
          bag = () => c.inv.map(it => it?.n || '').join(',');
        c.eq = {};
        c.inv = [sword, great, shield, ...Array(7).fill(null)];
        out.sword = [equip(c, 0), ...hands(), bag()];
        out.shield = [equip(c, 2), ...hands(), bag()];
        out.great = [equip(c, 1), ...hands(), bag()]; // (the shield is in the way)
        out.off = [unequip(c, 'off'), ...hands(), bag()];
        out.swap = [equip(c, 1), ...hands(), bag()];
        out.no = [equip(c, 0), ...hands(), bag()]; // (both hands are full)
        out.nothing = [equip(c, 9), unequip(c, 'off'), equip(c, 9)];
        c.inv.fill(sword);
        out.full = [unequip(c, 'main'), ...hands()];
        return out;
      });
      const rest = ',,,,,,,';
      eq(
        [r.sword, r.shield],
        [
          ['', 'Sword', '-', ',Greatsword,Shield' + rest],
          ['', 'Sword', 'Shield', ',Greatsword,' + rest],
        ],
      );
      ok(r.great[0], 'the player is told why');
      eq(r.great.slice(1), ['Sword', 'Shield', ',Greatsword,' + rest]);
      eq(r.off, ['', 'Sword', '-', 'Shield,Greatsword,' + rest]);
      eq(r.swap, ['', 'Greatsword', '-', 'Shield,Sword,' + rest]);
      ok(r.no[0], 'told why');
      eq(r.no.slice(1), ['Greatsword', '-', 'Shield,Sword,' + rest]);
      eq(r.nothing, ['', '', '']);
      ok(r.full[0], 'told that the bag is full');
      eq(r.full.slice(1), ['Greatsword', '-']);
    },
  ),
  'a second ring or blade goes to the free place, a third changes places with the first': inTown(
    'rings',
    async game => {
      const r = await game.evaluate(() => {
        const wear = (c, k, slots, more = {}) => {
          c.eq = {};
          c.inv = Array(10).fill(null);
          return [1, 2, 3].map(i => {
            c.inv[0] = { k, p: i, n: 'x' + i, ...more };
            equip(c, 0);
            return [...slots.map(s => c.eq[s]?.n || '-'), c.inv[0]?.n || '-'].join(' ');
          });
        };
        const tank = S.champs[0],
          assassin = { name: 'X', role: 'damage', cls: 'Assassin', star: 1, tier: 1 };
        ensureInv(assassin);
        const blade = { b: 'dagger' };
        return [
          wear(tank, 'ring', ['ring1', 'ring2']),
          wear(assassin, 'weapon1h', ['main', 'off'], blade),
          wear(tank, 'weapon1h', ['main', 'off'], { b: 'sword' }), // (no second blade for a tank)
        ];
      });
      eq(r, [
        ['x1 - -', 'x1 x2 -', 'x3 x2 x1'],
        ['x1 - -', 'x1 x2 -', 'x3 x2 x1'],
        ['x1 - -', 'x2 - x1', 'x3 - x2'],
      ]);
    },
  ),
  'consumables lie in the bag five to a place, and in the stash in one heap of a kind': inTown(
    'heaps',
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          out = {};
        const bag = () => c.inv.map(it => (it ? it.k[0] + (it.q ?? '') : '.')).join(''),
          stash = () => S.stash.map(it => it.k[0] + (it.q ?? '')).join(' ');
        c.inv = [{ k: 'stoneskin', q: 3 }, null, { k: 'firebomb', q: 1 }, ...Array(7).fill(null)];
        S.stash = [{ k: 'stoneskin', q: 9 }];
        out.take = [fromStash(c, 0), bag(), stash()];
        out.back = [toStash(c, 0), toStash(c, 1), toStash(c, 2), bag(), stash()];
        // A place with nothing in it puts nothing there.
        out.empty = [toStash(c, 1), bag(), stash()];
        // Room for only some of it: the rest stays.
        c.inv = Array(10).fill({ k: 'ring', p: 1, n: 'r' });
        c.inv[4] = { k: 'stoneskin', q: 4 };
        out.some = [fromStash(c, 0), bag(), stash()];
        const said = fromStash(c, 0);
        out.none = [said !== '', bag(), stash()];
        // Gear is one piece, one place.
        S.stash = [
          { k: 'chest', p: 1, n: 'a' },
          { k: 'chest', p: 1, n: 'b' },
        ];
        out.gear = [fromStash(c, 1) !== '', S.stash.length];
        c.inv[7] = null;
        out.moved = [fromStash(c, 1), c.inv[7].n, S.stash.map(it => it.n).join()];
        return out;
      });
      eq(r, {
        take: ['', 's5s5f1s2......', ''],
        back: ['', '', '', '...s2......', 's10 f1'],
        empty: ['', '...s2......', 's10 f1'],
        some: ['', 'rrrrs5rrrrr', 's9 f1'],
        none: [true, 'rrrrs5rrrrr', 's9 f1'],
        gear: [true, 2],
        moved: ['', 'b', 'a'],
      });
    },
  ),
  'a potion taken out of the bag goes back to the town, one at a time': inTown(
    'potions',
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        c.inv = Array(10).fill(null);
        S.res.potion = 7;
        const look = () => [S.res.potion, c.inv[0]?.q || 0, c.inv[1]?.q || 0],
          packed = [packPotion(c, 6), ...look()];
        const back = [returnPotion(c, 1), ...look(), c.inv[1]];
        const more = [returnPotion(c, 0), ...look()];
        const none = [packPotion(c, 9) !== '', packPotion(c, 0) !== '', ...look()];
        return { packed, back, more, none };
      });
      eq(r, {
        packed: ['', 1, 5, 1],
        back: [false, 2, 5, 0, null],
        more: [true, 3, 4, 0],
        none: [true, true, 3, 4, 0],
      });
    },
  ),
  'a rune adds to the piece it is on, by its power, and only a weapon’s lends an element': inTown(
    'runes',
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          on = (k, b, rune) => {
            c.eq = { [GEAR[k].slots[0]]: { k, b, p: 10, n: 'x', ...(rune && { r: rune }) } };
            const plain = { ...eqBonus({ eq: { x: { k, b, p: 10 } } }) },
              q = eqBonus(c),
              f = runeFx(c);
            return [q.atk - plain.atk, q.def - plain.def, q.hp - plain.hp, f.spd, f.crit, f.els];
          };
        const out = {};
        for (const el of Object.keys(ELS)) out[el] = on('weapon1h', 'sword', el);
        out.shirt = on('chest', 'cloth_shirt', 'fire');
        out.none = on('chest', 'cloth_shirt');
        // Learning one: 60 in 100, 3 more a level, 10 more with their own element, 95 at most.
        const mage = (el, hours) => ({ role: 'damage', cls: 'Mage', el, sk: { arcane: hours } }),
          chance = (ws, rune) => Math.round(enchChance(ws, rune) * 100);
        out.chance = [
          chance([], 'fire'),
          chance([mage('water', 0)], 'fire'),
          chance([mage('fire', 0)], 'fire'),
          chance([mage('water', 96)], 'fire'),
          chance([mage('water', 96), mage('fire', 0)], 'fire'), // (the best one teaches)
          chance([mage('fire', 9999)], 'fire'),
        ];
        out.price = [enchCost({ p: 1 }), enchCost({ p: 10 })];
        return out;
      });
      eq(r, {
        fire: [5, 0, 0, 0, 0, ['fire']],
        water: [0, 0, 30, 0, 0, ['water']],
        earth: [0, 4, 0, 0, 0, ['earth']],
        wind: [0, 0, 0, 0.04, 0, ['wind']],
        lightning: [0, 0, 0, 0, 0.03, ['lightning']],
        shirt: [5, 0, 0, 0, 0, []],
        none: [0, 0, 0, 0, 0, []],
        chance: [0, 60, 70, 72, 72, 95],
        price: [
          { crystals: 115, ore: 2 },
          { crystals: 250, ore: 5 },
        ],
      });
    },
  ),
  'a try at a rune costs its price whether it takes or not, and nothing with nobody to try': inTown(
    'tries',
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          tower = { k: 'tower', l: 1, hp: 100, w: [c.name] },
          n = { took: 0, not: 0 },
          wrong = [];
        c.sk = {};
        c.el = 'water';
        const it = { k: 'chest', p: 10, n: 'x' },
          own = (crystals, ore) => {
            S.manaCrystals = crystals;
            S.res.ore = ore;
          };
        for (let i = 0; i < 1000; i++) {
          delete it.r;
          own(251, 6);
          const took = enchant(tower, it, 'fire');
          if (S.manaCrystals !== 1 || S.res.ore !== 1) wrong.push('the price');
          if ((it.r === 'fire') !== took) wrong.push('the rune');
          n[took ? 'took' : 'not']++;
        }
        delete it.r;
        own(249, 9);
        const short = [enchant(tower, it, 'fire'), S.manaCrystals, S.res.ore];
        own(300, 9);
        const nobody = [enchant({ w: [] }, it, 'fire'), S.manaCrystals, S.res.ore, 'r' in it];
        return { n, wrong, short, nobody };
      });
      eq([r.wrong, r.short, r.nobody], [[], [null, 249, 9], [null, 300, 9, false]]);
      ok(r.n.took > 530 && r.n.took < 670, '60 in 100: ' + r.n.took);
    },
  ),
};
