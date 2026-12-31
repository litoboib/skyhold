// Gear rules: stats, who can wield and wear what, drops and grades.
const { withGame, ok, eq } = require('./lib');

module.exports = {
  'who can hold two weapons swaps a two-handed one straight for a one-handed one': async () => {
    let r;
    await withGame(async game => {
      await game.found(1);
      r = await game.evaluate(() => {
        const c = allC()[0];
        Object.assign(c, { role: 'damage', cls: 'Brawler' });
        c.inv = c.inv.map(() => null);
        const [big, axe] = ['warhammer', 'axe'].map(b => newItem(1, b));
        c.eq = { main: big };
        c.inv[0] = axe;
        const now = wornFor(c, axe) === big;
        return [now, equip(c, 0), c.eq.main === axe, c.inv[0] === big, !!c.eq.off];
      });
    });
    eq(r, [true, '', true, true, false]);
  },
  'the enchanter takes nothing for the rune an item already has': async () => {
    let r;
    await withGame(async game => {
      await game.found(1);
      r = await game.evaluate(() => {
        const c = allC()[0],
          it = Object.assign(newItem(1, 'axe'), { r: 'fire' });
        S.manaCrystals = 9999;
        S.res.ore = 99;
        return [enchant({ k: 'tower', w: [c.name] }, it, 'fire'), S.manaCrystals, S.res.ore];
      });
    });
    eq(r, [null, 9999, 99]);
  },
  'plain items give the stats they always have': () =>
    withGame(async game => {
      // The formulas from before gear.js existed; items from old saves must keep these stats.
      const bad = await game.evaluate(() => {
        const RG = { bow: 1.6, longbow: 1.8, hcrossbow: 2, dcrossbow: 1.4 };
        const old = (k, p) => {
          const q = { hp: 0, atk: 0, def: 0 };
          if (k === 'weapon1h') q.atk += p;
          else if (k === 'weapon2h') q.atk += Math.round(p * 1.6);
          else if (RG[k]) q.atk += Math.round(p * RG[k]);
          else if (k === 'shield') ((q.def += Math.ceil(p / 2)), (q.hp += p * 3));
          else if (['necklace', 'ring', 'bracelet'].includes(k))
            ((q.atk += Math.ceil(p / 2)), (q.hp += p * 2));
          else ((q.hp += p * 4), (q.def += Math.ceil(p / 3)));
          return q;
        };
        const b = [];
        for (const k in GEAR)
          for (let p = 1; p <= 200; p++) {
            const a = old(k, p),
              n = eqBonus({ eq: { x: { k, p } } });
            if (a.hp !== n.hp || a.atk !== n.atk || a.def !== n.def) b.push(k + p);
          }
        return b;
      });
      ok(!bad.length, 'changed: ' + bad.slice(0, 5).join(', '));
    }),

  'classes wield and wear only what they may': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const mk = (role, cls) => {
          const c = { name: 'X', role, cls, star: 1, tier: 1, v: 1 };
          ensureInv(c);
          return c;
        };
        const mage = mk('damage', 'Mage'),
          tank = mk('tank'),
          sin = mk('damage', 'Assassin');
        const put = (c, it) => {
          c.inv[0] = it;
          return equip(c, 0);
        };
        return {
          magePlate: put(mage, { k: 'chest', b: 'plate_cuirass', p: 5, n: 'p' }),
          mageRobe: put(mage, { k: 'chest', b: 'robe', p: 5, n: 'r' }),
          mageSword: put(mage, { k: 'weapon1h', b: 'sword', p: 5, n: 's' }),
          tankPlate: put(tank, { k: 'chest', b: 'plate_cuirass', p: 5, n: 'p' }),
          tankShield: put(tank, { k: 'shield', b: 'kite_shield', p: 5, n: 'k' }),
          sinOff: [
            put(sin, { k: 'weapon1h', b: 'dagger', p: 5, n: 'd2' }),
            !!sin.eq.main,
            !!sin.eq.off,
          ],
          archerBow: canUse(mk('damage', 'Archer'), 'longbow'),
          archerSword: canUse(mk('damage', 'Archer'), 'weapon1h'),
        };
      });
      ok(/cannot wear heavy/.test(r.magePlate), 'a mage wore plate');
      eq(r.mageRobe, '', 'a mage wears a robe');
      ok(r.mageSword, 'a mage held a one-handed sword');
      eq([r.tankPlate, r.tankShield], ['', ''], 'a tank wears plate and a shield');
      eq(r.sinOff, ['', true, true], 'an assassin dual wields');
      eq([r.archerBow, r.archerSword], [true, false], 'archers use bows only');
    }),

  'drops have types, qualities and grades by level': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const g = L => {
          const c = {};
          for (let i = 0; i < 20000; i++) {
            const k = newItem(L).g || 'common';
            c[k] = (c[k] || 0) + 1;
          }
          return c;
        };
        const some = Array.from({ length: 2000 }, () => newItem(4)),
          // (Types only one monster has do not count: an ordinary bow has no type.)
          types = new Set(
            Object.values(BASES)
              .filter(B => B.drop !== 0)
              .map(B => B.k),
          );
        return {
          L1: g(1),
          L3: g(3),
          L15: g(15),
          named: some.every(it => /^(Worn|Sturdy|Fine|Runed|Gleaming) /.test(it.n)),
          typed: some.every(it => !!it.b === types.has(it.k)),
          power: some.every(it => it.p >= 6 && it.p <= 10),
          rareStats: itemStats({ k: 'chest', b: 'chain_shirt', p: 10, g: 'rare' }).hp,
        };
      });
      ok(!r.L1.rare && !r.L1.epic, 'rare or better dropped on level 1');
      ok(r.L1.uncommon > 4000 && r.L1.uncommon < 5600, 'about 24% uncommon on level 1');
      ok(r.L3.rare > 900 && r.L3.rare < 1500, 'about 6% rare from level 3');
      ok(r.L15.legendary > 30 && r.L15.legendary < 160, 'about 0.4% legendary from level 15');
      ok(r.named && r.typed && r.power, 'drop naming, type or power');
      eq(r.rareStats, 52, 'a rare chain shirt of power 10 gives 52 health');
    }),

  'each class holds only the weapons on its list; one held from before stays until it is taken off':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          const can = (role, cls) =>
              Object.keys(BASES)
                .filter(
                  b =>
                    GEAR[BASES[b].k].grp && canUse({ role, cls }, BASES[b].k, { k: BASES[b].k, b }),
                )
                .sort()
                .join(' '),
            c = {
              name: 'Kept',
              star: 1,
              role: 'healer',
              cls: null,
              eq: { main: { k: 'weapon2h', b: 'greataxe', p: 9, n: 'Old axe' } },
              inv: Array(10).fill(null),
            };
          ensureInv(c);
          const held = c.eq.main.b,
            adds = eqBonus(c).atk > 9;
          unequip(c, 'main');
          const at = c.inv.findIndex(x => x?.b === 'greataxe');
          return {
            mage: can('damage', 'Mage'),
            sin: can('damage', 'Assassin'),
            archer: can('damage', 'Archer'),
            sab: can('sabotager'),
            kept: [held, adds, equip(c, at) !== '', c.eq.main || null],
            // An item from before item types goes by its kind.
            old: [
              canUse({ role: 'damage', cls: 'Brawler' }, 'weapon2h'),
              canUse({ role: 'damage', cls: 'Assassin' }, 'weapon2h'),
            ],
            cleaver: usersOf({ k: 'weapon2h', b: 'chief_cleaver' }),
            ring: usersOf({ k: 'ring', b: 'ring' }),
          };
        });
        eq(r.mage, 'shaman_staff staff wand', 'a mage');
        eq(r.sin, 'dagger goblin_dagger goblin_sword sword', 'an assassin');
        eq(r.archer, 'goblin_bow', 'an archer, of the item types');
        eq(r.sab, 'dagger goblin_dagger sickle spear', 'a saboteur');
        eq(r.kept, ['greataxe', true, true, null], 'an old weapon is kept, but not taken up again');
        eq(r.old, [true, false], 'weapons without a type');
        eq([r.cleaver, r.ring], [['Brawler', 'Guardian'], []], 'whose it is, by name');
      }),

  'a set gives a little with three pieces and a little more with all five, and says so': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const out = {};
        for (const id in SETS) {
          const c = {
              name: 'Setta',
              role: 'tank',
              star: 3,
              tier: 1,
              v: 1,
              inv: [],
              eq: {},
              sc: 1,
              sw: 1,
            },
            at = {};
          for (let n = 0; n <= 5; n++) {
            const own = n && SETS[id].pieces[n - 1];
            if (own) c.eq[GEAR[BASES[own].k].slots[0]] = { k: BASES[own].k, b: own, p: 5, n: own };
            const all = stats(c),
              kept = SETS[id].pieces;
            SETS[id].pieces = Array(5).fill('none');
            const bare = stats(c);
            SETS[id].pieces = kept;
            at[n] = [all.hp - bare.hp, all.atk - bare.atk, all.def - bare.def, bare.hp, bare.atk];
          }
          out[id] = at;
        }
        return out;
      });
      for (const [id, some, all] of [
        ['ragged', [0.03, 0.03], [0.05, 0.05]],
        ['powder', [0, 0.05], [0, 0.08]],
        ['chief', [0.05, 0], [0.08, 0]],
      ])
        for (let n = 0; n <= 5; n++) {
          const [hp, atk, def, H, A] = r[id][n],
            [h, a] = n === 5 ? all : n >= 3 ? some : [0, 0];
          eq([hp, atk, def], [Math.ceil(H * h - 1e-9), Math.ceil(A * a - 1e-9), 0], id + ' ' + n);
        }
    }),
};
