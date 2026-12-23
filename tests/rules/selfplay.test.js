// A town that plays itself for 110 days: three taxes, a whole term in jail and the debt after it (docs/proposals/
// ECONOMY.md: "must lose nobody who had steady work"). TOWN_SEEDS=20 plays that many towns, and
// TOWN=1 prints what became of each. It fights nothing deeper than the goblin town: its trips are
// real ones that end with what a first trip brings, and nobody is hurt.
/* global tx */
const { withGame, eq, ok } = require('./lib');
const { clock } = require('./days');

// The player: everyone has work but the two named idle; every second week (from a day the dice
// choose) three who have rested go out for seven days; what the town has it builds with. Nobody is ever
// helped with their tax, but the first of the idle, ten days into their term. The second serves the
// whole month, and then finds work.
function play([trips, DAYS]) {
  SUMMON.least = 1500; // (newcomers may come here: js/champions.js)
  const { DAY } = tx,
    [first, second] = S.bench.slice(-2).map(c => c.name),
    idle = [first, second],
    log = Object.fromEntries(idle.map(n => [n, {}])),
    did = { marked: 0, asked: 0, jailed: 0, trips: 0, came: 0, stable: 0, idle: 0, gone: [] },
    start = worldNow(),
    today = () => Math.floor((worldNow() - start) / DAY),
    names = new Set(allC().map(c => c.name)),
    bills = new Map(),
    left = []; // what those with steady work had left once they had paid
  // Everyone came at another hour of the first day, and so has their bill at another hour.
  for (const c of allC()) if (!idle.includes(c.name)) c.tax.at -= Math.floor(rand() * 24) * tx.HOUR;
  const leave = 1 + Math.floor(rand() * 13);
  const once = (n, what) => (log[n][what] ??= today());
  const spot = () => S.plots.find(p => p && JOB[p.k] && p.k !== 'tower' && p.w.length < slots(p));
  const work = () => {
    for (const c of jobEligible()) {
      if (idle.includes(c.name)) continue;
      if (S.lodge.chefs.includes(null)) {
        // (A cook sleeps in the kitchen: js/lodgeview.js.)
        S.lodge.rooms = S.lodge.rooms.map(n => (n === c.name ? null : n));
        S.lodge.chefs[S.lodge.chefs.indexOf(null)] = c.name;
      } else if (spot()) spot().w.push(c.name);
      else if (S.def.guards.length < gSlots()) S.def.guards.push({ n: c.name, pat: true });
      lodgeFix();
      defFix();
      jobFix();
    }
    did.idle += allC().filter(
      c => !idle.includes(c.name) && !isOut(c.name) && !hasJob(c.name),
    ).length;
  };
  const build = () => {
    const i = S.plots.indexOf(null);
    if (i >= 0)
      S.plots[i] = { k: ['farm', 'apoth', 'smithy', 'watch'][i % 4], l: 1, hp: 100, w: [] };
    if (S.lodge.lv < 2 && allC().length > 5) S.lodge.lv++;
    S.res.food = 5000;
    calcB();
  };
  let out = 0;
  const trio = () => {
    const free = allC().filter(c => !isOut(c.name) && !idle.includes(c.name) && !restLeft(c));
    if (free.length < 3) return false;
    const all = allC();
    S.champs = free.slice(-3);
    S.bench = all.filter(c => !S.champs.includes(c));
    return true;
  };
  const day = () => {
    build();
    if (trips && !S.trip && today() % 14 === leave && trio()) {
      tx.out();
      out = worldNow();
      did.trips += +!!S.trip;
    }
    work();
  };
  let last = -1;
  while (worldNow() - start < DAYS * DAY) {
    tx.turn();
    if (S.trip && worldNow() - out > 7 * DAY) tx.home(3750);
    if (today() !== last) {
      last = today();
      day();
    }
    for (const c of allC()) {
      const mine = idle.includes(c.name);
      if (!names.has(c.name)) did.came++;
      names.add(c.name);
      if (c.life?.stable && !mine) did.stable++;
      if (!mine && c.tax && c.tax.at === bills.get(c.name) + 30 * DAY) left.push(purse(c));
      bills.set(c.name, c.tax?.at);
      if (taxMark(c)) mine ? once(c.name, 'marked') : did.marked++;
      if (c.jail) mine ? once(c.name, 'jailed') : did.jailed++;
    }
    for (const c of taxAsk())
      if (idle.includes(c.name)) once(c.name, 'asked');
      else did.asked++;
    if (taxAsk().length) taxTold(taxAsk());
    const c = tx.by(first);
    if (c?.jail && today() - log[first].jailed >= 10) {
      S.manaCrystals = Math.max(townMoney(), c.jail.debt);
      debtPay(c);
      once(first, 'freed');
      idle.splice(0, 1); // (and has work from now on)
      work();
    }
    const late = tx.by(second);
    if (late?.owes && idle.includes(second)) {
      Object.assign(log[second], { released: today(), owed: late.owes });
      idle.splice(idle.indexOf(second), 1);
      work();
    } else if (log[second].released && !late.owes) once(second, 'cleared');
  }
  tx.reopen(1e9);
  for (const n of names) if (!tx.by(n)) did.gone.push(n);
  return {
    first: log[first],
    second: log[second],
    ...did,
    left: left.sort((a, b) => a - b),
    living: allC().length,
    fallen: S.fallen?.length ?? 0,
  };
}

const town = trips => async () => {
  for (let i = 1; i <= (+process.env.TOWN_SEEDS || 1); i++)
    await withGame({ seed: 'town' + i }, async game => {
      await game.found(4);
      await game.evaluate(clock);
      const { first, second, ...all } = await game.evaluate(play, [
        trips,
        +process.env.TOWN_DAYS || 110,
      ]);
      if (process.env.TOWN) console.log(`    town ${i}:`, JSON.stringify({ ...all, second }));
      eq([all.jailed, all.gone, all.fallen], [0, [], 0], 'jailed, gone and fallen');
      eq([all.idle, all.asked], [0, 0], 'days without work, and questions about those who have it');
      // One who never works: marked, asked about, jailed, and free again once the town pays.
      eq(first, { marked: 23, asked: 29, jailed: 30, freed: 40 }, 'the first idle one');
      // Nobody pays for the other: out after 30 days, and 34 days of work pay the whole 1,000.
      const { cleared, ...before } = second;
      eq(
        before,
        { marked: 23, asked: 29, jailed: 30, released: 60, owed: 1000 },
        'the second idle one',
      );
      ok(cleared >= 93 && (trips || cleared <= 95), 'their debt was paid on day ' + cleared);
      ok(
        all.came > 0 && all.trips > 0 === trips,
        'newcomers and trips: ' + JSON.stringify({ ...all, second }),
      );
    });
};

module.exports = {
  'a town that works for 110 days loses nobody and jails only the idle': town(false),
  'a town that works and goes on trips for 110 days loses nobody and jails only the idle':
    town(true),
};
