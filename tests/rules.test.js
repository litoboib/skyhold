// Rules a screen or a reload has a part in: upgrades, death and the store. The others are in
// tests/rules/, run without a browser.
const { withPage, newGame, reloadWith, ok, eq } = require('./lib');

module.exports = {
  'a building stops at level 10, however its upgrade is asked for': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.plots[0] = { k: 'farm', l: 9, hp: 1000, w: [] };
        Object.assign(S.res, { wood: 1e6, stone: 1e6, ore: 1e6, food: 1e6 });
        S.manaCrystals = 1e6;
        UI.msel = 0;
        act('up');
        const nine = S.plots[0].l;
        S.plots[0].hp = 1000;
        act('up');
        return [nine, S.plots[0].l];
      });
      eq(r, [10, 10], 'level after one upgrade, and after asking again');
    }),
  // Permadeath: the fallen leave the party for good, and a reload does not bring them back.
  'the fallen stay fallen, even after a reload': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const who = await page.evaluate(() => {
        const team = S.champs.map((c, i) => ({ ...c, hp: i === 1 ? 0 : 10 }));
        runResult(false, team, 3);
        save();
        return team[1].name;
      });
      const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
      await reloadWith(page, raw);
      const r = await page.evaluate(
        who => [
          allC().some(c => c.name === who),
          (S.fallen || []).some(f => f.n === who && f.L === 3),
        ],
        who,
      );
      eq(r, [false, true], who + ' is gone and remembered among the fallen');
    }),
  'a skin costs its price once, and only with enough crystals': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 0);
      const k = await page.evaluate(() => {
        S.manaCrystals = 750;
        UI.tab = 'store';
        draw();
        return SKINS.find(s => s.p > 750).id;
      });
      ok(await page.locator(`[data-buy="${k}"]`).isDisabled(), 'too dear: the button is off');
      await page.evaluate(() => {
        S.manaCrystals = 2000;
        draw();
      });
      await page.click(`[data-buy="${k}"]`);
      eq(await page.evaluate(() => S.manaCrystals), 2000, 'the first tap only asks to confirm');
      // (A tap at once would be the second of a double tap: tests/doubletap.test.js.)
      await page.waitForTimeout(700);
      await page.click(`[data-buy="${k}"]`);
      const r = await page.evaluate(
        k => [S.manaCrystals, S.skins.filter(s => s === k).length, SKINS.find(s => s.id === k).p],
        k,
      );
      eq([r[0], r[1]], [2000 - r[2], 1], 'bought once, for its price');
      ok((await page.locator(`[data-buy="${k}"]`).count()) === 0, 'then it shows as owned');
    }),
};
