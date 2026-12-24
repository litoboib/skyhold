// What waits after the opening (js/opening.js), measured with nobody steering. It changes nothing.
//   node scripts/openingjourney.js goblins [games]   the goblin town: each main character (4★) with
//                                                    every two of the other four (1★)
//   node scripts/openingjourney.js mist [trips] [from]   their first trip into the Mist, the same
//                                                    way (from: go on with trip number `from`)
//   node scripts/openingjourney.js days [towns]      the first 33 days with five champions, and three
// "Nobody steering": the party fights by itself; in the Mist it goes by its own mind (js/tripmind.js). A player who moves the leader out of
// red circles and chooses the fights does better.
/* global tx */
const os = require('os'),
  { withGame } = require('../tests/rules/lib'),
  { clock } = require('../tests/rules/days');
const [mode = 'goblins', many, from = '0'] = process.argv.slice(2),
  NAMES = ['tank', 'healer', 'Assassin', 'Archer', 'Mage'];

// Main character and companions, by their place in NAMES: with a tank and a healer where they can
// be had, then without the one or the other.
const LIKELY = new Set(
  ['012', '014', '023', '102', '104', '134', '201', '213', '203', '301', '312', '302'].concat([
    ...['401', '412', '402'],
  ]),
);
// Inside the game: a new town after the street, main character i with companions a and b. Their
// weapon is in hand, and it is the first morning.
const JOURNEY = `([mode, i, a, b, n]) => {
  const out = [];
  // (For the goblin town only: with this flag a party marches from camp to camp, and out in the Mist
  // it would never rest or turn back as a party left to itself does, js/tripmind.js.)
  window.skyAuto = mode === 'goblins';
  for (let k = 0; k < n; k++) {
    setS(fresh());
    RUN.busy = false;
    openingStep();
    openingChoose();
    openingTake(i);
    openingOn(true);
    const kind = c => c.cls || c.role, want = [a, b],
      two = S.bench.filter(c => want.includes(kind(c))).map(c => c.name),
      hero = S.heroName;
    let won, r;
    if (mode === 'goblins') {
      openingSetOut(two);
      r = R;
      for (let s = 0; s < 36000 && !R.over; s++) raidStep(0.05);
      won = R.won;
    } else {
      const all = allC();
      S.champs = all.filter(c => c.name === hero || two.includes(c.name));
      S.bench = all.filter(c => !S.champs.includes(c));
      S.res.food = S.res.wood = 200;
      delete S.opening;
      startDungeon(1, {});
      r = R;
      if (!r) throw new Error('the trip did not start');
      // As tripRun (js/trip.js) does it: asleep, several steps go by in the time of one.
      tripLeave();
      window.out = { r, hero };
      return null;
    }
    out.push({
      won: !!won, secs: r.t,
      hero: r.units.some(u => u.name === hero && u.dead),
      mates: r.units.filter(u => u.name !== hero && u.dead).length,
    });
    raidForget();
    RUN.busy = false;
  }
  return out;
}`;

// A stretch of the trip begun above; gives what became of it once it is over. (In stretches: the
// tests' own limit on how long one may take is meant for a rule that never ends.)
const FURTHER = `() => {
  const { r, hero } = window.out;
  withBattle(trip(), () => {
    for (let s = 0; s < 30000 && !r.over; s++) raidStep(TRIP.step);
  });
  return r.over && {
    won: !!r.won, crystals: r.won ? r.mist.crystals : 0, days: r.t / r.mist.hour / 24, secs: r.t,
    hero: r.units.some(u => u.name === hero && u.dead),
    mates: r.units.filter(u => u.name !== hero && u.dead).length,
  };
}`;

