// Gear on screen: moving gear and potions on the Inventory screen, grade letters. The rules of gear
// are in tests/rules/gear.test.js.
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
