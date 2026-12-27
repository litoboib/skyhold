// Memory: opening and closing the 3D views again and again must not keep using more graphics
// memory (on a phone, that ends in lag and then a crash). After two visits fill the shared caches
// (some of their pictures load a moment later), the counts of textures and geometries must stay
// where they are.
const { withPage, newGame, inStreets, drawn, shows, ok } = require('./lib');

// (What is counted does not hang on the picture's size: the smallest phone's is the soonest drawn.)
const PHONE = { seed: 'memory', viewport: { width: 640, height: 360 } };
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

// A town of four champions with a smithy, seen in its streets.
async function town(page) {
  await newGame(page, 4);
  await page.evaluate(() => {
    S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
    save();
    SET.town = 'walk';
    draw();
  });
  await inStreets(page);
}
// The streets stay empty while views open and close: someone new walking into view between two
// counts is not a leak, but looks like one.
const nobody = page =>
  page.evaluate(() => {
    cancelAnimationFrame(TW.raf);
    const men = TW.men;
    TW.men = [TW.you];
    sqFrame(0.001);
    TW.men = men;
    SQF.far = 0;
  });
// How long a view stays open: a few frames, counted, not timed (in a fixed pause a slow machine
// may draw one on the first visits and five on the later ones, whose late pieces then look
// like a leak). The first two visits last until every late piece has come.
const look = async (page, first) => {
  await drawn(page, 3);
  if (!first) return;
  await page.evaluate(() => R && (R.speed = 0)); // (a battle goes on bringing new things)
  await settled(page);
};
// Opens a view twice, then three times more, and compares.
async function again(page, visit, what) {
  await visit(true);
  await visit(true);
  const was = await counts(page);
  for (let i = 0; i < 3; i++) await visit(false);
  same(await counts(page), was, 'after three more ' + what);
}

module.exports = {
  // (What still points at it keeps its whole map and every monster: js/hitfx.js did.)
  'a battle that is over is let go': () =>
    withPage(PHONE, async page => {
      await newGame(page);
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
        /** @type {any} */ (window).was = new WeakRef(R);
      });
      await page.waitForFunction(() => D3 && D3.R === R);
      await drawn(page, 3);
      await page.evaluate(() => {
        raidFinish(false);
        byId('rdone').click();
      });
      const tools = await page.context().newCDPSession(page);
      // (Cleared until it is gone: what was on its way in the last frame lets go a moment later.)
      let kept = true;
      for (let i = 0; i < 60 && kept; i++) {
        await page.waitForTimeout(250);
        await tools.send('HeapProfiler.collectGarbage');
        kept = await page.evaluate(() => !!(/** @type {any} */ (window).was.deref()));
      }
      ok(!kept, 'the battle is still in memory');
    }),
  // (On its own: it draws the town 78 times without a pause, and whatever comes next waits until
  // the machine has drawn them all, over a minute on a slow one.)
  'people in the streets give back their graphics memory as they go': () =>
    withPage(PHONE, async page => {
      await town(page);
      await settled(page);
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
        return { came: full[5] > empty[5], more: [full[5] - full[1], empty[5] - empty[1]] };
      });
      // (One late piece of the town may still come, as in same() above; a leak adds one for each of
      // the four times.)
      ok(
        people.came && people.more.every(n => n <= 1),
        'people come and go six times: ' + JSON.stringify(people),
      );
    }),
  'rooms give back their graphics memory when closed': () =>
    withPage(PHONE, async page => {
      await town(page);
      await nobody(page);
      const room = async first => {
        await page.evaluate(() => enterRoom(0));
        await shows(page, () => I3 && T3.ready, 'the room opens');
        await look(page, first);
        await page.evaluate(() => inClose());
        await page.waitForTimeout(100);
      };
      await again(page, room, 'rooms');
    }),
  'dungeons give back their graphics memory when closed': () =>
    withPage(PHONE, async page => {
      await town(page);
      await nobody(page);
      const dungeon = async first => {
        await page.evaluate(() => {
          UI.busy = false;
          startDungeon(1);
        });
        await shows(page, () => D3 && D3.R === R, 'the dungeon opens');
        // Each kind of monster has a model of its own, which counts once it has been on the screen: the
        // first visits show one of each, so that no kind is new on a later one.
        if (first)
          await page.evaluate(() => {
            const kinds = [...new Map(R.gobs.map(g => [g.k, g])).values()],
              { x, y } = R.lead;
            kinds.forEach((g, i) =>
              Object.assign(g, { x: x - 90 + (i % 5) * 45, y: y - 30 - Math.floor(i / 5) * 50 }),
            );
            R.fog.vis.fill(1);
          });
        await look(page, first);
        await page.evaluate(() => raidFinish(false));
        await page.click('#rdone');
        await page.waitForTimeout(100);
      };
      await again(page, dungeon, 'dungeons');
    }),
};
