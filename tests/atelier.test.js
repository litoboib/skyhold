const { withPage, started, wait3d, eq, ok } = require('./lib');
const phone = { seed: 'style', viewport: { width: 360, height: 680 } };
module.exports = {
  'appearance changes are local to the champion and survive reload': () =>
    withPage(phone, async page => {
      const click = s => page.click(s, { timeout: 6000 });
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        UI.view = 'main';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      const before = await page.evaluate(() => JSON.stringify(stats(S.champs[0])));
      await click('#units .tailor');
      await click('[data-key=cut][data-n="3"]');
      await click('[data-do=cancel]:visible');
      await page.waitForSelector('#atelier', { state: 'detached' });
      ok(await page.evaluate(() => !S.champs[0].look), 'cancel');
      await click('#units .tailor');
      for (const [tab, key, n] of [
        ['Hair', 'cut', 2],
        ['Face', 'face', 1],
        ['Build', 'build', 3],
        ['Outfit', 'dye', 4],
      ]) {
        await click('[data-tab="' + tab + '"]');
        await click('[data-key="' + key + '"][data-n="' + n + '"]');
      }
      await click('#atelier .apply');
      await page.waitForSelector('#atelier', { state: 'detached' });
      eq(await page.evaluate(() => JSON.stringify(stats(S.champs[0]))), before, 'stats');
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [S.champs[0].look, !!S.champs[1].look]),
        [{ cut: 2, face: 1, build: 3, dye: 4 }, false],
        'saved',
      );
      await page.evaluate(() => {
        UI.view = 'main';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      await click('#units .tailor');
      await click('[data-do=reset]');
      await click('#atelier .apply');
      await page.reload();
      await started(page);
      ok(await page.evaluate(() => !S.champs[0].look), 'reset');
    }),
  'new hero preview, town rig and Goblin Town share a style': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        SET.t3d = true;
        t3Ensure();
        heroOpen('new');
      });
      await wait3d(page);
      const click = s => page.click(s, { timeout: 7000 });
      await click('#hero .tailor');
      await click('[data-key=cut][data-n="4"]');
      await click('[data-tab=Face]');
      await click('[data-key=face][data-n="2"]');
      await click('[data-tab=Build]');
      await click('[data-key=frame][data-n="2"]');
      await click('[data-key=build][data-n="1"]');
      ok(await page.evaluate(() => document.querySelector('#atelier canvas').width > 0), 'preview');
      await click('#atelier .apply');
      await click('[data-h=go]');
      eq(
        await page.evaluate(() => {
          const c = S.champs[0],
            f = t3Man({ c, x: 0, y: 0 });
          const body = t3Body(c),
            width = f.o.children[0].scale.x;
          T3.scene.remove(f.g);
          t3Free(f.g);
          fight(1);
          return [body, width, R.units[0].c.look.cut];
        }),
        ['q-female-peasant', 0.84, 4],
        'in game',
      );
      await page.waitForFunction(() => D3 && D3.figs?.size > 0, null, { timeout: 30000 });
    }),
};
