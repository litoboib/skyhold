// Memory: opening and closing the 3D views again and again must not keep using more graphics
// memory (on a phone, that ends in lag and then a crash). After two visits fill the shared caches
// (some of their pictures load a moment later), the counts of textures and geometries must stay
// where they are.
const { withPage, newGame, inStreets, drawn, ok, eq } = require('./lib');

const counts = page =>
  page.evaluate(() => {
    const m = T3.ren.info.memory;
    return { textures: m.textures, geometries: m.geometries };
  });
// Waits until an open view's counts stop changing: some shared pieces load a moment after it opens,
// and on a slow machine (GitHub's) later than a fixed pause allows. Read every half second, with a
// frame drawn in between (a piece counts once it has been drawn), until three readings in a row
// agree (a minute at most).
async function settled(page) {
  let last = '',
    same = 0;
  for (let i = 0; i < 120 && same < 2; i++) {
    await page.waitForTimeout(500);
    await drawn(page, 1);
    const key = JSON.stringify(await counts(page));
    same = key === last ? same + 1 : 0;
    last = key;
  }
}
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
      await inStreets(page);
      // The people in the streets give back everything as they go, however often they come.
      const people = await page.evaluate(() => {
        cancelAnimationFrame(TW.raf);
        const men = TW.men,
          count = () => T3.ren.info.memory.geometries,
          empty = [],
          full = [];
        for (let k = 0; k < 6; k++) {
          TW.men = men;
          for (const m of men) if (m !== TW.you) Object.assign(m, { x: SQ.x + 2, z: SQ.z });
          for (let i = 0; i < 12; i++) sqFrame(0.001);
          full.push(count());
          TW.men = [TW.you];
          sqFrame(0.001);
          empty.push(count());
        }
        TW.men = men;
        // From here on the streets stay empty: someone new walking into view between two counts
        // is not a leak, but looks like one.
        SQF.far = 0;
        return { came: full[5] > empty[5], more: [full[5] - full[1], empty[5] - empty[1]] };
      });
      eq(people, { came: true, more: [0, 0] }, 'people come and go six times');
      // How long a view stays open: a few frames, counted, not timed (in a fixed pause a slow machine
      // may draw one on the first visits and five on the later ones, whose late pieces then look
      // like a leak). The first two visits last until every late piece has come.
      const look = async first => {
        await drawn(page, 3);
        if (!first) return;
        await page.evaluate(() => R && (R.speed = 0)); // (a battle goes on bringing new things)
        await settled(page);
      };
      const room = async first => {
        await page.evaluate(() => enterRoom(0));
        await page.waitForFunction(() => I3 && T3.ready, null, { timeout: 60000 });
        await look(first);
        await page.evaluate(() => inClose());
        await page.waitForTimeout(100);
      };
      const dungeon = async first => {
        await page.evaluate(() => {
          UI.busy = false;
          startDungeon(1);
        });
        await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
        await look(first);
        await page.evaluate(() => raidFinish(false, true));
        await page.click('#rdone');
        await page.waitForTimeout(100);
      };
      await room(true);
      await room(true);
      const afterRoom = await counts(page);
      for (let i = 0; i < 3; i++) await room();
      same(await counts(page), afterRoom, 'after three more rooms');
      await dungeon(true);
      await dungeon(true);
      const afterDungeon = await counts(page);
      for (let i = 0; i < 3; i++) await dungeon();
      same(await counts(page), afterDungeon, 'after three more dungeons');
    }),
};
