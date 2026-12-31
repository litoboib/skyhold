// There is no retreat from a dungeon and no falling back from a town's defense: the party wins or
// falls (the owner's decisions, 25 December 2026). The button comes with the win, to leave by.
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
      raidHud();
      if (!byId('rret').hidden) throw new Error('a way out while the champions are placed');
      byId('rgo').click();
    } else startDungeon(1);
    for (const u of R.units) u.hp = u.max = 1e6;
    for (const g of R.gobs) g.hp = g.max = 1e6;
    raidHud();
  }, defense);
const noWayOut = async page => {
  await page.waitForFunction(() => byId('rtop').textContent);
  ok(!(await page.locator('#rret').isVisible()), 'no way out while the fight is on');
  ok(!/Retreat|Fall back/.test(await page.innerText('#raid')), 'nor a word of one');
};

module.exports = {
  'a dungeon has no Retreat button, and Leave comes with the win': () =>
    withPage(phone, async page => {
      await newGame(page, 3);
      await battle(page, false);
      await noWayOut(page);
      await page.evaluate(() => {
        // The warchief falls: the goblins still about keep nobody.
        const chief = R.gobs.find(g => g.boss && !g.mini);
        raidHurtGob(chief, 1e9, R.units[0], 'crit');
      });
      await page.waitForSelector('#rret:not([hidden])');
      ok(/Leave/.test(await page.textContent('#rret')), 'Leave');
      ok(await page.evaluate(() => !R.over && R.gobs.some(g => !g.dead)), 'with goblins left');
      await page.tap('#rret');
      await page.waitForFunction(() => !R || R.over);
      eq(await page.evaluate(() => S.last), 'win', 'left as the winner');
      await page.waitForSelector('#rdone');
      ok(!(await page.locator('#rret').isVisible()), 'Leave is gone once they have left');
    }),
  'a town’s defense has no Fall back button': () =>
    withPage(phone, async page => {
      await newGame(page, 9);
      await battle(page, true);
      await noWayOut(page);
      ok(await page.evaluate(() => !!R && !R.over), 'the defense goes on');
    }),
};
