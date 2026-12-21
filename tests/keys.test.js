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
      await page.evaluate(() => startDungeon(1));
      await page.waitForSelector('#rcv');
      await page.keyboard.press('2');
      eq(await page.evaluate(() => R.sel === R.units[1]), true, '2 picks the second');
      // Exploring, the champion you steer leads and the party follows: no order of their own.
      await page.keyboard.press('ArrowRight');
      const o = await page.evaluate(() => [R.lead === R.sel, !!R.sel.order]);
      eq(o, [true, false], 'the arrow made them the leader, with no order of their own');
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
  'the on-screen stick walks in town and leads a battle; a tap on open ground goes nowhere': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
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
      const cv = page.locator('#townwalk canvas').first(),
        box = await cv.boundingBox(),
        x = box.x + box.width / 4,
        y = box.y + box.height * 0.75,
        at = () => page.evaluate(() => [TW.you.x, TW.you.y]);
      // A tap on open ground: nobody walks.
      await page.mouse.click(x, y);
      eq(await page.evaluate(() => TW.you.path.length), 0, 'a ground tap gives no path');
      // Put a thumb down on the left half and slide it: the stick shows and the champion walks.
      const a = await at();
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 5; i++) await page.mouse.move(x + i * 8, y);
      ok(await page.locator('.stick:not([hidden])').count(), 'the stick shows under the thumb');
      await page
        .waitForFunction(([x0, y0]) => Math.hypot(TW.you.x - x0, TW.you.y - y0) > 30, a, {
          timeout: 25000,
        })
        .catch(() => {});
      await page.mouse.up();
      const b = await at();
      ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 30, `the stick walked (${a} to ${b})`);
      eq(await page.locator('.stick:not([hidden])').count(), 0, 'the stick goes when let go');
      // In a battle the stick leads the party while exploring.
      // Level 1 can put goblins by the entrance, and monsters waking stop the march: keep them
      // from arriving, so only the stick decides.
      await page.evaluate(() => {
        startDungeon(1);
        R.gobs.forEach(g => (g.spawnAt = Infinity));
      });
      await page.waitForFunction(() => window.R && R.t > 0.5);
      const r = await page.locator('#rcv').boundingBox(),
        rx = r.x + r.width / 4,
        ry = r.y + r.height / 2;
      await page.mouse.move(rx, ry);
      await page.mouse.down();
      for (let i = 1; i <= 5; i++) await page.mouse.move(rx, ry - i * 8);
      await page.waitForFunction(() => !!R.dest, null, { timeout: 5000 }).catch(() => {});
      ok(await page.evaluate(() => !!R.dest), 'the stick leads the party');
      await page.mouse.up();
    }),
  'something near you lights up, and its button uses it (a well in town, a chest underground)':
    () =>
      withPage(async page => {
        await newGame(page);
        await page.evaluate(() => {
          SET.town = 'walk';
          save();
          draw();
        });
        await wait3d(page);
        // You stand by the well, and townsfolk wait far off so none strolls between. This is done
        // again until the button shows: on a slow machine the town may still be settling (and
        // placing people) when the test first moves you.
        const lit = await page
          .waitForFunction(
            () => {
              const w = TPROPS[0];
              TW.you.x = w.x + w.w / 2;
              TW.you.y = w.y + w.h + 30;
              TW.you.path = [];
              TW.men.forEach(m => {
                if (m === TW.you) return;
                m.x = TW.you.x + 2000;
                m.path = [];
                m.wait = 1e9;
              });
              const b = document.querySelector('#townwalk .nbub');
              return !!b && !(/** @type {HTMLElement} */ (b).hidden);
            },
            null,
            { timeout: 15000, polling: 250 },
          )
          .then(
            () => true,
            () => false,
          );
        ok(lit, 'a button shows near the well');
        eq(await page.evaluate(() => nearNow('town').key === TPROPS[0]), true, 'the well is lit');
        await page.click('#townwalk .nbub');
        eq(await page.evaluate(() => TW.sel && TW.sel.pr === TPROPS[0]), true, 'its button looks');
        // Underground: a chest near the party's leader.
        await page.evaluate(() => {
          startDungeon(1);
          R.speed = 0;
          const c = R.map.chests[0];
          R.lead = R.units[0];
          // Stand on open floor a little way off (on it, the party opens it at once; a level is laid
          // out afresh each time, so look for floor round it).
          let at = null;
          for (let a = 0; a < 6.3 && !at; a += 0.3) {
            const p = dSnap(c.x + Math.cos(a) * 55, c.y + Math.sin(a) * 55, true),
              d = p && Math.hypot(p.x - c.x, p.y - c.y);
            if (p && d > DELVE.reach + 4 && d < NEAR.delve - 4 && dClear(p, c)) at = p;
          }
          R.units.forEach(u => {
            u.x = at.x;
            u.y = at.y;
          });
          // A monster right by the chest: the button still opens the chest, not attacks it.
          const g = R.gobs.find(o => !o.dead && !o.boss);
          g.x = c.x + 8;
          g.y = c.y;
          g.spawnAt = 0;
          raidStep(0.02);
        });
        // The first battle frame can stall on software 3D. Use Playwright's normal
        // visibility wait and verify the button actually points at this chest.
        const openChest = page.locator('#raid .nbub:not([hidden])');
        await openChest.waitFor({ state: 'visible' });
        ok(
          await page.evaluate(() => nearNow('raid')?.key === R.map.chests[0]),
          'the chest, not the nearby goblin, is lit',
        );
        await openChest.click();
        ok(
          await page.evaluate(() => !!R.dest || R.map.chests[0].open),
          'its button opens the chest',
        );
      }),
};
