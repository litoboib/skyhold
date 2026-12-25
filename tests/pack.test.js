const { withPage, newGame, eq, frames } = require('./lib');
const options = { seed: 'pack', viewport: { width: 640, height: 360 }, touch: true };
module.exports = {
  'Pack crafting survives recovery and repairs never heal': () =>
    withPage(options, async page => {
      await newGame(page, 0);
      eq(
        await page.evaluate(() => {
          S.res.wood = 10;
          S.res.food = 50;
          S.champs[0].eq.main.durability = 10;
          fight(1, { region: 'woods', frame: true });
          R.speed = 1;
          const m = R.mist,
            u = R.units[0];
          Object.assign(m, { wood: 6, stone: 6, crystals: 25 });
          const hp = (u.hp -= 10);
          raidHud(true);
          document.querySelector('#rpack').click();
          document.querySelector('[data-ptab=made]').click();
          for (const id of ['kits', 'torch', 'mend'])
            document.querySelector('[data-craft="' + id + '"]').click();
          R.speed = 0;
          save();
          return [
            m.wood,
            m.stone,
            m.crystals,
            m.kits,
            m.lantern,
            u.hp === hp,
            u.c.eq.main.durability,
          ];
        }),
        [0, 0, 0, 1, true, true, 100],
        'field',
      );
      await page.reload({ timeout: 60000 });
      await page.waitForFunction(() => window.trip?.(), {}, { timeout: 60000 });
      eq(
        await page.evaluate(() => {
          tripLook();
          const m = R.mist,
            it = R.units[0].c.eq.main;
          const before = [S.res.wood, m.frame, m.kits, m.lantern, it.durability];
          R.t = 20;
          raidFinish(true);
          S.manaCrystals = 5;
          return [
            ...before,
            it.durability,
            townRepair([it]),
            it.durability,
            S.manaCrystals,
            townRepair([it]),
          ];
        }),
        [7, true, 1, true, 100, 98, true, 100, 0, false],
        'recovery and town repairs',
      );
    }),
  'Capacity blocks dispatch and leaves excess supplies at their site': () =>
    withPage(options, async page => {
      await newGame(page, 0);
      eq(
        await page.evaluate(() => {
          const c = S.champs[0];
          S.res.food = 50;
          c.inv.push({ k: 'potion', q: 200 });
          fight(1, true);
          const blocked = !window.R && S.res.food === 50;
          c.inv.pop();
          fight(1, true);
          const m = R.mist,
            u = R.lead,
            site = R.map.chests[0];
          m.stone = loadInfo(R).free - 2;
          const x = u.x;
          raidMoveTo(u, x + 100, u.y, 100, 0.1);
          const dx = u.x - x;
          Object.assign(u, { x: site.x, y: site.y });
          raidStep(0.05);
          R.speed = 1;
          craft(R, 'dropStone');
          R.gobs[0].aggro = true;
          m.wood = 3;
          craft(R, 'kits');
          R.gobs[0].aggro = false;
          R.speed = 0;
          craft(R, 'kits');
          return [
            blocked,
            Math.round(dx * 10),
            site.open,
            site.leftWood,
            site.leftStone,
            site.leftHerbs, // (one of the two free spaces went to its herb)
            loadInfo(R).free,
            m.kits,
          ];
        }),
        [true, 85, false, 2, 2, 0, 0, 0],
        'load limits',
      );
    }),
  'the pack on a trip is the inventory: gear found is put on by tapping, and an ambush shuts it':
    () =>
      withPage(options, async page => {
        await newGame(page, 0);
        await page.evaluate(() => {
          S.res.food = 50;
          fight(1, {});
          R.gobs.forEach(g => Object.assign(g, { aggro: false, x: 5, y: 5 }));
          byItself(R, false); // (going on by themselves they meet monsters within a minute)
          R.mist.gear = [{ k: 'ring', p: 9, n: 'Test Ring', g: 'rare' }];
          raidHud();
        });
        await page.click('#rpack');
        const slots = () =>
          page.evaluate(() => [
            document.querySelectorAll('#rrecipes [data-q]').length,
            document.querySelectorAll('#rrecipes [data-dp]').length === R.units.length,
            document.querySelectorAll('#rrecipes [data-pi]').length,
          ]);
        eq(await slots(), [14, true, 10], 'gear slots, champions and bag, as in town');
        await page.click('[data-ptab="found"]');
        await page.click('[data-pi="0"]');
        await page.click('[data-pdo="wear"]');
        const worn = () => page.evaluate(() => R.units[0].c.eq.ring1?.n || '');
        eq([await worn(), await page.evaluate(() => R.mist.gear.length)], ['Test Ring', 0], 'worn');
        await page.click('[data-ptab="bag"]');
        await page.click('[data-q="ring1"]');
        eq(await worn(), '', 'taken off by tapping its slot');
        eq(
          await page.evaluate(() => {
            const open = packIsOpen();
            R.gobs[0].aggro = true;
            raidHud();
            return [open, packIsOpen(), !!R.packing, R.msg];
          }),
          [true, false, false, 'Monsters! The pack is shut.'],
          'an ambush',
        );
      }),
  'with the pack open the party stands still, whatever keys are pressed': () =>
    withPage(options, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.t3d = false;
        S.res.food = 50;
        fight(1, {});
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        byItself(R, false);
        raidHud();
      });
      // (The key stays down while the test looks: once it is let go the march ends, and a slow
      // machine looks later than that.)
      await page.click('#rpack');
      await page.keyboard.down('ArrowRight');
      await frames(page, 2);
      eq(await page.evaluate(() => [packIsOpen(), !!R.dest]), [true, false], 'no march');
      await page.keyboard.up('ArrowRight');
      await page.click('#rpackx');
      await page.keyboard.down('ArrowRight');
      await frames(page, 2);
      eq(await page.evaluate(() => !!R.dest), true, 'shut: they walk again');
      await page.keyboard.up('ArrowRight');
    }),
  'the names of the pack tabs stay inside them with the largest text': () =>
    withPage(options, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.t3d = false;
        SET.ts = 1.3;
        document.documentElement.style.setProperty('--ts', '1.3');
        S.res.food = 50;
        fight(1, {});
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        raidHud();
      });
      await page.click('#rpack');
      eq(
        await page.evaluate(() => {
          const row = document.querySelector('#rrecipes .dtabs'),
            edge = row.getBoundingClientRect().right;
          return [...row.querySelectorAll('button')]
            .filter(b => {
              const box = b.getBoundingClientRect(),
                word = document.createRange();
              word.selectNodeContents(b.querySelector('span'));
              return word.getBoundingClientRect().right > box.right || box.right > edge + 1;
            })
            .map(b => b.textContent);
        }),
        [],
        'names past the edge of their tab',
      );
    }),
};
