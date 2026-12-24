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
  // What stands on the lots now, as the next frame would build it (a slow machine may not have drawn
  // one since the test changed them).
  await page.evaluate(() => sbPlaces(SQ.scene));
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
  // js/square3dbridge.js. (The single file has no town models: there it stays a grey shape.)
  'the covered bridges hang clear of the lanes, fade over your champion and light up at dusk': () =>
    withPage({ viewport: { width: 844, height: 390 }, calm: true }, async page => {
      await newGame(page);
      await page.evaluate(() => (SET.anim = false)); // (the lights change at once)
      await townAt(page, 12);
      // Each bridge: the middle of the lane below it, a spot where it would hide your champion, and
      // one before it where it is seen in full.
      for (const [mid, under, before] of [
        [
          [15.1, -16.5],
          [15.1, -17.5],
          [13.6, -14.6],
        ], // the Church Stair
        [
          [0.1, 37.5],
          [0, 36.5],
          [0, 42.5],
        ], // the South Gate street
        [
          [-32.7, -9.6],
          [-33.1, -11],
          [-33.1, -5],
        ], // the forge lane
      ]) {
        const r = await page.evaluate(
          ([mid, under, before]) => {
            const [mx, mz] = mid,
              ground = heightAt(mx, mz);
            // The bridge: the one thing over the middle of the lane that starts above a champion's head.
            const over = obstacles.filter(o =>
                o.boxes?.some(
                  b =>
                    b.min.y > ground + 2.2 &&
                    b.min.x < mx &&
                    b.max.x > mx &&
                    b.min.z < mz &&
                    b.max.z > mz,
                ),
              ),
              o = over[0],
              gone = (x, z) => {
                sqStand(x, z);
                for (let i = 0; i < 4; i++) sqFrame(0.2);
                return [o.hidden, o.mats[0].opacity < 1, blocked(x, z)];
              },
              lit = SQN.list.find(b => b.mats[0] === o.mats[0]),
              glow = hour => {
                setWorld(new Date(2026, 5, 12, hour).getTime());
                sqNight(SQ.scene, 0.02);
                return o.mats[0].emissiveIntensity > 0;
              };
            return {
              many: over.length,
              free: Math.min(...o.boxes.map(b => b.min.y)) - ground,
              under: gone(...under),
              below: gone(...before),
              lights: lit && [glow(12), glow(19)],
            };
          },
          [mid, under, before],
        );
        eq(r.many, 1, 'one bridge, its grey shape gone once the model came');
        ok(r.free > 2.3, `${r.free} of free height under it`);
        eq(r.under, [true, true, false], 'under it: faded, and free to walk');
        eq(r.below, [false, false, false], 'from before it: there in full');
        if (!process.env.TEST_DIST) eq(r.lights, [false, true], 'its windows at noon and at dusk');
      }
    }),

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
