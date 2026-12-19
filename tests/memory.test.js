// Memory: opening and closing the 3D views again and again must not keep using more graphics
// memory (on a phone, that ends in lag and then a crash). After two visits fill the shared caches
// (some of their pictures load a moment later), the counts of textures and geometries must stay
// where they are.
const { withPage, newGame, wait3d, ok } = require('./lib');

const counts = page =>
  page.evaluate(() => {
    const m = T3.ren.info.memory;
    return { textures: m.textures, geometries: m.geometries };
  });
// Three more visits may add one late piece of a shared cache (on a slow machine it can arrive
// after the first two), but a leak adds at least one for every visit.
const same = (now, was, what) =>
  ok(
    now.textures - was.textures <= 1 && now.geometries - was.geometries <= 1,
    `${what}: got ${JSON.stringify(now)}, wanted ${JSON.stringify(was)}`,
  );

module.exports = {
  'rooms and dungeons give back their graphics memory when closed': () =>
    withPage({ seed: 'memory' }, async page => {
      await newGame(page, 4);
      await page.evaluate(() => {
        S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
        save();
        SET.town = 'walk';
        draw();
      });
      await wait3d(page);
      const room = async () => {
        await page.evaluate(() => enterRoom(0));
        await page.waitForFunction(() => I3 && T3.ready, null, { timeout: 60000 });
        await page.waitForTimeout(600);
        await page.evaluate(() => inClose());
        await page.waitForTimeout(100);
      };
      const dungeon = async () => {
        await page.evaluate(() => {
          UI.busy = false;
          startDungeon(1);
        });
        await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
        await page.waitForTimeout(600);
        await page.evaluate(() => raidFinish(false, true));
        await page.click('#rdone');
        await page.waitForTimeout(100);
      };
      await room();
      await room();
      const afterRoom = await counts(page);
      for (let i = 0; i < 3; i++) await room();
      same(await counts(page), afterRoom, 'after three more rooms');
      await dungeon();
      await dungeon();
      const afterDungeon = await counts(page);
      for (let i = 0; i < 3; i++) await dungeon();
      same(await counts(page), afterDungeon, 'after three more dungeons');
    }),
};
