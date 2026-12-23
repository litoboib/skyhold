// The tax and the jail on the screen of a small sideways phone, with the largest text: the two
// questions that stop the world, and the jail's page at the Town Hall. (Their rules are in
// tests/rules/tax.test.js.)
/* global jailIt */
const { withPage, eq, ok, started } = require('./lib');

const phone = { seed: 'tax', viewport: { width: 640, height: 360 }, touch: true, clock: true };

// A town of three plus two; their purses, and the hours until everyone's bill. From here on the
// page's clock moves only when the test says so.
const setup = async (page, purses, hours) => {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  return page.evaluate(
    ([purses, hours]) => {
      S.heroAsked = true;
      SET.t3d = false;
      SET.town = 'map';
      SET.ts = 1.3;
      saveSet(); // (also for after a reload: drawing the 3D town here takes a minute)
      document.documentElement.style.setProperty('--ts', 1.3);
      summon();
      summonOne();
      summonOne();
      S.hapT = worldNow();
      S.manaCrystals = 1500;
      S.portal = { held: 0 };
      allC().forEach((c, i) => {
        resident(c).coin = purses[i];
        c.tax = { at: worldNow() + hours * 36e5 };
      });
      UI.view = 'game';
      UI.tab = 'units';
      save();
      draw();
      // Whoever is named here goes to jail for so many days, having saved this much.
      window.jailIt = (c, saved, left) => {
        c.tax = { at: worldNow(), told: worldNow() - 864e5, hours: 1 };
        resident(c).coin = saved;
        taxHour(worldNow());
        c.jail.at = worldNow() + left * 864e5;
        save();
        draw();
      };
      return allC().map(c => c.name);
    },
    [purses, hours],
  );
};
const open = page => page.waitForSelector('#taxdlg[open]', { timeout: 60000 });
const isOpen = page => page.evaluate(() => byId('taxdlg').open);
// Everything the player must read or tap is on the screen, or a scroll of its list away.
const fits = page =>
  page.evaluate(() => {
    const box = e => e.getBoundingClientRect(),
      d = box(byId('taxdlg')),
      on = b => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
    return (
      on(d) &&
      [...document.querySelectorAll('#taxdlg footer button, #taxdlg h2')].every(e => on(box(e))) &&
      [...document.querySelectorAll('#taxdlg button')].every(e => box(e).height >= 40) &&
      document.querySelector('#taxdlg main').clientHeight > 90 &&
      [...document.querySelectorAll('#taxdlg *')].every(
        // (The badge on a portrait's edge is meant to stick out.)
        e =>
          e.closest('.pwrap') ||
          e.scrollWidth <= e.clientWidth + 1 ||
          getComputedStyle(e).display === 'inline',
      )
    );
  });

