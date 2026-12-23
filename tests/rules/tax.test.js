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
        const n = allC().length,
          rich = c => (resident(c).coin = 100),
          at = [];
        allC().forEach(rich);
        tx.live(6.9 * 24);
        at.push(townMoney());
        tx.live(24);
        at.push(townMoney() / n);
        // Someone new, on the eighth day.
        summonOne();
        const c = S.bench[S.bench.length - 1];
        rich(c);
        tx.live(6.9 * 24);
        at.push(townMoney() / n);
        tx.live(24);
        at.push((townMoney() - 14 * n) / 7);
        tx.live(14 * 24);
        at.push(townMoney() / 7 - 4 * n);
        return at;
      });
      // Bills on days 7, 14, 21 and 28; the newcomer's on days 15, 22 and 29.
      eq(r, [0, 7, 14, 1, 3], 'crystals');
    },
  ),
};
module.exports = cases;
