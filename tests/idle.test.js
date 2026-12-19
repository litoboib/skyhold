// A hidden screen must not keep moving its models or updating walker positions.
const { withPage, eq, ok, wait3d } = require('./lib');

module.exports = {
  'town and map animations pause in the lobby and resume on return': () =>
    withPage({ seed: 'idle' }, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        SET.town = 'walk';
        S.heroAsked = true;
        summon();
        byId('town').click();
      });
      await page.waitForFunction(() => TW && TW.last);
      await page.evaluate(() => byId('tl').click());
      await page.waitForFunction(() => !TW.raf);
      eq(await page.evaluate(() => TW.last), 0, 'no town frame pending');
      await page.evaluate(() => byId('town').click());
      await page.waitForFunction(() => TW.raf && TW.last);
      await page.evaluate(() => {
        SET.town = 'map';
        SET.anim = true;
        S.res.gold = 5000;
        summonOne();
        S.bench[0].idle = { k: 'wander', h: 3 };
        draw();
        const w = WALK[S.bench[0].name];
        w.wait = 100;
      });
      await page.waitForFunction(() => WALK[S.bench[0].name].wait < 100);
      const paused = await page.evaluate(() => {
        byId('tl').click();
        return WALK[S.bench[0].name].wait;
      });
      await page.waitForTimeout(250);
      eq(await page.evaluate(() => WALK[S.bench[0].name].wait), paused, 'walkers stay still');
      await page.evaluate(() => byId('town').click());
      await page.waitForFunction(last => WALK[S.bench[0].name].wait < last, paused);
    }),
  'a hidden portrait stops rendering and can be opened again': () =>
    withPage({ seed: 'stage' }, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        t3Ensure();
      });
      await wait3d(page);
      await page.evaluate(() => document.querySelector('[data-go="inv"]').click());
      const cv = await page.waitForSelector('#stashv canvas.fig3d');
      const size = await cv.evaluate(c => [c.width, c.height]);
      await page.evaluate(() => byId('ts').click());
      await page.waitForFunction(c => c.width === 180 && c.height === 270, cv);
      ok(await cv.isHidden(), 'preview has returned to card size');
      await page.evaluate(() => {
        byId('tl').click();
        document.querySelector('[data-go="inv"]').click();
        document.querySelector('[data-dp="1"]').click();
      });
      const again = await page.waitForSelector('#stashv canvas.fig3d');
      eq(await again.evaluate(c => [c.width, c.height]), size, 'live stage remounted');
    }),
};
