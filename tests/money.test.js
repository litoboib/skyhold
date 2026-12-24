// What a tap pays for, on the screen (the rules of money: tests/rules/money.test.js): nothing is
// had that the town cannot pay for, and the second of a double tap buys nothing more.
const { withPage, tapsAt, eq } = require('./lib');

const phone = { seed: 'money', viewport: { width: 640, height: 360 }, touch: true };

// A town on its map with a forge of level 1, and enough to pay for anything.
const town = page =>
  page.evaluate(() => {
    S.heroAsked = true;
    SET.t3d = false;
    SET.town = 'map';
    saveSet();
    summon();
    S.res.wood = S.res.stone = 9000;
    S.manaCrystals = 9000;
    S.plots[0] = { k: 'forge', l: 1, hp: 100, w: [] };
    UI.view = 'game';
    UI.tab = 'town';
    UI.msel = 0;
    draw();
  });
// Two quick taps on the same spot.
async function twice(page, sel) {
  const b = page.locator(sel);
  await b.scrollIntoViewIfNeeded();
  const r = await b.boundingBox();
  await tapsAt(page, r.x + r.width / 2, r.y + r.height / 2, 2, 100);
}
const forge = page =>
  page.evaluate(() => [S.plots[0].l, S.plots[0].hp, 9000 - S.res.wood, 9000 - S.res.stone]);

module.exports = {
  'a double tap on a building buys one level, and a repair is not followed by an upgrade': () =>
    withPage(phone, async page => {
      await town(page);
      // A slow phone: each tap keeps it busy for longer than the gap between two taps.
      await page.evaluate(() =>
        document.addEventListener('click', () => {
          const end = performance.now() + 600;
          while (performance.now() < end);
        }),
      );
      const [up, fix] = await page.evaluate(() => [
        bcost('forge', 1),
        repCost(bcost('forge', 1), 70, 140),
      ]);
      await twice(page, '[data-act="up"]');
      eq(await forge(page), [2, 140, up.wood || 0, up.stone || 0], 'one level, paid once');
      // A little later the next level is there to buy again.
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        S.plots[0].hp = 70;
        S.res.wood = S.res.stone = 9000;
        draw();
      });
      await twice(page, '[data-act="repair"]');
      eq(await forge(page), [2, 140, fix.wood || 0, fix.stone || 0], 'mended, and no more');
      await page.waitForTimeout(600);
      await page.locator('[data-act="up"]').tap();
      eq((await forge(page))[0], 3, 'the level a new tap buys');
    }),

  'furniture picked while there was enough is not had for nothing once the crystals are gone': () =>
    withPage(phone, async page => {
      await town(page);
      await page.evaluate(() => {
        S.manaCrystals = 40;
        enterRoom(0);
      });
      await page.tap('#ibuild');
      await page.tap('.ifur[data-if="lamp"]');
      // Taps the floor until something stands on it.
      const place = () =>
        page.evaluate(() => {
          const n = () => (S.decor?.[0] || []).length;
          for (let y = 140; y < 400 && !n(); y += 30)
            for (let x = 40; x < 330 && !n(); x += 30) inTap(x, y);
          return [n(), S.manaCrystals, 9000 - S.res.wood];
        });
      // (The town has just paid someone's tax.)
      await page.evaluate(() => void (S.manaCrystals = 10));
      eq(await place(), [0, 10, 0], 'nothing placed, nothing paid');
      await page.evaluate(() => void (S.manaCrystals = 40));
      await page.tap('#ibuild');
      await page.tap('#ibuild');
      await page.tap('.ifur[data-if="lamp"]');
      eq(await place(), [1, 10, 4], 'a lantern, paid for');
    }),
};
