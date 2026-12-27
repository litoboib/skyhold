// Touches on a slow phone. A busy phone hears of a touch late, sometimes after the screen has
// changed under the finger. The game goes by when the finger moved (the touch's own time), never by
// when the page got to hear of it: a tap made before a question was on the screen does not answer it.
const { withPage, newGame, tapMadeAt, eq, ok } = require('./lib');

const phone = { seed: 'slow', viewport: { width: 640, height: 360 }, touch: true };
// The middle of what sel finds, brought into sight. (Found, scrolled and measured in one go: the game may
// draw its page anew between two steps, and the button found first is then no longer on it.)
const mid = async (page, sel) => {
  await page.waitForSelector(sel);
  const at = await page.evaluate(sel => {
    const b = document.querySelector(sel);
    b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = b.getBoundingClientRect(),
      at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    return { ...at, on: b.contains(document.elementFromPoint(at.x, at.y)) };
  }, sel);
  ok(at.on, 'a finger can reach ' + sel);
  return { x: at.x, y: at.y };
};
// A town that can pay, on its map without 3D.
const town = page =>
  page.evaluate(() => {
    SET.t3d = false;
    SET.town = 'map';
    saveSet();
    for (const k of ['wood', 'stone', 'food', 'herbs', 'ore', 'essence']) S.res[k] = 9000;
    S.manaCrystals = 90000;
    UI.view = 'game';
    draw();
  });

module.exports = {
  'a tap made before a question was on the screen never answers it, however late it is heard': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      await town(page);
      const before = Date.now();
      await page.evaluate(() =>
        ask({ q: '?', d: '', yes: 'yes', no: 'no' }, () => (window.said = true)),
      );
      const yes = await mid(page, '[data-ask=yes]');
      // (Longer than the question's own wait: the page hears of it only now.)
      await page.waitForTimeout(800);
      await tapMadeAt(page, yes, before - 100);
      eq(
        await page.evaluate(() => [byId('ask').open, !!window.said]),
        [true, false],
        'the question waits',
      );
      // One made just after it came is still too soon, heard late or not.
      await tapMadeAt(page, yes, before + 200);
      eq(await page.evaluate(() => !!window.said), false, 'a tap at once');
      await page.locator('[data-ask=yes]').tap();
      ok(await page.evaluate(() => window.said && !byId('ask').open), 'a tap of its own answers');
    }),

  'the second tap of two after mending the Inn does not walk in, however late it is heard': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      await town(page);
      await page.evaluate(() => {
        S.lodge.hp = 10;
        Object.assign(UI, { tab: 'town', msel: 'lodge' });
        draw();
      });
      const first = Date.now();
      await tapMadeAt(page, await mid(page, '[data-act="repair"]'), first);
      eq(await page.evaluate(() => S.lodge.hp === lodgeMax(S.lodge)), true, 'mended');
      const door = await mid(page, '[data-act="inside"]');
      // (The finger came down a fifth of a second after the first; the page hears of it much later.)
      await page.waitForTimeout(800);
      await tapMadeAt(page, door, first + 200);
      eq(await page.evaluate(() => !!IN), false, 'nobody walked in');
      await page.waitForTimeout(600);
      await page.locator('[data-act="inside"]').tap();
      await page.waitForFunction(() => !!IN);
    }),

  'a tap made before the tax question came pays for nobody, however late it is heard': () =>
    withPage(phone, async page => {
      await newGame(page, 0);
      await town(page);
      const before = Date.now();
      // Everyone's bill is due within the day, and nobody has saved for it: the game asks.
      await page.evaluate(() => {
        S.manaCrystals = 9000;
        for (const c of allC()) {
          resident(c).coin = 0;
          c.tax = { at: worldNow() + 20 * 36e5 };
        }
        Object.assign(UI, { view: 'game', tab: 'units' });
        save();
        draw();
      });
      await page.waitForSelector('#taxdlg[open] [data-tax=all]:not(:disabled)');
      const all = await mid(page, '#taxdlg [data-tax=all]'),
        was = await page.evaluate(() => S.manaCrystals);
      // (Longer than the question's own wait: the page hears of the finger only now.)
      await page.waitForTimeout(900);
      await tapMadeAt(page, all, before - 100);
      eq(
        await page.evaluate(() => [byId('taxdlg').open, S.manaCrystals]),
        [true, was],
        'the question waits, and nothing is paid',
      );
      await page.tap('#taxdlg [data-tax=all]');
      await page.waitForFunction(() => !byId('taxdlg').open);
      ok((await page.evaluate(() => S.manaCrystals)) < was, 'a tap of its own pays');
    }),

  'a tap made before the trip’s page opened does not look in on the party': () =>
    withPage(phone, async page => {
      await newGame(page, 3);
      await town(page);
      await page.evaluate(() => {
        S.res.food = 60;
        S.res.wood = 60;
        fight(1, {});
        tripLeave();
      });
      const before = Date.now();
      await page.evaluate(() => openTrip());
      const look = await mid(page, '#tripdlg [data-trip=look]');
      await page.waitForTimeout(300);
      await tapMadeAt(page, look, before - 100);
      eq(
        await page.evaluate(() => [byId('tripdlg').open, watching()]),
        [true, false],
        'the page waits',
      );
      await page.locator('#tripdlg [data-trip=look]').tap();
      await page.waitForFunction(() => watching());
    }),
};
