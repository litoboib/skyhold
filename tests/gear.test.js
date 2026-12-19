// Gear rules: stats, who can wield and wear what, drops, grades, starting weapons; moving gear
// and potions on the Inventory screen.
const { withPage, newGame, ok, eq } = require('./lib');

module.exports = {
  'both stash views reach later loot and clamp after a transfer': () =>
    withPage(async page => {
      await newGame(page, 4);
      const result = await page.evaluate(() => {
        const c = allUnits()[0].c;
        c.inv = c.inv.map(() => null);
        S.stash = Array.from({ length: 31 }, (_, i) => ({ k: 'ring', p: 3, n: 'Ring ' + i }));
        S.res.potion = 0.5;
        Object.assign(UI, { view: 'game', tab: 'inv', usel: 0, dbag: 'bag', isel: null });
        draw();
        const root = document.getElementById('stashv');
        const tap = sel => root.querySelector(sel).click();
        const pack = !!root.querySelector('#pk');
        tap('[data-db="stash"]');
        const count = root.querySelectorAll('[data-h]').length;
        tap('[data-h="0"]');
        tap('[data-stash-page="1"]');
        const cleared = !root.querySelector('#gv');
        tap('[data-stash-page="-1"]');
        Object.assign(UI, { tab: 'units', ugrid: false, utab: 'gear' });
        draw();
        const units = document.getElementById('units');
        units.querySelector('[data-stash-page="1"]').click();
        units.querySelector('[data-h="30"]').click();
        units.querySelector('#gv').click();
        return [
          pack,
          count,
          cleared,
          c.inv[0].n,
          S.stash.length,
          UI.stashPage,
          !!units.querySelector('[data-h="0"]'),
        ];
      });
      eq(result, [false, 30, true, 'Ring 30', 30, 0, true], 'stash navigation and transfer');
    }),
  'plain items give the stats they always have': () =>
    withPage(async page => {
      // The formulas from before gear.js existed; items from old saves must keep these stats.
      const bad = await page.evaluate(() => {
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
    withPage(async page => {
      const r = await page.evaluate(() => {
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
    withPage(async page => {
      const r = await page.evaluate(() => {
        const g = L => {
          const c = {};
          for (let i = 0; i < 20000; i++) {
            const k = newItem(L).g || 'common';
            c[k] = (c[k] || 0) + 1;
          }
          return c;
        };
        const it = newItem(4);
        return {
          L1: g(1),
          L3: g(3),
          L15: g(15),
          named: /^(Worn|Sturdy|Fine|Runed|Gleaming) /.test(it.n),
          typed:
            Object.values(GEAR).every((G, i) => true) &&
            (!!it.b || !Object.keys(BASES).some(b => BASES[b].k === it.k)),
          power: it.p >= 6 && it.p <= 10,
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
  // Grades show a letter as well as a colour, and the text size setting scales the text.
  'grade letters and text size': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        const c = S.champs[0];
        c.inv[0] = { ...c.inv[0], ...newItem(5), g: 'rare' };
        c.inv[1] = { ...newItem(5), g: 'common' };
        UI.tab = 'units';
        UI.usel = 0;
        UI.ugrid = false;
        UI.utab = 'gear';
        draw();
        const slots = [...document.querySelectorAll('[data-v]')].slice(0, 2),
          size = () =>
            parseFloat(getComputedStyle(document.querySelector('.tabs button')).fontSize);
        const out = { marks: slots.map(b => b.dataset.gr || null), normal: size() };
        SET.ts = 1.3;
        applyTextSize();
        out.larger = size();
        return out;
      });
      eq(r.marks, ['R', null], 'grade letters (none for common)');
      ok(Math.abs(r.larger / r.normal - 1.3) < 0.02, 'text grows: ' + JSON.stringify(r));
    }),
  'potions pack into a bag and go back, and a piece goes to the stash': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        const c = allUnits()[0].c;
        c.inv = c.inv.map(() => null);
        c.inv[0] = { k: 'ring', p: 3, n: 'Plain Ring' };
        S.res.potion = 2;
        S.stash = [];
        UI.view = 'game';
        UI.tab = 'inv';
        UI.usel = 0;
        UI.isel = null;
        draw();
        const root = document.getElementById('stashv'),
          tap = sel => root.querySelector(sel).click();
        tap('[data-db="bag"]');
        tap('#pk');
        const packed = { town: S.res.potion, bag: bagCount(c, 'potion') };
        const at = c.inv.findIndex(x => x && x.k === 'potion');
        tap(`[data-v="${at}"]`);
        tap('#rt');
        const back = { town: S.res.potion, bag: bagCount(c, 'potion') };
        tap('[data-v="0"]');
        tap('#st2');
        return { packed, back, stash: S.stash.map(x => x.n), bag0: c.inv[0] };
      });
      eq(r.packed, { town: 1, bag: 1 }, 'one potion packed');
      eq(r.back, { town: 2, bag: 0 }, 'and returned');
      eq([r.stash, r.bag0], [['Plain Ring'], null], 'the ring went to the stash');
    }),
};
