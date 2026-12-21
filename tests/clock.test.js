const { withPage, eq, ok, reloadWith } = require('./lib');
const MIN = 60000,
  HOUR = 60 * MIN;
module.exports = {
  'a game day lasts one real hour, and the world waits while the game is away': () =>
    withPage({ clock: true }, async page => {
      const t0 = await page.evaluate(() => worldNow());
      // Ten real seconds of play are four minutes in the world.
      await page.clock.fastForward(10000);
      const ten = (await page.evaluate(() => worldNow())) - t0;
      // The page's clock also runs in real time between steps: a slow machine adds a little (one
      // real second is 24 world seconds), so allow half a world minute.
      ok(Math.abs(ten - 4 * MIN) < 30000, 'ten seconds of play: ' + ten / MIN + ' minutes');
      // An hour of play, read at the game's half-minute timer, is a whole day.
      for (let i = 0; i < 120; i++) await page.clock.fastForward(30000);
      const day = (await page.evaluate(() => worldNow())) - t0 - ten;
      ok(Math.abs(day - 24 * HOUR) < MIN, 'an hour of play is not a day: ' + day / HOUR);
      // Put away for a day: the world stands still.
      const before = await page.evaluate(() => {
        clockPause();
        return S.wt;
      });
      await page.clock.fastForward(24 * HOUR);
      ok((await page.evaluate(() => worldNow())) - before < 5000, 'time passed while away');
      // A closed game too: the save keeps the time it stopped at.
      const raw = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      await page.clock.fastForward(24 * HOUR);
      await reloadWith(page, raw);
      ok(
        Math.abs((await page.evaluate(() => worldNow())) - before) < MIN,
        'time passed while the game was closed',
      );
    }),
  'an injury lasts ten real minutes of play': () =>
    withPage({ clock: true }, async page => {
      eq(
        await page.evaluate(() => {
          const c = S.champs[0] || { name: 'x' };
          c.recoveringUntil = worldNow() + playMs(10 * 60000);
          return playMinLeft(c.recoveringUntil);
        }),
        10,
      );
    }),
};
