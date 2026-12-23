// Days in the town, for the rules tests that need many of them: a clock that only the test moves,
// and the page's timer that brings the town up to date every half minute (js/main.js). clock() is
// sent into the game: `await game.evaluate(clock)` makes it `tx` there. It is then Monday, 9 in
// the morning; everyone has empty pockets, and their first tax comes in 30 days, at 9.
function clock() {
  const HOUR = 36e5,
    DAY = 24 * HOUR,
    STEP = 30000;
  let now = new Date(2026, 0, 5, 8).getTime();
  Date.now = () => now;
  setWorld(now);
  S.hapT = now;
  // Nobody new comes through the portal but where a case is about that.
  SUMMON.least = 1e9;
  // A day's work earns TAX.wage, in the two halves of the day, whatever js/hold.js pays by now
  // (agent/economy is raising it to that).
  const watched = new WeakSet();
  let ticking = false;
  const wages = c => {
    const life = resident(c);
    if (watched.has(life)) return;
    watched.add(life);
    let coin = life.coin;
    Object.defineProperty(life, 'coin', {
      enumerable: true,
      get: () => coin,
      set: v => void (coin = ticking && v > coin ? coin + TAX.wage / 2 : v),
    });
  };
  const steps = hours => Math.round((hours * HOUR) / CLOCK.speed / STEP);
  const tx = {
    HOUR,
    DAY,
    /** World time (ms) the player has really been in the game for, and hours the town has lived. */
    played: 0,
    lived: 0,
    by: name => allC().find(c => c.name === name),
    /** One turn of the page's timer: half a minute, a fifth of the town's hour. */
    turn() {
      now += STEP;
      tx.played += STEP * CLOCK.speed;
      worldNow();
      if (RUN.busy) return;
      tx.lived += Math.min(72, Math.floor((worldNow() - S.hapT) / HOUR));
      allC().forEach(wages);
      ticking = true;
      hapTick();
      ticking = false;
      expTick();
    },
    /** Hours pass in the town, as the player walks about in it. */
    live(hours) {
      for (let k = steps(hours); k > 0; k--) tx.turn();
    },
    /** Hours pass in a battle: the town waits, then catches up at the next half minute. */
    battle(hours) {
      RUN.busy = true;
      for (let k = steps(hours); k > 1; k--) tx.turn();
      RUN.busy = false;
      tx.turn();
    },
    /** Lives on until c's bill is `days` away. */
    until(c, days) {
      while (c.tax.at - worldNow() > days * DAY) tx.turn();
    },
    /** The device's clock moves by this many real ms, however unlikely. */
    device: ms => void (now += ms),
    /** What would be read back if the game stopped now. */
    kept: () => JSON.parse(localStorage.getItem('skyhold')),
    /** The game is closed, or stops at once (cut), and opens again so many real ms later. */
    reopen(later = 0, cut = false) {
      RUN.busy = false;
      if (!cut) {
        clockPause();
        save();
      }
      now += later;
      // (A new page has read no clock yet, so the first reading counts nothing.)
      clockPause();
      setS(load());
      lodgeFix();
      hpFix();
      defFix();
      jobFix();
      hapTick();
      expTick();
      recoverMist();
      finishLoad();
    },
    /** The party goes into the Mist, and the town lives on. */
    out() {
      S.res.food = S.res.wood = 60;
      startDungeon(1, {});
      tripLeave();
    },
    /** They come home with this many crystals, all but the dead, and the player has read of it. */
    home(crystals, dead = []) {
      const r = trip();
      for (const u of r.units) if (dead.includes(u.name)) Object.assign(u, { dead: true, hp: 0 });
      r.mist.crystals = crystals;
      tripFinish(r.units.some(u => !u.dead));
      delete S.tripReport;
    },
    /** Everyone's purse. */
    purses: n => allC().forEach(c => (resident(c).coin = n)),
    /** Champion c could not pay, but had saved this much: they are in jail from this hour on. */
    jail(c, saved = 0) {
      c.tax = { at: worldNow(), told: worldNow() - DAY, hours: 1 };
      resident(c).coin = saved;
      taxHour(worldNow());
      return c;
    },
  };
  window.tx = tx;
  tx.live(1);
  tx.purses(0);
  S.manaCrystals = 0;
  S.portal = { held: 0 };
  save();
}
module.exports = { clock };
