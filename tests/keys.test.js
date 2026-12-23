// Keyboard play (js/keys.js): walking and talking in town, commanding in battle, and the spoken
// descriptions of the canvas views.
const { withPage, newGame, ok, eq } = require('./lib');

// Waits for Stonebridge, the town in 3D, to be built and drawn.
const town = page =>
  page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig, null, { timeout: 60000 });

module.exports = {
  'arrow keys walk in Stonebridge, Enter goes to the nearest place': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
        SET.town = 'walk';
        save();
        draw();
      });
      await town(page);
      // Open ground to the east and the north (js/stonebridge.js).
      await page.evaluate(() => {
        SQ.x = -8;
        SQ.z = 8;
        SQ.path = [];
      });
      const at = () => page.evaluate(() => [SQ.x, SQ.z]);
      // Holds a key until your champion has gone 1.5 that way (slow machines take longer).
      const hold = async (key, dx, dz, from) => {
        await page.evaluate(([x, z]) => {
          SQ.x = x;
          SQ.z = z;
          SQ.path = [];
        }, from);
        const a = await at();
        await page.keyboard.down(key);
        await page
          .waitForFunction(
            ([x, z, dx, dz]) => (SQ.x - x) * dx + (SQ.z - z) * dz > 1.5,
            [a[0], a[1], dx, dz],
            { timeout: 25000 },
          )
          .catch(() => {});
        await page.keyboard.up(key);
        const b = await at();
        ok(
          (b[0] - a[0]) * dx + (b[1] - a[1]) * dz > 1.5,
          `${key} walked: ${a.map(Math.round)} → ${b.map(Math.round)}`,
        );
        ok(
          Math.abs((b[0] - a[0]) * dz) + Math.abs((b[1] - a[1]) * dx) < 0.2,
          `${key} went straight`,
        );
      };
      await hold('ArrowRight', 1, 0, [-8, 8]);
      await hold('W', 0, -1, [-4, 8]);
      await page.waitForTimeout(300);
      const still = await at();
      await page.waitForTimeout(300);
      eq(await at(), still, 'stops when the key is let go');
      // In front of the Blacksmith (where the smithy now stands), Enter goes to it and opens its
      // panel.
      await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 0);
        SQ.x = p.door[0];
        SQ.z = p.door[1];
        SQ.path = [];
        document.activeElement.blur();
      });
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => TW.msg, null, { timeout: 10000 }).catch(() => {});
      eq(await page.evaluate(() => TW.sel && TW.sel.q && TW.sel.q.n), 'Smithy', 'Enter picked');
      ok(await page.evaluate(() => TW.msg.includes('Smithy')), 'its panel opened');
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => TW.sel), null, 'Escape closed it');
      // The town is described for screen readers.
      await page.waitForTimeout(1100);
      const say = await page.evaluate(() => [
        document.getElementById('t3c').getAttribute('aria-describedby'),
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
  'in town Enter goes to the nearest person or place, Escape closes the panel': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await page.waitForFunction(() => keyScene() === 'square' && SQ.fig, null, { timeout: 60000 });
      await page.evaluate(() => {
        const p = SBP.list.find(p => p.q && p.q.key === 'guard');
        sqStand(p.door[0], p.door[1]);
        TW.men = [TW.you];
        document.activeElement.blur();
      });
      await page.keyboard.press('Enter');
      eq(await page.evaluate(() => TW.sel?.q?.key), 'guard', 'Enter picked the Town Hall');
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => TW.sel), null, 'Escape closed it');
      // Someone nearer than the building comes first.
      const name = await page.evaluate(() => {
        const c = S.champs.find(c => c !== TW.you.c);
        sqStand(0, 11); // open square, with only the bench's side of the fountain near
        TW.men.push({ c, x: SQ.x + 0.3, z: SQ.z, r: 'post', path: [], wait: 0 });
        return c.name;
      });
      await page.keyboard.press('Enter');
      eq(await page.evaluate(() => TW.sel?.m?.c.name), name, 'Enter picked the person');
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
      // Its 3D view is loaded and drawing: a slow machine draws only a frame or two a second
      // while the art loads, and each frame is one short step.
      await page.waitForFunction(() => I3 && T3?.ready && I3.clock, null, { timeout: 60000 });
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
      await page.waitForFunction(x => IN.you.x > x + 30, a[0], { timeout: 30000 }).catch(() => {});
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
      await town(page);
      await page.evaluate(() => {
        SQ.x = -8;
        SQ.z = 8;
        SQ.path = [];
      });
      const cv = page.locator('#townwalk canvas#t3c'),
        box = await cv.boundingBox(),
        x = box.x + box.width / 4,
        y = box.y + box.height * 0.75,
        at = () => page.evaluate(() => [SQ.x, SQ.z]);
      // A tap on open ground: nobody walks.
      await page.evaluate(() => SBP.list.splice(0));
      await page.mouse.click(x, y);
      await page.waitForTimeout(300);
      eq(await page.evaluate(() => SQ.path.length), 0, 'a ground tap gives no path');
      // Put a thumb down on the left half and slide it: the stick shows and the champion walks.
      const a = await at();
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 5; i++) await page.mouse.move(x + i * 8, y);
      ok(await page.locator('.stick:not([hidden])').count(), 'the stick shows under the thumb');
      await page
        .waitForFunction(([x0, z0]) => Math.hypot(SQ.x - x0, SQ.z - z0) > 1.5, a, {
          timeout: 25000,
        })
        .catch(() => {});
      await page.mouse.up();
      const b = await at();
      ok(Math.hypot(b[0] - a[0], b[1] - a[1]) > 1.5, `the stick walked (${a} to ${b})`);
      eq(await page.locator('.stick:not([hidden])').count(), 0, 'the stick goes when let go');
      // In a battle the stick leads the party while exploring.
      // Level 1 can put goblins by the entrance, and monsters waking stop the march: keep them
      // from arriving, so only the stick decides.
      await page.evaluate(() => {
        startDungeon(1);
        R.gobs.forEach(g => (g.spawnAt = Infinity));
      });
      await page.waitForFunction(() => window.R && R.t > 0.5, null, { timeout: 60000 });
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
  'something near you lights up, and its button uses it (a fountain in town, a chest underground)':
    () =>
      withPage(async page => {
        await newGame(page);
        await page.evaluate(() => {
          SET.town = 'walk';
          save();
          draw();
        });
        await town(page);
        // You stand by the fountain, and its button shows.
        await page.evaluate(() => {
          const p = SBP.list.find(p => p.pr === TPROPS[0]);
          SQ.x = p.door[0];
          SQ.z = p.door[1];
          SQ.path = [];
        });
        await page.waitForFunction(
          () =>
            nearNow('square')?.key.pr === TPROPS[0] &&
            document.querySelector('#townwalk .nbub:not([hidden])'),
          null,
          { timeout: 15000 },
        );
        eq(await page.evaluate(() => nearNow('square').name), 'Fountain', 'name above the model');
        ok(
          (await page.locator('#townwalk .nbub').getAttribute('aria-label')).endsWith(': Fountain'),
          'the button names the fountain',
        );
        ok(
          await page.locator('#townwalk .nbub:not([hidden])').count(),
          'a button shows near the fountain',
        );
        eq(
          await page.evaluate(() => nearNow('square').key.pr === TPROPS[0]),
          true,
          'the fountain is lit',
        );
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
  'letting go of the stick or a key elsewhere leaves no one walking in town': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await town(page);
      await page.evaluate(() => {
        TW.men = [TW.you];
        sqStand(-8, 8);
        document.activeElement.blur();
      });
      // The stick held while the Units tab opens, and let go there.
      await page.evaluate(() => stickWalk([1, 0]));
      await page.waitForFunction(() => !!SQ.dir);
      await page.evaluate(() => document.getElementById('tu').click());
      await page.evaluate(() => stickWalk(null));
      await page.waitForFunction(() => !SQ.dir, null, { timeout: 5000 });
      // An arrow held while the Journal opens over the town, and let go there.
      await page.evaluate(() => document.getElementById('tt').click());
      await page.keyboard.down('ArrowRight');
      await page.waitForFunction(() => !!SQ.dir);
      await page.evaluate(() => document.getElementById('journal-open').onclick());
      await page.keyboard.up('ArrowRight');
      await page.waitForFunction(() => !SQ.dir, null, { timeout: 5000 });
    }),
};
