// Keyboard play (js/keys.js): walking and talking in town, commanding in battle, and the spoken
// descriptions of the canvas views.
const { withPage, newGame, wait3d, ok, eq } = require('./lib');

module.exports = {
  'arrow keys walk in town, Enter goes to the nearest place': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
        SET.town = 'walk';
        save();
        draw();
      });
      await wait3d(page);
      await page.evaluate(() => {
        TW.you.x = 600;
        TW.you.y = 700;
        TW.you.path = [];
      });
      const at = () => page.evaluate(() => [TW.you.x, TW.you.y]);
      // Holds a key until your champion has gone 30 steps that way (slow machines take longer).
      const hold = async (key, dx, dy) => {
        const a = await at();
        await page.keyboard.down(key);
        await page
          .waitForFunction(
            ([x, y, dx, dy]) => (TW.you.x - x) * dx + (TW.you.y - y) * dy > 30,
            [a[0], a[1], dx, dy],
            { timeout: 25000 },
          )
          .catch(() => {});
        await page.keyboard.up(key);
        const b = await at();
        ok(
          (b[0] - a[0]) * dx + (b[1] - a[1]) * dy > 30,
          `${key} walked: ${a.map(Math.round)} → ${b.map(Math.round)}`,
        );
        ok(Math.abs((b[0] - a[0]) * dy) + Math.abs((b[1] - a[1]) * dx) < 6, `${key} went straight`);
      };
      await hold('ArrowRight', 1, 0);
      await hold('W', 0, -1);
      await page.waitForTimeout(300);
      const still = await at();
      await page.waitForTimeout(300);
      eq(await at(), still, 'stops when the key is let go');
      // Next to the smithy, Enter goes to it and opens its panel.
      await page.evaluate(() => {
        const q = TW.places.find(q => q.key === 0);
        TW.you.x = q.x + q.w / 2;
        TW.you.y = q.y + q.h + 30;
        TW.you.path = [];
        TW.men = [TW.you];
        document.activeElement.blur();
      });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(100);
      eq(await page.evaluate(() => TW.sel && TW.sel.q && TW.sel.q.n), 'Smithy', 'Enter picked');
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => TW.sel), null, 'Escape closed it');
      // The streets are described for screen readers.
      await page.waitForTimeout(1100);
      const say = await page.evaluate(() => [
        document.getElementById('tcv').getAttribute('aria-describedby'),
        document.getElementById('cvsay').textContent,
      ]);
      eq(say[0], 'cvsay', 'canvas described');
      ok(say[1].startsWith('Town streets. You are walking as Aria.'), say[1]);
      // With Settings open the keys are left alone.
      await page.evaluate(() => openSet(true));
      const d = await at();
      await page.keyboard.down('ArrowLeft');
      await page.waitForTimeout(300);
      await page.keyboard.up('ArrowLeft');
      eq(await at(), d, 'no walking behind the Settings dialog');
    }),
  'number keys pick a champion in battle, arrows move them': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => startDungeon(2));
      await page.waitForSelector('#rcv');
      await page.keyboard.press('1');
      eq(await page.evaluate(() => R.sel === R.units[0]), true, '1 picks the first');
      await page.keyboard.press('ArrowRight');
      const o = await page.evaluate(() => R.sel.order && R.sel.order.k);
      eq(o, 'move', 'arrow gave a move order');
      // The line for screen readers updates once a second: wait for the battle's.
      await page
        .waitForFunction(
          () => /^Battle\./.test(document.getElementById('cvsay').textContent),
          null,
          {
            timeout: 10000,
          },
        )
        .catch(() => {});
      const say = await page.evaluate(() => document.getElementById('cvsay').textContent);
      ok(/^Battle\. \d of \d champions standing/.test(say) && say.includes('is selected'), say);
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => R.sel), null, 'Escape lets go');
    }),
  'arrow keys walk inside a building too': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.msel = 'lodge';
        draw();
        act('inside');
      });
      await page.waitForSelector('#icv');
      await page.waitForTimeout(300);
      // Stand somewhere with open floor to the right (where you start inside is random).
      await page.evaluate(() => {
        for (let y = IWALL + 20; y < IH - 20; y += 10)
          for (let x = 20; x < IW - 100; x += 10)
            if ([0, 20, 40, 60, 80].every(d => !iBlocked(x + d, y))) {
              Object.assign(IN.you, { x, y, path: [] });
              return;
            }
      });
      const at = () => page.evaluate(() => [IN.you.x, IN.you.y]);
      const a = await at();
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(x => IN.you.x > x + 30, a[0], { timeout: 8000 }).catch(() => {});
      await page.keyboard.up('ArrowRight');
      const b = await at();
      ok(b[0] > a[0] + 30, `walked right: ${a.map(Math.round)} → ${b.map(Math.round)}`);
      await page.waitForTimeout(1100);
      const say = await page.evaluate(() => document.getElementById('cvsay').textContent);
      ok(say.startsWith('Inside the '), say);
    }),
};
