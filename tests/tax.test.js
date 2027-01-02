// The tax and the jail on the screen of a small sideways phone, with the largest text: the
// question that stops the world, the page of the jail and the debts at the Town Hall, and a debt on a
// champion's own page. (Their rules are in
// tests/rules/tax.test.js.)
/* global jailIt */
const { withPage, eq, ok, started, reloadWith, stopClock } = require('./lib');

const phone = { seed: 'tax', viewport: { width: 640, height: 360 }, touch: true, clock: true };

// The same on a small phone and on a longer one.
const phones = async run => {
  for (const [width, height] of [
    [640, 360],
    [844, 390],
  ])
    await withPage({ ...phone, viewport: { width, height } }, run);
};

// A town of three plus two; their purses, and the hours until everyone's bill. From here on the
// page's clock moves only when the test says so.
const setup = async (page, purses, hours) => {
  await stopClock(page);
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
  'upright, only the page asking to turn shows: the tax and its question wait': () =>
    withPage(phone, async page => {
      await setup(page, [0, 0, 1000, 1000, 1000], 25);
      const turn = upright =>
          page.setViewportSize(upright ? { width: 360, height: 640 } : phone.viewport),
        now = () => page.evaluate(() => worldNow()),
        shown = () =>
          page.evaluate(() => [
            ...[byId('turn'), byId('taxdlg')].map(e =>
              e.checkVisibility({ visibilityProperty: true }),
            ),
            getComputedStyle(byId('taxdlg'), '::backdrop').visibility,
          ]);
      // Upright before the question is due: no time goes by, however long it takes.
      await turn(true);
      const at = await now();
      // (Half a minute at a time, as often as the game counts the town's hours: js/main.js. Every
      // timer goes off each time, without the thousands of pictures in between.)
      for (let i = 0; i < 40; i++) await page.clock.fastForward(30000);
      eq([await now(), await isOpen(page)], [at, false], 'the time, and no question');
      // Due, but nothing is asked behind that page.
      await page.evaluate(() => {
        for (const c of allC()) c.tax.at -= 5 * 36e5;
      });
      await page.clock.runFor(3000);
      eq(await isOpen(page), false, 'asked while upright');
      await turn(false);
      await page.clock.runFor(1500);
      await open(page);
      eq((await shown()).slice(0, 2), [false, true], 'sideways: the question');
      // Turned with the question open: it waits behind the page, as it was.
      const then = await now();
      await turn(true);
      for (let i = 0; i < 2; i++) await page.clock.fastForward(30000);
      eq(await shown(), [true, false, 'hidden'], 'upright: only the page asking to turn');
      await turn(false);
      eq((await shown()).slice(0, 2), [false, true], 'the question again');
      // (Sideways again, only the open question holds the time.)
      await page.clock.runFor(1500);
      eq(await now(), then, 'the time in the question');
      await page.locator('#taxdlg [data-tax=leave]').click();
      ok(!(await isOpen(page)), 'it can be answered');
    }),
  'no question over a town from a newer version, or one open in another window': () =>
    withPage({ ...phone, allowErrors: true }, async page => {
      await setup(page, [0, 0, 1000, 1000, 1000], 20);
      const raw = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      await page.clock.runFor(1500);
      await open(page);
      // (The other window has saved: this one no longer owns the town.)
      await page.evaluate(() => localStorage.setItem('skyhold', localStorage.skyhold + ' '));
      await page.evaluate(() =>
        window.dispatchEvent(new StorageEvent('storage', { key: 'skyhold', newValue: '{}' })),
      );
      await page.clock.runFor(5000);
      eq(
        await page.evaluate(() => [byId('stopped').hidden, byId('taxdlg').open]),
        [false, false],
        'stopped by another window',
      );
      const newer = JSON.stringify({
        ...JSON.parse(raw),
        v: (await page.evaluate(() => SAVE_V)) + 1,
      });
      await reloadWith(page, newer);
      await page.clock.runFor(5000);
      eq(
        await page.evaluate(() => [
          saveProblem,
          byId('taxdlg').open,
          byId('newest').checkVisibility(),
          localStorage.getItem('skyhold'),
        ]),
        ['newer', false, true, newer],
        'a newer version',
      );
    }),
  'the question waits on the start screen, and is asked once the player is in the game': () =>
    withPage(phone, async page => {
      await setup(page, [0, 0, 1000, 1000, 1000], 20);
      const raw = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      // The game opened anew: the start screen, with the bill a day off.
      await reloadWith(page, raw);
      await page.clock.runFor(5000);
      eq(
        await page.evaluate(() => [UI.view, taxAsk().length, byId('taxdlg').open]),
        ['lobby', 2, false],
        'nothing asked over the start screen',
      );
      await page.tap('#town');
      await page.clock.runFor(1500);
      await open(page);
      eq(await page.locator('#taxdlg li').count(), 2, 'asked in the game, about both');
      // Left to them, and back on the start screen with someone new to ask about: it waits again.
      await page.clock.runFor(1000);
      await page.locator('#taxdlg [data-tax=leave]').click();
      await page.evaluate(() => {
        allC()[2].tax = { at: worldNow() + 20 * 36e5 };
        resident(allC()[2]).coin = 0;
        UI.view = 'lobby';
        draw();
      });
      await page.clock.runFor(5000);
      eq(
        await page.evaluate(() => [UI.view, taxAsk().length, byId('taxdlg').open]),
        ['lobby', 1, false],
        'nor when the player goes back to it',
      );
    }),
  'a day before the tax the world stops and asks; a double tap pays for one, and never for two':
    () =>
      withPage(phone, async page => {
        const [a, b, c] = await setup(page, [900, 950, 0, 1000, 1000], 20);
        // (The question is looked for once a second, from when the page began: moved on in one go, the
        // clock could stand most of a second past its showing, and the tap below was then no early one.
        // So the clock goes on in small steps, and stops at the showing.)
        for (let i = 0; i < 30 && !(await isOpen(page)); i++) await page.clock.runFor(100);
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
        for (let i = 0; i < 2; i++) await page.clock.fastForward(30000);
        ok(await isOpen(page), 'closed without an answer');
        eq(await page.evaluate(() => worldNow()), at, 'the time in the question');
        await page.evaluate(() => (window.hits = 0));
        await page.evaluate(() => addEventListener('click', () => window.hits++));
        const leave = page.locator('#taxdlg [data-tax=leave]'),
          box = await leave.boundingBox();
        // (at once, before the browser tells that the question has closed)
        await leave.evaluate(
          (b, at) => {
            b.click();
            document.elementFromPoint(at.x, at.y).click();
          },
          { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        );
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
  'the jail at the Town Hall: who is in, who has a debt, what is missing, and the town pays': () =>
    phones(async page => {
      const names = await setup(page, [0, 0, 0, 0, 0], 700);
      await page.evaluate(() => {
        const [, a, c, b, d] = allC();
        jailIt(a, 400, 20.1);
        jailIt(b, 0, 5.5);
        // One is out and at work, one out without any.
        for (const [x, owes] of [
          [c, 640],
          [d, 90],
        ]) {
          delete x.tax;
          x.owes = owes;
        }
        S.def.guards = [{ n: d.name, pat: false }];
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
          [names[3], '◆ 1000 missing', 'Free in 5 days', 'Pay ◆ 1000', true],
          [names[1], '◆ 600 missing', 'Free in 20 days', 'Pay ◆ 600', false],
          [
            names[4],
            'Owes ◆ 90',
            await page.evaluate(n => jobTxt(allC().find(c => c.name === n)), names[4]),
            'Pay ◆ 90',
            false,
          ],
          [names[2], 'Owes ◆ 640', 'No work: the debt waits', 'Pay ◆ 640', false],
        ],
        'who is in, and who has a debt',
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
      eq((await rows()).length, 3, 'one is free');
      eq(
        await page.evaluate(n => [townMoney(), isOut(n)], names[1]),
        [100, false],
        'paid for, and free',
      );
    }),
  'one tap pays for everyone, for the sum it names, and a town one crystal short cannot': () =>
    withPage(phone, async page => {
      await setup(page, [100, 0, 1000, 400, 1000], 20);
      const saved = () =>
        page.evaluate(() => {
          const s = JSON.parse(localStorage.getItem('skyhold'));
          return s.manaCrystals;
        });
      // (900, 1000 and 600 are missing.)
      await page.evaluate(() => {
        S.manaCrystals = 2499;
        save();
      });
      await page.clock.runFor(1500);
      await open(page);
      ok(await page.isDisabled('#taxdlg [data-tax=all]'), 'a crystal short');
      await page.evaluate(() => {
        S.manaCrystals = 2600;
        byId('taxdlg').close();
      });
      await page.clock.runFor(1500);
      await open(page);
      eq(
        await page.textContent('#taxdlg [data-tax=all]'),
        await page.evaluate(() => t('tax.helpAll', { n: 2500 })),
        'the sum on the button',
      );
      await page.clock.runFor(1500); // (a tap as the question appears is not an answer)
      await page.tap('#taxdlg [data-tax=all]');
      // (Their own 500 come to the town as at any payday: half of it is the portal's.)
      eq([await isOpen(page), await saved()], [false, 350], 'paid once, and saved');
      // A day later the bill has come: nobody is in jail, and nothing more is asked of the town.
      await page.evaluate(() => {
        for (const c of allC()) c.tax.at -= 21 * 36e5;
        taxHour(worldNow());
      });
      await page.clock.runFor(1500);
      eq(
        await page.evaluate(() => [
          prisoners().length,
          allC().filter(c => debt(c)).length,
          townMoney(),
        ]),
        [0, 0, 1350], // (the other two have paid their own: half of 2000)
        'jail, debts and the town’s money',
      );
    }),
  'told to earn it, the player is taken to a place with work: a farm, else the walls, else the kitchen':
    () =>
      withPage(phone, async page => {
        await setup(page, [950, 1000, 1000, 1000, 1000], 20);
        const where = async place => {
          await page.evaluate(place => {
            const c = S.champs[0],
              others = S.bench.concat(S.champs.slice(1)).map(c => c.name);
            delete c.tax.told;
            S.plots = S.plots.map(() => null);
            if (place === 'work') S.plots[2] = { k: 'farm', l: 1, hp: 100, w: [] };
            S.def.guards =
              place === 'work' || place === 'def'
                ? []
                : Array.from({ length: gSlots() }, (_, i) => ({ n: others[i], pat: false }));
            S.lodge.chefs = S.lodge.chefs.map((_, i) =>
              place === 'town' ? others[gSlots() + i] : null,
            );
            UI.tab = 'units';
            draw();
          }, place);
          await page.clock.runFor(1500);
          await open(page);
          await page.clock.runFor(1500); // (a tap as the question appears is not an answer)
          await page.tap('#taxdlg [data-tax=leave]');
          return page.evaluate(() => [UI.tab, UI.tab === 'work' ? UI.wk : null]);
        };
        eq(await where('work'), ['work', 2], 'a farm with a place free');
        eq(await where('def'), ['def', null], 'no farm: the guards');
        eq(await where('lodge'), ['lodge', null], 'enough guards: the kitchen');
        eq(await where('town'), ['town', null], 'no work anywhere: the town');
      }),
  'the month in jail ends without a question, and their page and the journal tell of the debt':
    () =>
      phones(async page => {
        const names = await setup(page, [0, 0, 0, 0, 0], 700);
        const name = names[0]; // (the main character)
        await page.evaluate(() => jailIt(allC()[0], 360, 0.8));
        await page.clock.runFor(3000);
        ok(!(await isOpen(page)), 'nothing is asked');
        await page.evaluate(() => {
          for (let h = 0; h < 21; h++) {
            setWorld(worldNow() + 36e5);
            hapTick();
          }
        });
        await page.reload();
        await started(page);
        const line = () =>
          page.evaluate(n => {
            UI.view = 'game';
            UI.tab = 'units';
            UI.ugrid = false;
            UI.usel = allC().findIndex(c => c.name === n);
            draw();
            return document.querySelector('.ctaxl')?.textContent ?? '';
          }, name);
        ok(
          (await line()).startsWith('Owes ◆ 640. Half of each day’s wages goes to it.'),
          'on their page: ' + (await line()),
        );
        const seen = await page.evaluate(n => {
          const at = document.querySelector('.ctaxl').getBoundingClientRect(),
            out = [at.left >= 0 && at.right <= innerWidth];
          UI.ugrid = true;
          draw();
          const tags = [...document.querySelectorAll('.ctax')];
          out.push(tags.map(e => e.textContent).join() === 'Owes 640');
          out.push(tags.every(e => e.scrollWidth <= e.clientWidth + 1));
          out.push(S.journal.news.some(x => x.line.startsWith(n + ' is out of jail')));
          document.getElementById('journal-open').onclick();
          out.push(document.getElementById('journal').innerText.includes('still owes 640'));
          document.getElementById('journal').close();
          S.manaCrystals = 700;
          return out;
        }, name);
        eq(seen, [true, true, true, true, true], 'the page, the card, the journal');
        await line();
        await page.click(`.ctaxl [data-taxpay="${name}"]`);
        eq(
          await page.evaluate(() => [townMoney(), debt(allC()[0]), !!allC()[0].tax]),
          [60, 0, true],
          'the town pays it early',
        );
      }),
};
