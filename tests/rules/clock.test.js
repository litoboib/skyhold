// Waits set in minutes of play (js/clock.js). How the world's time passes is in
// tests/clock.test.js.
const { withGame, eq } = require('./lib');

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
};