module.exports = {
  'a day before the tax the world stops and asks; a double tap pays for one, and never for two':
    () =>
      withPage(phone, async page => {
        const [a, b, c] = await setup(page, [900, 950, 0, 1000, 1000], 20);
        await page.clock.runFor(1500);
        await open(page);
        ok(await fits(page), 'the question does not fit the screen');
        const at = await page.evaluate(() => worldNow());
        eq(await page.locator('#taxdlg li').count(), 3, 'who is asked about');
        const state = () =>
          page.evaluate(() => [
            townMoney(),
            allC().map(c => +(c.tax.at - worldNow() > 25 * 864e5)),
          ]);
        const pay = page.locator('#taxdlg [data-taxpay]').first();
        // Tapped as it appears: meant for what was there before.
        await pay.click();
        eq(await state(), [1500, [0, 0, 0, 0, 0]], 'a tap as it appears');
        await page.clock.runFor(800);
        await pay.click();
        await pay.click(); // (the next one's button is in the same place now)
        eq(await state(), [1850, [1, 0, 0, 0, 0]], 'one paid: 100 out, half of 900 in');
        // Escape is no answer, and all the while the world stands still.
        await page.keyboard.press('Escape');
        await page.clock.runFor(60000);
        ok(await isOpen(page), 'closed without an answer');
        eq(await page.evaluate(() => worldNow()), at, 'the time in the question');
        await page.evaluate(() => (window.hits = 0));
        await page.evaluate(() => addEventListener('click', () => window.hits++));
        const leave = page.locator('#taxdlg [data-tax=leave]'),
          box = await leave.boundingBox();
        await leave.click();
        ok(!(await isOpen(page)), 'still open');
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        eq(await page.evaluate(() => window.hits), 1, 'the second tap went through');
        const told = () =>
          page.evaluate(
            names => names.map(n => !!allC().find(c => c.name === n).tax.told),
            [a, b, c],
          );
        eq(await told(), [false, true, true], 'who is left to earn it');
        eq(await page.evaluate(() => UI.tab), 'def', 'a place with work');
        // It is kept: opened again, the game does not ask twice. The town can still pay later.
        await page.reload();
        await started(page);
        await page.clock.runFor(5000);
        eq([await isOpen(page), await told()], [false, [false, true, true]], 'after a reload');
        await page.evaluate(n => {
          UI.view = 'game';
          UI.tab = 'units';
          UI.ugrid = false;
          UI.usel = allC().findIndex(c => c.name === n);
          draw();
        }, b);
        await page.click(`.ctaxl [data-taxpay="${b}"]`);
        eq((await state())[1], [1, 1, 0, 0, 0], 'paid from their page');
      }),
  'the jail at the Town Hall: who is in, what is missing, how long, and the town pays': () =>
    withPage(phone, async page => {
      const names = await setup(page, [0, 0, 0, 0, 0], 700);
      await page.evaluate(() => {
        const [, a, , b] = allC();
        jailIt(a, 400, 20.1);
        jailIt(b, 0, 5.5);
        S.manaCrystals = 700;
        UI.tab = 'town';
        UI.msel = 'guard';
        draw();
      });
      await page.click('[data-act=openjail]');
      const rows = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.jail li')].map(e => [
            e.querySelector('b').textContent.trim(),
            e.querySelector('span:not([class])').textContent,
            e.querySelector('small').textContent,
            e.querySelector('button').textContent,
            e.querySelector('button').disabled,
          ]),
        );
      eq(
        await rows(),
        [
          [names[3], '◆ 1000 missing', '5 days left', 'Pay ◆ 1000', true],
          [names[1], '◆ 600 missing', '20 days left', 'Pay ◆ 600', false],
        ],
        'who is in',
      );
      ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('.jail li, .jail button')].every(
              e => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().height >= 40,
            ),
        ),
        'the page does not fit',
      );
      await page.click(`.jail [data-taxpay="${names[1]}"]`);
      eq((await rows()).length, 1, 'one is free');
      eq(
        await page.evaluate(n => [townMoney(), isOut(n)], names[1]),
        [100, false],
        'paid for, and free',
      );
    }),
  'a day before the end the world stops a last time, and whoever is gone is told of once': () =>
    withPage(phone, async page => {
      const names = await setup(page, [0, 0, 0, 0, 0], 700);
      await page.evaluate(() => {
        const [a, b] = allC();
        jailIt(a, 400, 0.8);
        jailIt(b, 0, 0.8);
        S.manaCrystals = 700;
      });
      await page.clock.runFor(1500);
      await open(page);
      ok(await fits(page), 'the question does not fit the screen');
      const say = () => page.evaluate(() => byId('taxdlg').innerText);
      ok(/gone for good/.test(await say()), 'what will happen: ' + (await say()));
      await page.clock.runFor(800);
      await page.click(`#taxdlg [data-taxpay="${names[0]}"]`);
      eq(await page.locator('#taxdlg li').count(), 1, 'one is paid for');
      await page.clock.runFor(800);
      await page.click('#taxdlg [data-tax=leave]');
      // The last day goes by.
      const left = await page.evaluate(() => {
        for (let h = 0; h < 25; h++) {
          setWorld(worldNow() + 36e5);
          hapTick();
        }
        draw();
        return allC().map(c => c.name);
      });
      ok(left.includes(names[0]) && !left.includes(names[1]), 'who is left: ' + left);
      // The game stops there and then. They are gone all the same, and it is told once.
      await page.reload();
      await started(page);
      await page.evaluate(() => {
        UI.view = 'game';
        UI.tab = 'units';
        draw();
      });
      await page.clock.runFor(1500);
      await open(page);
      ok((await say()).includes(names[1]), 'who is gone: ' + (await say()));
      await page.clock.runFor(800);
      await page.click('#taxdlg [data-tax=read]');
      await page.clock.runFor(5000);
      ok(!(await isOpen(page)), 'told twice');
      eq(
        await page.evaluate(n => [allC().some(c => c.name === n), S.jailGone], names[1]),
        [false, null],
        'after reading it',
      );
    }),
};