// The town's first 33 days, as an ordinary player might: the goblin town won once a day while the
// party is home, a trip of seven days as soon as three have rested, work for whoever is home, a farm and
// more buildings as they can be paid, and help with the tax for whoever is short. Fights and
// trips are not fought here: they end well and bring what the measured ones bring.
function month([five, DAYS, crystals]) {
  SUMMON.least = 1500; // (tests/rules/days.js had put it out of reach)
  const { DAY } = tx,
    start = worldNow(),
    today = () => Math.floor((worldNow() - start) / DAY),
    log = { trips: 0, stable: 0, nights: 0, jailed: 0, helped: 0, came: 0, built: 0, hungry: 0 },
    first = allC().map(c => c.name),
    known = new Set(first),
    wish = ['farm', 'watch', 'garden', 'apoth', 'smithy', 'quarry'];
  let last = -1,
    out = 0,
    low = Infinity,
    firstTrip = -1;
  const work = () => {
    for (const c of jobEligible()) {
      const p = S.plots.find(p => p && JOB[p.k] && p.k !== 'tower' && p.w.length < slots(p));
      if (p) p.w.push(c.name);
      else if (S.def.guards.length < gSlots()) S.def.guards.push({ n: c.name, pat: true });
      lodgeFix();
      defFix();
      jobFix();
    }
  };
  const day = () => {
    if (!S.trip) {
      // The goblin town, won: what dungeonFinish (js/raid.js) pays, and the clock of the next break.
      townGain(winPays(1));
      S.dayWins = { day: dayId(), n: 1 };
      S.res.wood += 13 * RAID.lootWin;
      S.res.stone += 6 * RAID.lootWin;
      S.clearedAt = worldNow();
      const free = allC().filter(c => !restLeft(c) && !c.jail);
      if (today() > 0 && free.length >= 3 && S.res.food >= 21) {
        const all = allC();
        S.champs = [...free.filter(c => c.hero), ...free.filter(c => !c.hero)].slice(0, 3);
        S.bench = all.filter(c => !S.champs.includes(c));
        leaveJobs(S.champs.map(c => c.name));
        startDungeon(1, { fed: Math.min(7, Math.floor(S.res.food / 3 / TRIP.ration)) });
        if (R) {
          tripLeave();
          out = worldNow();
          log.trips++;
          if (firstTrip < 0) firstTrip = today();
        }
      }
    }
    for (const k of wish)
      if (
        !S.plots.some(p => p?.k === k) &&
        S.plots.includes(null) &&
        !bldLocked(k) &&
        spend(bcost(k, 0))
      ) {
        S.plots[S.plots.indexOf(null)] = { k, l: 1, hp: 100, w: [] };
        log.built++;
      }
    calcB();
    work();
    for (const c of allC())
      if (c.tax && c.tax.at - worldNow() < 2 * DAY && taxNeed(c) && canHelp(c)) {
        taxHelp(c);
        log.helped++;
      }
    log.nights += allC().length;
    log.stable += allC().filter(c => c.life?.stable?.nights).length;
    log.hungry += +(S.res.food < 1);
    low = Math.min(low, townMoney());
  };
  while (worldNow() - start < DAYS * DAY) {
    tx.turn();
    if (S.trip && worldNow() - out > 7 * DAY) tx.home(crystals);
    for (const c of allC()) if (!known.has(c.name)) (known.add(c.name), log.came++);
    if (today() !== last) {
      last = today();
      day();
    }
  }
  const all = allC();
  return {
    ...log,
    firstTrip,
    crystals: townMoney(),
    food: S.res.food,
    champions: all.length,
    price: portalPrice(),
    left: first.filter(n => all.some(c => c.name === n)).length,
    jailed: all.filter(c => c.jail).length,
    owing: all.filter(c => c.owes).length,
    purses: all.map(c => purse(c)).join(' '),
    stable: Math.round((100 * log.stable) / log.nights) + '%',
  };
}

// Runs jobs, as many at a time as the machine has cores but one.
async function pool(jobs, run) {
  const out = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, os.cpus().length - (mode === 'mist' ? 2 : 1)) }, async () => {
      while (next < jobs.length) {
        const i = next++;
        out[i] = await run(jobs[i]);
      }
    }),
  );
  return out;
}

(async () => {
  if (mode === 'days') {
    const jobs = [];
    for (const five of [true, false])
      for (const crystals of [3700, 1800])
        for (let k = 0; k < +(many || 3); k++) jobs.push({ five, crystals, k });
    const rows = await pool(jobs, async ({ five, crystals, k }) => {
      let r;
      await withGame({ seed: 'month' + k }, async game => {
        if (five)
          await game.evaluate(() => {
            openingStep();
            openingChoose();
            openingTake(0);
            openingOn(true);
            openingEnd();
          });
        else await game.found(0);
        await game.evaluate(clock);
        r = await game.evaluate(month, [five, 33, crystals]);
      });
      return { start: five ? 5 : 3, brings: crystals, ...r };
    });
    return console.table(rows);
  }
  const n = +(many || (mode === 'mist' ? 8 : 20)),
    cases = [];
  for (let i = 0; i < 5; i++)
    for (let a = 0; a < 5; a++)
      for (let b = a + 1; b < 5; b++) if (a !== i && b !== i) cases.push([i, a, b]);
  // (A trip takes a while: only the pairs a player is likely to take, each trip a game of its own.)
  const mist = mode === 'mist',
    those = mist ? cases.filter(c => LIKELY.has(c.join(''))) : cases,
    jobs = mist
      ? Array.from({ length: n }, (_, k) => those.map(c => [...c, +from + k])).flat()
      : those.map(c => [...c, 0]),
    found = new Map(those.map(c => [c.join(''), /** @type {any[]} */ ([])]));
  await pool(jobs, async ([i, a, b, k]) => {
    await withGame({ seed: [mode, i, a, b, k].join('-') }, async game => {
      let r = await game.evaluate(JOURNEY, [mode, i, NAMES[a], NAMES[b], mist ? 1 : n]);
      if (mist) for (r = [null]; !r[0];) r = [await game.evaluate(FURTHER)];
      found.get([i, a, b].join('')).push(...r);
      if (mist) console.log(NAMES[i], '+', NAMES[a], NAMES[b], JSON.stringify(r[0]));
    });
  });
  console.table(
    those.map(([i, a, b]) => {
      const r = found.get([i, a, b].join('')),
        sum = f => r.reduce((x, y) => x + +f(y), 0),
        home = r.filter(x => x.won);
      return {
        main: NAMES[i],
        with: NAMES[a] + ' + ' + NAMES[b],
        won: `${home.length}/${r.length}`,
        'all alive': sum(x => x.won && !x.hero && !x.mates),
        'main died': sum(x => x.hero),
        'companions lost': sum(x => x.mates),
        'nobody left': sum(x => x.hero && x.mates === 2),
        ...(mist
          ? { crystals: Math.round(sum(x => x.crystals) / (home.length || 1)) }
          : { secs: Math.round(sum(x => x.secs) / r.length) }),
      };
    }),
  );
})();
