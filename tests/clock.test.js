// How the world's time passes (js/clock.js) on the page: with the game's own timers, put away and
// closed. Waits set in minutes of play are in tests/rules/clock.test.js.
const { withPage, eq, reloadWith } = require('./lib');
const MIN = 60000,
  HOUR = 60 * MIN;
module.exports = {
  'a game day lasts one real hour, and the world waits while the game is away': () =>
    withPage({ clock: true }, async page => {
      // From here on only this test moves the page's clock. (Left alone it also runs in real time,
      // 24 world seconds for each, which on a slow machine soon adds up to minutes.)
      await page.clock.pauseAt(new Date('2026-06-01T08:05:00Z'));
      const t0 = await page.evaluate(() => worldNow());
      // Ten real seconds of play are four minutes in the world.
      await page.clock.fastForward(10000);
      const ten = (await page.evaluate(() => worldNow())) - t0;
      eq(ten, 4 * MIN, 'ten seconds of play');
      // An hour of play, read at the game's half-minute timer, is a whole day.
      for (let i = 0; i < 120; i++) await page.clock.fastForward(30000);
      const day = (await page.evaluate(() => worldNow())) - t0 - ten;
      eq(day, 24 * HOUR, 'an hour of play is a day');
      // Put away for a day: the world stands still.
      const before = await page.evaluate(() => {
        clockPause();
        return S.wt;
      });
      await page.clock.fastForward(24 * HOUR);
      eq((await page.evaluate(() => worldNow())) - before, 0, 'no time passed while away');
      // A closed game too: the save keeps the time it stopped at.
      const raw = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold');
      });
      await page.clock.fastForward(24 * HOUR);
      await reloadWith(page, raw);
      eq(
        (await page.evaluate(() => worldNow())) - before,
        0,
        'no time passed while the game was closed',
      );
    }),
};
