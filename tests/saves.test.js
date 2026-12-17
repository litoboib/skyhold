// Saves: older saves are upgraded, unreadable ones are kept aside, and a save made by a newer
// version of the game is never overwritten.
const { withPage, newGame, ok, eq } = require('./lib');

// Puts raw text in the save slot and reloads the game.
async function reloadWith(page, raw) {
  await page.evaluate(r => localStorage.setItem('skyhold', r), raw);
  await page.reload();
  await page.waitForTimeout(400);
}

module.exports = {
  'a save from before versions loads and is upgraded': () =>
    withPage(async page => {
      await newGame(page);
      const before = await page.evaluate(() => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        delete s.v;
        return { raw: JSON.stringify(s), n: s.champs.length };
      });
      await reloadWith(page, before.raw);
      const r = await page.evaluate(() => [S.v === SAVE_V, S.champs.length, saveProblem]);
      eq(r, [true, before.n, null], 'upgraded save');
      ok(await page.locator('#lnote').isHidden(), 'no notice for a good save');
    }),
  'an unreadable save is kept aside, not overwritten': () =>
    withPage(async page => {
      await reloadWith(page, '{"champs": [broken');
      const r = await page.evaluate(() => [saveProblem, localStorage.getItem('skyhold-broken')]);
      eq(r, ['broken', '{"champs": [broken'], 'broken save kept');
      ok(await page.locator('#lnote').isVisible(), 'the player is told');
    }),
  'a save from a newer version is never overwritten': () =>
    withPage(async page => {
      await newGame(page);
      const raw = await page.evaluate(() => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.v = SAVE_V + 5;
        return JSON.stringify(s);
      });
      await reloadWith(page, raw);
      const after = await page.evaluate(() => {
        S.res.gold += 100;
        save();
        return [saveProblem, localStorage.getItem('skyhold')];
      });
      eq(after, ['newer', raw], 'newer save untouched');
      ok(await page.locator('#lnote').isVisible(), 'the player is told');
    }),
};
