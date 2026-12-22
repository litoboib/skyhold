// Stonebridge after dark (js/square3dnight.js): windows, lamps and doors light the streets.
const { withPage, newGame, ok, eq, noErrors } = require('./lib');

const SIDEWAYS = { width: 844, height: 390 };
// The Town's street view at an hour of the day, with its models in and the lights settled.
async function townAt(page, hour) {
  await page.evaluate(h => {
    setWorld(new Date(2026, 5, 12, h).getTime());
    UI.tab = 'town';
    SET.town = 'walk';
    draw();
  }, hour);
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig && SQ.loaded >= SQ.loading, null, {
    timeout: 60000,
  });
  // The models are downloads (the single file goes without them).
  if (!process.env.TEST_DIST)
    await page.waitForFunction(() => !Object.keys(SQ.standIns).length, null, { timeout: 60000 });
}
// The lights at an hour, all the way there at once (as with moving things turned off).
async function clock(page, hour) {
  await page.evaluate(h => {
    SET.anim = false;
    setWorld(new Date(2026, 5, 12, h).getTime());
    sqNight(SQ.scene, 0.02);
  }, hour);
}
// How bright the windows are: of each kind of building, how many stand lit and dark.
const lights = page =>
  page.evaluate(() => {
    const out = {};
    for (const b of SQN.list) {
      const k = b.model || 'lot',
        lit = b.mats.every(m => m.emissiveIntensity > 0);
      out[k] = out[k] || [0, 0];
      out[k][lit ? 0 : 1]++;
    }
    return { windows: out, pools: SQN.pools.visible };
  });
const homes = w =>
  Object.entries(w)
    .filter(([k]) => k.startsWith('house'))
    .reduce((n, [, [lit]]) => n + lit, 0);

module.exports = {
  'windows light up in the evening, and most homes go dark late at night': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize(SIDEWAYS);
      await page.evaluate(() => {
        S.plots[2] = { k: 'farm', l: 1, hp: 100, w: [] };
        S.plots[3] = { k: 'tower', l: 1, hp: 0, w: [] };
      });
      await townAt(page, 12);
      await clock(page, 12);
      const noon = await lights(page);
      ok(!noon.pools, 'no pools of light by day');
      ok(
        Object.values(noon.windows).every(([lit]) => lit === 0),
        'dark windows by day: ' + JSON.stringify(noon.windows),
      );
      await clock(page, 21);
      const evening = await lights(page);
      ok(evening.pools, 'pools of light under the lamps');
      eq(evening.windows.lot, [1, 0], 'the farm on its lot is lit; the wrecked tower has no light');
      await clock(page, 1);
      const late = await lights(page);
      eq(late.windows.lot, [1, 0], 'still lit at one in the morning');
      if (!process.env.TEST_DIST) {
        for (const at of [evening, late])
          for (const k of ['inn', 'budget-inn', 'tavern', 'town-hall', 'bank'])
            eq(at.windows[k], [1, 0], k + ' stays lit');
        ok(
          homes(late.windows) > 0 && homes(late.windows) < homes(evening.windows) / 2,
          `most homes sleep: ${homes(evening.windows)} lit at nine, ${homes(late.windows)} at one`,
        );
        const calls = await page.evaluate(() => T3.ren.info.render.calls);
        ok(calls > 0 && calls < 100, 'the lights keep the town light to draw: ' + calls);
        // Nobody is at home in a ruin.
        await page.evaluate(() => {
          S.lodge.hp = 0;
          sqNight(SQ.scene, 0.02);
        });
        eq((await lights(page)).windows['budget-inn'], [0, 1], 'a wrecked Budget Inn is dark');
      }
      noErrors(page);
    }),

  'dusk comes on slowly, or at once when moving things are off': () =>
    withPage(async page => {
      await newGame(page);
      await page.setViewportSize(SIDEWAYS);
      await townAt(page, 12);
      await clock(page, 12);
      const level = anim =>
        page.evaluate(anim => {
          SET.anim = anim;
          SQN.level = 0;
          sqNight(SQ.scene, 0.1);
          return SQN.level;
        }, anim);
      await page.evaluate(() => {
        SQ.open = false; // only the frames asked for here
        setWorld(new Date(2026, 5, 12, 21).getTime());
      });
      const slow = await level(true);
      ok(slow > 0 && slow < 0.1, 'a little brighter after a tenth of a second: ' + slow);
      eq(await level(false), 1, 'all the way at once');
      noErrors(page);
    }),
};
