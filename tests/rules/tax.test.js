// The tax (js/tax.js): 7 crystals every 7 days from each champion's purse, and death for whoever
// cannot pay on the day. What matters most is what must never happen, whatever the player does:
// a death nobody was asked about a full day before, a bill paid twice, or a way out of it. The last
// case plays at random and holds the game to that; the ones before it take the rules one by one.
// (The question on the screen is in tests/tax.test.js.)
/* global tx */
const { withGame, eq } = require('./lib');

// The page as far as the tax goes: a clock that only this test moves, and the timer that brings
// the town up to date every half minute (js/main.js). Everyone starts with empty pockets.
function helpers() {
  let now = Date.now();
  Date.now = () => now;
  const HOUR = 36e5,
    DAY = 24 * HOUR,
    STEP = 30000;
  const by = n => allC().find(c => c.name === n);
  window.tx = {
    HOUR,
    DAY,
    by,
    /** The device's clock moves by this many real ms, however unlikely. */
    device: ms => void (now += ms),
    /** Hours pass in the town, as the player walks about in it. */
    live(hours) {
      for (let k = Math.round((hours * HOUR) / CLOCK.speed / STEP); k > 0; k--) {
        now += STEP;
        worldNow();
        hapTick();
        expTick();
      }
    },
    /** Hours pass in a battle: the town waits, then catches up at the next half minute. */
    battle(hours) {
      RUN.busy = true;
      for (let k = Math.round((hours * HOUR) / CLOCK.speed / STEP); k > 0; k--) {
        now += STEP;
        worldNow();
      }
      RUN.busy = false;
      tx.live(1 / 5);
    },
    /** The game is closed and opened again, this much later, from what was last saved. */
    reopen(later = 0) {
      clockPause();
      now += later;
      setS(load() || fresh());
      lodgeFix();
      hpFix();
      defFix();
      jobFix();
      hapTick();
      expTick();
      finishLoad();
    },
    /** Everyone's purse. */
    purses: n => allC().forEach(c => (resident(c).coin = n)),
    asked: () => taxAsk().map(c => c.name),
    names: () => allC().map(c => c.name),
    /** To an hour and a bit before c's bill is `days` away: then it is asked for by steps. */
    until(c, days) {
      while (c.tax.at - worldNow() > days * DAY) tx.live(1 / 5);
    },
  };
  hapTick();
  tx.live(1);
  tx.purses(0);
  S.manaCrystals = 0;
  save();
}
const town = (n, fn) => () =>
  withGame({ seed: 'tax' }, async game => {
    await game.found(n);
    await game.evaluate(helpers);
    await fn(game);
  });

const cases = {
  'everyone pays the town 7 crystals every 7 days, and a newcomer’s first week is free': town(
    2,
    async game => {
      const r = await game.evaluate(() => {
        // Exactly one bill in every purse: nothing of it goes on supper, so what leaves is tax.
        const all = allC().slice(),
          n = all.length,
          paid = () => all.filter(c => !purse(c)).length / n,
          at = [];
        tx.purses(7);
        tx.live(6.9 * 24);
        at.push(paid(), townMoney());
        tx.live(24);
        // The town's half of it (the other half is the portal's: js/money.js).
        at.push(paid(), townMoney() - Math.ceil((7 * n) / 2));
        // Someone new, on the eighth day.
        summonOne();
        const c = S.bench[S.bench.length - 1];
        tx.purses(7);
        tx.live(6.9 * 24);
        at.push(paid(), purse(c));
        tx.live(24);
        at.push(paid(), purse(c));
        tx.purses(7);
        tx.live(6.1 * 24);
        at.push(paid(), purse(c));
        tx.live(24);
        at.push(paid(), purse(c));
        return at;
      });
      // Bills on days 7, 14 and 21; the newcomer's on days 15 and 22.
      eq(r, [0, 0, 1, 0, 1, 7, 1, 0, 1, 7, 1, 0], 'who has paid, and the newcomer’s purse');
    },
  ),
};
module.exports = cases;
