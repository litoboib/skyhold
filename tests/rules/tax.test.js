// The tax (js/tax.js): 7 crystals every 7 days from each champion's purse, and death for whoever
// cannot pay on the day. What matters most is what must never happen, whatever the player does:
// a death nobody was asked about a full day before, a bill paid twice, or a way out of it. (The
// question on the screen is in tests/tax.test.js.)
/* global tx */
const fs = require('fs'),
  path = require('path');
const { withGame, eq } = require('./lib');

const SAVES = path.join(__dirname, '../saves');

// The page as far as the tax goes: a clock that only this test moves, and the timer that brings
// the town up to date every half minute (js/main.js). It is Monday, 8 in the morning; everyone has
// empty pockets, and their first bill comes in 7 days, a little after 9.
function helpers() {
  const HOUR = 36e5,
    DAY = 24 * HOUR,
    STEP = 30000;
  let now = new Date(2026, 0, 5, 8).getTime();
  Date.now = () => now;
  setWorld(now);
  S.hapT = now;
  const steps = hours => Math.round((hours * HOUR) / CLOCK.speed / STEP);
  const tx = {
    HOUR,
    DAY,
    /** World time the player has really been in the game for. */
    played: 0,
    by: name => allC().find(c => c.name === name),
    /** One turn of the page's timer: half a minute, a fifth of the town's hour. */
    turn() {
      now += STEP;
      tx.played += STEP * CLOCK.speed;
      worldNow();
      if (RUN.busy) return;
      hapTick();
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
    asked: () => taxAsk().map(c => c.name),
    /** Weeks c's bill has moved on from the first one. */
    first: S.wt + HOUR + 7 * DAY,
    week: c => Math.round((c.tax.at - tx.first) / DAY) / 7,
  };
  window.tx = tx;
  tx.live(1);
  tx.purses(0);
  S.manaCrystals = 0;
  S.portal = { held: 0 };
  save();
}
// A case in a town of 3 + n champions: what run() gives back, played inside the game.
const town = (n, want, run) => () =>
  withGame({ seed: 'tax' }, async game => {
    await game.found(n);
    await game.evaluate(helpers);
    eq(await game.evaluate(run), want, 'what became of it');
  });

module.exports = {
  'everyone pays the town 7 crystals every 7 days, and a newcomer’s first week is free': town(
    2,
    {
      before: [0, 0],
      day7: [1, 18],
      day14: [1, 7],
      day15: [1, 0],
      day21: [1, 7],
      day22: [1, 0],
    },
    () => {
      // Exactly one bill in every purse: nothing of it goes on supper, so what leaves is tax.
      const all = allC().slice(),
        paid = () => all.filter(c => !purse(c)).length / all.length,
        out = {};
      tx.purses(7);
      tx.live(6.9 * 24);
      out.before = [paid(), townMoney()];
      tx.live(24);
      out.day7 = [paid(), townMoney()]; // half of 35: the rest is the portal's (js/money.js)
      summonOne();
      const c = S.bench[S.bench.length - 1];
      tx.purses(7);
      tx.live(6.9 * 24);
      out.day14 = [paid(), purse(c)];
      tx.live(24);
      out.day15 = [paid(), purse(c)];
      tx.purses(7);
      tx.live(6.1 * 24);
      out.day21 = [paid(), purse(c)];
      tx.live(24);
      out.day22 = [paid(), purse(c)];
      return out;
    },
  ),
  'in every older save the first bill comes 7 days after the upgrade, and only then': () =>
    withGame({ seed: 'old' }, async game => {
      for (const f of fs.readdirSync(SAVES).filter(f => f.endsWith('.json'))) {
        const r = await game.evaluate(
          ([raw, helpers]) => {
            localStorage.removeItem('skyhold-good');
            localStorage.setItem('skyhold', raw);
            setS(load());
            finishLoad();
            const before = allC().filter(c => c.tax).length;
            (0, eval)('(' + helpers + ')')();
            const n = allC().length,
              days = new Set(allC().map(c => Math.round((c.tax.at - worldNow()) / tx.DAY)));
            tx.live(5.8 * 24);
            const early = tx.asked().length;
            tx.live(10);
            const home = allC().filter(c => !isOut(c.name)).length;
            return [before, [...days], early, tx.asked().length - home, allC().length - n];
          },
          [fs.readFileSync(path.join(SAVES, f), 'utf8'), helpers.toString()],
        );
        eq(r, [0, [7], 0, 0, 0], f);
      }
    }),
  'a champion who is short is marked three days before, with what is missing': town(
    1,
    { early: null, short4: [4, 3], short2: [2, 3], enough: null, need: [0, 1] },
    () => {
      const c = S.bench[0],
        mark = () => {
          const m = taxMark(c);
          return m && [m.need, Math.round(m.left / tx.DAY)];
        },
        out = {};
      resident(c).coin = 3;
      tx.until(c, 3.1);
      out.early = mark();
      tx.live(4);
      out.short4 = mark();
      earn(c, 2);
      out.short2 = mark();
      earn(c, 2);
      out.enough = mark();
      out.need = [taxNeed(c), taxNeed(c, 1)]; // (the second if they bought something for 1)
      return out;
    },
  ),
  'nobody spends their tax on supper or furniture': town(1, [[7, 7, 3], 0], () => {
    const some = S.champs.slice();
    some.forEach((c, i) => (resident(c).coin = [9, 7, 3][i]));
    tx.live(5 * 24);
    return [some.map(purse), some.filter(c => resident(c).room).length];
  }),
  'a day before, one question about everyone short whose bill falls on that day': town(
    2,
    { early: '.....', dayBefore: 'ab..e', answered: '.....', later: '..c..' },
    () => {
      const [a, b, c, d] = allC(),
        is = () => [...'abcde'].map((l, i) => (taxAsk().includes(allC()[i]) ? l : '.')).join('');
      // Bills at 9 in the morning; b's at 7 that evening, c's at 5 the next morning. d has enough.
      b.tax.at += 10 * tx.HOUR;
      c.tax.at += 20 * tx.HOUR;
      resident(d).coin = 7;
      const out = {};
      tx.until(a, 1.1);
      out.early = is();
      tx.live(3);
      out.dayBefore = is();
      taxTold(allC()); // (c was not in the question, so this is no answer about c)
      out.answered = is();
      tx.until(c, 1);
      out.later = is();
      return out;
    },
  ),
  'on the day whoever cannot pay dies as anyone does, and it is saved at once': town(
    5,
    {
      asked: 4,
      before: 0,
      after: 4,
      left: 4,
      fallen: ['mate', 'guard', 'cook', 'smith'].map(n => [n, 1, 0]),
      hall: ['mate', 'guard', 'cook', 'smith'],
      told: ['mate', 'guard', 'cook', 'smith'],
      jobs: [[], [], [null], []],
      widow: [undefined, undefined],
      grief: 'guard',
      gear: true,
      heir: 'smith',
      reloaded: [4, 4, 4],
    },
    () => {
      const [, mate, , guard, cook, smith, , friend] = allC(),
        dead = { mate, guard, cook, smith },
        who = n => Object.keys(dead).find(k => dead[k].name === n),
        gone = () => Object.values(dead).filter(c => !allC().includes(c)).length,
        out = {};
      S.plots[0] = { k: 'smithy', l: 1, hp: 100, w: [smith.name] };
      S.def.guards = [{ n: guard.name, pat: false }];
      S.lodge.chefs = [cook.name];
      S.lodge.rooms[0] = mate.name;
      Object.assign(resident(mate), { partner: friend.name, married: true });
      Object.assign(resident(friend), { partner: mate.name, married: true });
      relAdd(friend.name, guard.name, 70);
      smith.eq.main.saga = { bearers: [smith.name], victories: 0 };
      const gear = Object.values(dead).map(c => c.eq.main);
      tx.purses(100);
      // One crystal short, and too ill to earn it.
      for (const c of Object.values(dead)) Object.assign(resident(c), { coin: 6, illUntil: 1e15 });
      // The answer comes a few hours into the last day, so that the day is over as much later.
      tx.until(mate, 0.9);
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      const told = worldNow();
      while (worldNow() - told < tx.DAY - tx.HOUR / 10) tx.turn();
      out.before = gone();
      while (worldNow() - told < tx.DAY + tx.HOUR) tx.turn();
      out.after = gone();
      out.left = allC().length;
      out.fallen = S.fallen.map(f => [who(f.n), f.tax, f.L]);
      out.hall = S.journal.honors.map(h => who(h.name));
      out.told = S.taxGone.map(who);
      out.jobs = [S.plots[0].w, S.def.guards, S.lodge.chefs, S.lodge.rooms.filter(Boolean)];
      out.widow = [friend.life.partner, friend.life.married];
      out.grief = who(friend.grief.n);
      out.gear = gear.every(it => S.stash.includes(it));
      out.heir = who(smith.eq.main.saga.heir);
      // The game stops at that very moment and opens again: they are gone all the same.
      tx.reopen(0, true);
      out.reloaded = [allC().length, S.fallen.length, S.taxGone.length];
      return out;
    },
  ),
  'nobody dies of a question that was not answered, however long it stands': town(
    1,
    { month: [4, 4], battle: 4, answered: 4, over: 1, paid: [0, 1] },
    () => {
      const c = S.bench[0],
        out = {};
      tx.live(30 * 24);
      out.month = [allC().length, taxAsk().length];
      tx.battle(60);
      out.battle = allC().length;
      // Answered at last, 25 days late: they have a full day, and owe the first bill first.
      taxTold(taxAsk());
      tx.live(23.8);
      out.answered = allC().length;
      earn(c, 7);
      tx.live(2);
      out.over = allC().length;
      out.paid = [purse(c), tx.week(c)];
      return out;
    },
  ),
  'the town pays what is missing, once, and only when asked and able': town(
    1,
    {
      early: false,
      needsNone: false,
      // 4 of the town's crystals are gone; of a's own 3 the town gets 2 and the portal 1.
      helped: [true, 48, 1, 0, 1],
      again: [false, 48],
      tooPoor: [false, 6, true],
      late: [true, 0, 1, undefined],
      end: [1, 1, 1, 1, 4],
    },
    () => {
      const [a, b, c, d] = allC(),
        out = {};
      resident(a).coin = 3;
      resident(b).coin = resident(d).coin = 7;
      S.manaCrystals = 50;
      tx.until(a, 2);
      out.early = taxHelp(a);
      tx.until(a, 0.95);
      out.needsNone = taxHelp(b);
      out.helped = [taxHelp(a), townMoney(), portal().held, purse(a), tx.week(a)];
      out.again = [taxHelp(a), townMoney()];
      // c was left to earn it, and is helped after all.
      taxTold(taxAsk());
      S.manaCrystals = 6;
      out.tooPoor = [taxHelp(c), townMoney(), c.tax.told > 0];
      S.manaCrystals = 7;
      tx.live(12);
      out.late = [taxHelp(c), townMoney(), tx.week(c), c.tax.told];
      tx.live(3 * 24);
      out.end = [...allC().map(tx.week), allC().length];
      return out;
    },
  ),
  'whoever finds work in time pays, and a day’s work earns what the question says': town(
    3,
    { wage: true, asked: 2, worked: [true, 0], idle: false },
    () => {
      const [, , , guard, idle] = allC(),
        work = () => (S.def.guards = [{ n: guard.name, pat: false }]),
        out = {};
      work();
      tx.live(24);
      out.wage = purse(guard) === TAX.wage;
      S.def.guards = [];
      allC().forEach(c => (resident(c).coin = c === guard || c === idle ? 3 : 7));
      tx.until(guard, 1);
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      work();
      tx.live(26);
      out.worked = [allC().includes(guard), purse(guard)];
      out.idle = allC().includes(idle);
      return out;
    },
  ),
  // The town lives at most the last three days of a long battle (hapTick in js/lodge.js), so the
  // day can be over before it has lived one hour of it, and paid one wage.
  'after a battle of days nobody dies before the town has lived a day, and its wages count': town(
    3,
    { guard: [true, 1], idle: false },
    () => {
      const [, , , guard, idle] = allC();
      S.def.guards = [{ n: guard.name, pat: false }];
      tx.until(guard, 1);
      allC().forEach(c => (resident(c).coin = c === guard ? 3 : c === idle ? 6 : 7));
      taxTold(taxAsk());
      tx.battle(100);
      return { guard: [allC().includes(guard), tx.week(guard)], idle: allC().includes(idle) };
    },
  ),
  'in a battle no time is up: the question waits until the town has caught up': town(
    1,
    { fighting: [0, 4], after: [4, 4, true], secondBattle: 4, over: 0 },
    () => {
      const c = S.bench[0],
        out = {};
      tx.until(c, 1.5);
      // The day itself goes by in a battle.
      RUN.busy = true;
      for (let k = 0; k < 5 * 60; k++) tx.turn();
      out.fighting = [taxAsk().length, allC().length];
      RUN.busy = false;
      tx.turn();
      out.after = [taxAsk().length, allC().length, c.tax.at < worldNow()];
      taxTold(taxAsk());
      tx.battle(23);
      RUN.busy = true;
      for (let k = 1; k < 50; k++) taxHour(worldNow() + k * tx.HOUR); // (should it ever run in one)
      RUN.busy = false;
      out.secondBattle = allC().length;
      tx.live(2.2);
      out.over = allC().length;
      return out;
    },
  ),
  'nobody is taxed or lost out in the Mist: they owe it at home, with a day to find it': town(
    1,
    {
      asked: 2,
      away: [4, 7, null, 0],
      stillAway: [4, 7, 0],
      share: [2, 9],
      home: [2, 1],
      again: true,
      dayLater: true,
      over: [false, [0, 1]],
    },
    () => {
      const [a, b, c] = S.champs.map(c => c.name),
        is = name => tx.by(name),
        out = {};
      S.bench[0].tax.at += 30 * tx.DAY;
      resident(is(b)).coin = 7;
      // Told before they left: that day neither goes on out there nor counts at home.
      tx.until(is(a), 0.8);
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      tx.live(10);
      tx.out();
      tx.live(3 * 24);
      out.away = [allC().length, purse(is(b)), taxMark(is(a)), taxAsk().length];
      tx.reopen(5e6);
      tx.live(4 * 24);
      out.stillAway = [allC().length, purse(is(b)), tx.week(is(a))];
      // c dies out there; the others bring home 12 crystals, a share of 2 each.
      tx.home(12, [c]);
      out.share = [purse(is(a)), purse(is(b))];
      tx.live(1);
      out.home = [purse(is(b)), tx.week(is(b))];
      earn(is(b), 5); // (enough for b's next bill, which is near by now)
      out.again = tx.asked().join() === a;
      taxTold(taxAsk());
      tx.live(23);
      out.dayLater = !!is(a);
      tx.live(3);
      out.over = [!!is(a), S.fallen.map(f => f.tax || 0)];
      return out;
    },
  ),
  'a bill that comes due on an expedition waits too, but going on one is no way out': town(
    3,
    { due2: [true, 'asked again', true, false], due20: [true, 'still told', true, false] },
    () => {
      const out = {};
      for (const due of [2, 20]) {
        const c = S.bench[0],
          steps = [];
        while (!(wildNow().open && wildNow().left > 2.7 * tx.HOUR)) tx.turn();
        tx.purses(7);
        resident(c).coin = 0;
        c.tax = { at: worldNow() + due * tx.HOUR };
        taxTold(taxAsk());
        sendExp([c.name], 0);
        steps.push(isOut(c.name));
        tx.live(3.2);
        steps.push(taxAsk().includes(c) ? 'asked again' : c.tax.told ? 'still told' : '');
        taxTold(taxAsk());
        tx.live(18);
        steps.push(allC().includes(c));
        tx.live(7);
        steps.push(allC().includes(c));
        out['due' + due] = steps;
      }
      return out;
    },
  ),
  'closing the game, or its device’s clock, neither hurries the day nor puts it off': town(
    1,
    {
      unanswered: [true, undefined],
      answered: [true, 0],
      jumps: [true, 0, true],
      over: [false, true],
      still: [0, true],
    },
    () => {
      const YEAR = 365 * 864e5,
        name = S.bench[0].name,
        c = () => tx.by(name),
        out = {};
      tx.until(c(), 1);
      // Closed for a year with the question on the screen: it stands there again.
      tx.reopen(YEAR);
      out.unanswered = [tx.asked().includes(name), c().tax.told];
      taxTold(taxAsk());
      const told = c().tax.told;
      // The answer is kept at once, also when the game stops there and then.
      tx.reopen(1000, true);
      out.answered = [c().tax.told === told, taxAsk().length];
      // A year ahead, two years back, again and again: only what is played counts.
      for (let k = 0; k < 20; k++) {
        tx.live(1);
        tx.device(k % 2 ? YEAR : -2 * YEAR);
        tx.reopen(k % 3 ? 0 : YEAR, k % 5 === 0);
      }
      const hours = () => (worldNow() - told) / tx.HOUR;
      out.jumps = [!!c(), tx.week(c()), hours() < 24];
      while (c() && hours() < 40) tx.turn();
      out.over = [!!c(), hours() >= 24 && hours() < 25.3];
      tx.reopen(0, true);
      tx.reopen(YEAR);
      out.still = [allC().length, S.fallen.length === 4];
      return out;
    },
  ),
  'opening the game again never bills anyone twice, or gives a bill back': town(
    1,
    { purses: [7, 7, 7, 7], weeks: [1, 1, 1, 1] },
    () => {
      tx.until(S.bench[0], 0.02);
      tx.purses(14);
      for (let k = 0; k < 12; k++) {
        tx.live(0.4);
        tx.reopen(k * 1e7, k % 2 === 0);
      }
      return { purses: allC().map(purse), weeks: allC().map(tx.week) };
    },
  ),
  'many hours at once come to the same as hour by hour': async () => {
    const ends = [];
    for (const how of ['live', 'battle'])
      await withGame({ seed: 'hours' }, async game => {
        await game.found(5);
        await game.evaluate(helpers);
        const end = await game.evaluate(how => {
          const all = allC().slice();
          S.def.guards = S.bench.slice(0, 2).map(c => ({ n: c.name, pat: false }));
          all.forEach((c, i) => (resident(c).coin = i));
          tx.until(all[0], 1);
          taxTold(taxAsk());
          // Past the day, in one go or not.
          tx[how](65);
          return all.map(c => [allC().includes(c), purse(c), tx.week(c)]);
        }, how);
        ends.push(end);
      });
    eq(ends[1], ends[0], 'who lives, their purse and the weeks they paid');
    eq([...new Set(ends[0].map(x => x[0]))].length, 2, 'some lived and some did not');
  },
};
