const { withPage, started, newGame, ok, eq } = require('./lib');
const opts = {
  seed: 'road',
  query: '?road=goblins',
  viewport: { width: 640, height: 360 },
  touch: true,
};
module.exports = {
  'South Gate chart, walk, mid-fight reload and circle travel': () =>
    withPage(opts, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
      });
      await newGame(page, 2);
      await page.tap('.roadGate');
      for (const [width, height] of [
        [640, 360],
        [844, 390],
        [840, 634],
      ]) {
        await page.setViewportSize({ width, height });
        ok(
          await page.evaluate(() => {
            const d = document.querySelector('#roadChart');
            return (
              d?.open &&
              d.querySelectorAll('[data-stop]').length === 3 &&
              [...d.querySelectorAll('button')].every(b => {
                const r = b.getBoundingClientRect();
                return (
                  r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
                );
              })
            );
          }),
          String(width),
        );
      }
      await page.tap('[data-do=go]');
      await page.tap('[data-road=map]');
      await page.tap('[data-do=circle]');
      await page.waitForFunction(() => roadOpen(0));
      await page.tap('[data-road=map]');
      await page.tap('[data-do=exit]');
      const seed = await page.evaluate(() => {
        for (let j = 0; j < 400 && !raidAggro().length; j++) raidStep(0.05);
        if (!raidAggro().length) throw Error('pack asleep');
        R.speed = 0;
        R.lead.hp -= 10;
        R.lead.mp -= 3;
        for (const u of R.units) Object.assign(u, R.map.circle);
        raidStep(0.02);
        if (roadTravel(true) || !roadOpen(0)) throw Error('travel in combat');
        return [R.road.seed, R.lead.hp, R.lead.mp];
      });
      await page.goto(page.url().split('?')[0]);
      await started(page);
      eq(
        JSON.stringify(await page.evaluate(() => [R.road.seed, R.lead.hp, R.lead.mp])),
        JSON.stringify(seed),
      );
      ok(await page.evaluate(() => raidAggro().length > 0 && !roadTravel(true) && roadOpen(0)));
      await page.evaluate(() => {
        for (const g of R.gobs) g.dead = true;
        for (let j = 0; j < 200; j++) raidStep(0.05);
        raidHud(true);
      });
      await page.tap('[data-road=home]');
      await page.goto(page.url().split('?')[0] + '?road=goblins');
      await started(page);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.view = 'game';
        UI.tab = 'town';
        draw();
      });
      await page.tap('.roadGate');
      await page.tap('[data-stop="0"]');
      ok(await page.evaluate(() => roadNear(R.map.circle) && roadOpen(0)));
      ok(
        await page.evaluate(() => {
          Object.assign(R.lead, R.map.exit);
          if (!roadTravel() || !R.map.fork) return false;
          R.speed = 0;
          Object.assign(R.lead, { x: 950, y: 1950 });
          raidHud(true);
          return true;
        }),
      );
      for (const [width, height] of [
        [640, 360],
        [844, 390],
        [840, 634],
      ]) {
        await page.setViewportSize({ width, height });
        await page.tap('[data-road=map]');
        ok(
          await page.evaluate(() => {
            const buttons = [...document.querySelectorAll('#roadChart footer button')];
            return (
              // (To the circle, the west trail, the den track and the Briar Walk.)
              buttons.length === 4 &&
              buttons.every(b => {
                const box = b.getBoundingClientRect();
                return (
                  box.left >= 0 &&
                  box.right <= innerWidth &&
                  box.bottom <= innerHeight &&
                  box.height >= 44
                );
              })
            );
          }),
        );
        const east = width !== 844;
        await page.tap(east ? '[data-do=east]' : '[data-do=exit]');
        eq(await page.evaluate(() => R.dest.x), east ? 1250 : 850);
        // And by the Briar Walk, from the circle: to its mouth, a square off the road.
        await page.evaluate(() => Object.assign(R.lead, R.map.circle));
        await page.tap('[data-road=map]');
        await page.tap('[data-do=side]');
        eq(await page.evaluate(() => [R.dest.x, R.dest.y].join()), '850,2750');
        await page.evaluate(() => Object.assign(R.lead, { x: 950, y: 1950 }));
      }
    }),
};
