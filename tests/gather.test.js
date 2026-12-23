// The herb garden and the quarry on a phone held sideways: building them, putting someone to
// work, what they bring in, their rooms, and a reload; and what a trip found, on its pages.
const { withPage, newGame, started, eq, ok } = require('./lib');
// (An hour of the town may go by while a test runs: what a day brings is counted in one go.)
const phone = seed => ({ seed, viewport: { width: 640, height: 360 }, touch: true });
const SHOTS = process.env.SHOTS; // a folder: keep pictures of what was tested

module.exports = {
  'the herb garden and the quarry are built, worked, entered and kept': () =>
    withPage(phone('garden'), async page => {
      const shot = name => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
      await newGame(page, 4);
      await page.evaluate(() => {
        while (S.bench.length < 2) summonOne();
        S.lodge.rooms = S.lodge.rooms.map(() => null);
        WANDER.find = 0;
        Object.assign(S.res, { wood: 30, stone: 15, herbs: 0, ore: 0 });
        UI.view = 'game';
        UI.tab = 'town';
        SET.town = 'map';
      });
      const names = [];
      for (const [plot, kind] of [
        [0, 'garden'],
        [1, 'quarry'],
      ]) {
        await page.evaluate(plot => {
          UI.tab = 'town';
          UI.msel = plot;
          UI.bk = null;
          draw();
        }, plot);
        await page.locator(`[data-bk="${kind}"]`).tap();
        await shot('build-' + kind);
        await page.locator('[data-act="build"]').tap();
        eq(await page.evaluate(p => S.plots[p]?.k, plot), kind, 'built');
        // Its panel: one worker, and no upgrade to pay for that would change nothing.
        await page.evaluate(plot => {
          UI.msel = plot;
          draw();
        }, plot);
        const panel = await page.textContent('.ip');
        ok(panel.includes('0/1'), 'one place to work: ' + panel);
        eq(await page.locator('.ip [data-act="up"]').count(), 0, 'no upgrade yet');
        await shot('panel-' + kind);
        await page.locator('.ip [data-act="openwk"]').tap();
        await page.locator('[data-ws="0"]').tap();
        const who = page.locator('[data-wh]').first();
        names.push(await who.getAttribute('data-wh'));
        await who.tap();
        eq(await page.locator('[data-ws]').count(), 1, 'only one worker');
        await shot('workers-' + kind);
        ok((await page.textContent('#work')).includes('/day'), 'what a day brings in');
      }
      ok(names[0] !== names[1], 'two different champions');
      eq(
        await page.evaluate(() => {
          const { herbs, ore } = S.res;
          for (let h = 0; h < 24; h++) prodHour();
          save();
          return [
            S.res.wood,
            S.res.stone,
            S.manaCrystals || 0,
            S.res.herbs - herbs,
            S.res.ore - ore,
          ];
        }),
        [0, 0, 0, 6, 6],
        'paid for in wood and stone, and a day of work',
      );
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() =>
          S.plots.slice(0, 2).map(p => [p.k, p.l, p.w[0], Math.floor(p.made)]),
        ),
        [
          ['garden', 1, names[0], 6],
          ['quarry', 1, names[1], 6],
        ],
        'after a reload',
      );
      for (const [plot, name] of [
        [0, 'Herb garden'],
        [1, 'Quarry'],
      ]) {
        const inside = await page.evaluate(plot => {
          UI.view = 'game';
          UI.tab = 'town';
          SET.t3d = true;
          draw();
          enterRoom(plot);
          return [IN.name, IN.men.some(m => m.c?.name === S.plots[plot].w[0])];
        }, plot);
        eq(inside, [name, true], 'its worker is in the room');
        if (SHOTS) await page.waitForTimeout(4000);
        await shot('room-' + plot);
        await page.evaluate(() => inClose());
      }
    }),

  'the trip’s page and its report show the herbs and ore': () =>
    withPage(phone('trip-finds'), async page => {
      const shot = name => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
      await newGame(page, 2);
      await page.evaluate(() => {
        Object.assign(S.res, { food: 60, wood: 60, herbs: 0, ore: 0 });
        fight(1, {});
        tripLeave();
        Object.assign(trip().mist, { wood: 12, stone: 25, herbs: 21, ore: 9 });
        openTrip();
      });
      ok(/🌿\s21 · ⛏️\s9/.test((await page.textContent('#tripdlg')) || ''), 'what they carry');
      await shot('trip-page');
      await page.evaluate(() => {
        document.querySelector('[data-trip="close"]').click();
        const r = trip();
        for (const g of r.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        for (const c of r.map.chests) c.open = true;
        r.t = r.mist.duration;
        S.wt += 6e4;
        tripTick();
      });
      await page.waitForSelector('#tripdlg[data-kind="report"][open]');
      ok(/🌿\s21 · ⛏️\s9/.test((await page.textContent('#tripdlg')) || ''), 'what they brought');
      await shot('trip-report');
      eq(await page.evaluate(() => [S.res.herbs, S.res.ore]), [21, 9], 'in the town’s store');
    }),
};
