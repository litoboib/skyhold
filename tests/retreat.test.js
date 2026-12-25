// There is no retreat from a dungeon, and falling back from a town's defense asks first (the owner's
// decisions, 25 December 2026).
const { withPage, newGame, eq, ok } = require('./lib');

const phone = { seed: 'retreat', viewport: { width: 640, height: 360 }, touch: true };
// A battle that neither side can end by itself, with its buttons on screen.
const battle = (page, defense) =>
  page.evaluate(defense => {
    SET.t3d = false;
    S.res.food = 200;
    if (defense) {
      S.breakQ = 1;
      startDefense();
      byId('rgo').click();
    } else startDungeon(1);
    for (const u of R.units) u.hp = u.max = 1e6;
    for (const g of R.gobs) g.hp = g.max = 1e6;
    raidHud();
  }, defense);
const asks = page => page.locator('#ask').isVisible();
// (The question does not hear a tap that comes at once: it was meant for the button under it.)
const answer = async (page, which) => {
  await page.waitForTimeout(700);
  await page.tap(`[data-ask=${which}]`);
};

module.exports = {
  'a dungeon has no Retreat button, and Leave comes with the win': () =>
    withPage(phone, async page => {
      await newGame(page, 3);
      await battle(page, false);
      await page.waitForFunction(() => byId('rtop').textContent);
      ok(!(await page.locator('#rret').isVisible()), 'no way out while the fight is on');
      await page.evaluate(() => {
        R.won = true;
        raidHud();
      });
      await page.waitForSelector('#rret:not([hidden])');
      ok(/Leave/.test(await page.textContent('#rret')), 'Leave');
      await page.tap('#rret');
      await page.waitForFunction(() => !R || R.over);
      ok(!(await asks(page)), 'and no question');
      eq(await page.evaluate(() => S.last), 'win', 'left as the winner');
    }),
  'Fall back asks before the party leaves a town’s defense': () =>
    withPage(phone, async page => {
      await newGame(page, 9);
      await battle(page, true);
      await page.tap('#rret');
      await page.waitForSelector('#ask[open]');
      ok(await page.evaluate(() => !!R && !R.over), 'one tap does not end the battle');
      const words = await page.evaluate(() => [byId('askq').textContent, byId('askd').textContent]);
      ok(/fall back/i.test(words[0]) && /breaks into the town/.test(words[1]), words.join(' | '));
      await answer(page, 'no');
      ok(!(await asks(page)), 'no: the question goes away');
      ok(await page.evaluate(() => !!R && !R.over && !R.retreated), 'and the battle goes on');
      await page.waitForTimeout(700);
      await page.tap('#rret');
      await page.waitForSelector('#ask[open]');
      await answer(page, 'yes');
      await page.waitForFunction(() => !R || R.over);
      eq(await page.evaluate(() => !R || R.retreated), true, 'yes: the party falls back');
    }),
  'a defense that ends while Fall back asks takes the question away': () =>
    withPage(phone, async page => {
      await newGame(page, 9);
      await battle(page, true);
      await page.tap('#rret');
      await page.waitForSelector('#ask[open]');
      await page.evaluate(() => {
        raidFinish(false);
        raidHud(true);
      });
      await page.waitForFunction(() => !byId('ask').open);
      ok(await page.evaluate(() => !R || !R.retreated), 'not fallen back');
    }),
};
