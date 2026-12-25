// The world's clock (js/clock.js) and waits set in minutes of play. The clock of the real page, put
// away and opened again, is in tests/clock.test.js.
const { withGame, eq } = require('./lib');

const HOUR = 3600000;
// Runs fn in the page's place with a real clock the test moves: tick(ms) lets that much real time
// go by and tells how much the world moved.
const world = `(() => {
  let real = Date.now();
  Date.now = () => real;
  worldNow();
  return ms => {
    const from = S.wt;
    real += ms;
    return worldNow() - from;
  };
})()`;

module.exports = {
  'an injury lasts ten real minutes of play': () =>
    withGame(async game => {
      eq(
        await game.evaluate(() => {
          const c = S.champs[0] || { name: 'x' };
          c.recoveringUntil = worldNow() + playMs(10 * 60000);
          return playMinLeft(c.recoveringUntil);
        }),
        10,
        'minutes left',
      );
    }),

  'an hour of play is a day in the world; more than 35 seconds without a look counts as 35': () =>
    withGame(async game => {
      const r = await game.evaluate(world => {
        const tick = (0, eval)(world);
        let hour = 0;
        for (let i = 0; i < 360; i++) hour += tick(10000);
        return {
          hour,
          most: tick(35000),
          away: tick(36000),
          night: tick(8 * 3600000),
          back: tick(-3600000), // (the phone's own clock was set back)
          after: tick(1000),
        };
      }, world);
      eq(r.hour, 24 * HOUR, 'an hour of play');
      eq(r.most, 14 * 60000, '35 seconds are 14 minutes');
      eq([r.away, r.night], [r.most, r.most], 'a longer gap: the game was away');
      eq([r.back, r.after], [0, 24000], "the phone's clock set back takes nothing back");
    }),

  'the world stands still while the game is put away or something holds it, and never makes up for it':
    () =>
      withGame(async game => {
        const r = await game.evaluate(world => {
          const tick = (0, eval)(world),
            out = {};
          clockPause();
          out.away = tick(20000);
          out.back = tick(1000);
          let held = true;
          clockHeld(() => held);
          out.held = [tick(1000), tick(20000)];
          held = false;
          out.freed = tick(1000);
          return out;
        }, world);
        eq(r.away, 0, 'put away');
        eq(r.back, 24000, 'open again');
        eq(r.held, [0, 0], 'held');
        eq(r.freed, 24000, 'let go: only the time since');
      }),

  'the minutes a player reads are rounded up, and none are left once the wait is over': () =>
    withGame(async game => {
      const r = await game.evaluate(world => {
        (0, eval)(world);
        return [600001, 600000, 540001, 60000, 1, 0, -90000].map(ms =>
          playMinLeft(worldNow() + playMs(ms)),
        );
      }, world);
      eq(r, [11, 10, 10, 1, 1, 0, 0]);
    }),
};
