// Plays seeded towns for 90 days and reports each month of town life: what comes in and goes out,
// who works, sleeps badly or lands in jail, how moods go, and on which day things were built.
// docs/proposals/TOWN_NEXT.md was measured with it.
// Usage: node scripts/townlife.js              every kind of player, 2 towns each
//        node scripts/townlife.js 6 S5         6 towns each of the cases whose name starts with S5
//
// What is simplified: the goblin town is won once a day and nobody is hurt, a trip brings
// what a first trip brought on average (docs/proposals/TRIPS_NEXT.md) and nobody dies, a dungeon
// break is counted and not fought, and nobody buys skins or furniture. So it shows a town that
// goes well. It never enters a level deeper than the goblin town.
//
// The cases that begin with R are real for 40 days: every goblin town, trip and dungeon break is
// fought by the party itself, and whoever dies is dead. They also tell what the town waited for each day.
// Only the breaks are kinder than a player's: they come every five days, but from level 1.
/* global tx */
const { openGame } = require('../tests/rules/lib'),
  { clock } = require('../tests/rules/days');

const DAYS = 90,
  CASES = {
    'A3 nobody acts, town of 3': { n: 0 },
    'A5 nobody acts, the five of the opening': { n: 2, five: true },
    'T5 town work only, five': { n: 2, five: true, act: true },
    'G5 town work and the goblin town, five': { n: 2, five: true, act: true, goblins: true },
    'L12 five, work from day 13': { n: 2, five: true, act: true, workFrom: 12 },
    'L14 five, work from day 15': { n: 2, five: true, act: true, workFrom: 14 },
    'L17 five, work from day 18': { n: 2, five: true, act: true, workFrom: 17 },
    'S3 everything, town of 3': { n: 0, act: true, trips: true, goblins: true },
    'S5 everything, five': { n: 2, five: true, act: true, trips: true, goblins: true },
    'R1 real, everything, town of 3': { n: 0, act: true, trips: true, goblins: true, real: true },
    'R2 real, no trips, town of 3': { n: 0, act: true, goblins: true, real: true },
    'R4 real, everything, the opening’s five': {
      ...{ n: 2, five: true, act: true, trips: true, goblins: true, real: true },
    },
    'R3 real, no work given, town of 3': { n: 0, goblins: true, trips: true, real: true },
  };

// Sent into the game: a simple, sensible player. Every morning they give everyone work, build
// what is next, sell what is left over, buy homes, help with the tax, and go out if they can.
async function play(o) {
  SUMMON.least = 1500; // (tests/rules/days.js had stopped newcomers)
  const { DAY } = tx,
    start = worldNow(),
    today = () => Math.floor((worldNow() - start) / DAY),
    WANTED = ['farm', 'garden', 'forge', 'barracks', 'apoth', 'quarry', 'smithy', 'watch'],
    WORK = ['farm', 'garden', 'quarry', 'smithy', 'apoth'],
    counts = 'asked jailed came news breaks stable home bed kitchen unfed act idle mood moodN',
    fresh = () => ({ in: {}, out: {}, ...Object.fromEntries(counts.split(' ').map(k => [k, 0])) }),
    rows = [],
    first = {},
    names = new Set(allC().map(c => c.name)),
    inside = new Set(),
    waits = {}, // days the town waited for something, by what
    met = { wins: 0, losses: 0, held: 0, broken: 0, dead: [], trips: [], same: [] };
  let row = fresh(),
    chosen = false, // whether today asked for more than selling and fighting as every day
    left = 0,
    lastNews = ledger().news[0];
  S.clearedAt = start;
  if (o.five)
    allC().forEach((c, i) => {
      const [role, cls] = [
        ['tank'],
        ['healer'],
        ['damage', 'Assassin'],
        ['damage', 'Archer'],
        ['damage', 'Mage'],
      ][i];
      for (const k of ['cls', 'heals', 'dskills']) delete c[k];
      Object.assign(c, { role, star: i ? 1 : 4 }, cls && { cls });
      addCls(c);
    });
  const once = what => (first[what] ??= today() + 1),
    has = k => S.plots.some(p => p?.k === k),
    money = () => townMoney() + portal().held,
    count = (way, what, n) => n && (row[way][what] = (row[way][what] || 0) + n);
  // Does something, and counts what it brought or cost (the portal's half included).
  const act = (what, fn) => {
    const before = money(),
      done = fn(),
      change = money() - before;
    count(change > 0 ? 'in' : 'out', what, Math.abs(change));
    if (done) row.act++;
    if (done && what !== 'market' && what !== 'food') chosen = true;
    return done;
  };
  // Buys what is missing of a price in wood and stone, if the town can pay for all of it.
  const gather = cost => {
    const miss = ['wood', 'stone'].map(r => [r, Math.ceil(Math.max(0, cost[r] - S.res[r]))]),
      total = miss.reduce((a, [r, n]) => a + (n ? buyCosts(r, n) : 0), cost.crystals || 0);
    if (townMoney() >= total) for (const [r, n] of miss) if (n) buy(r, n);
  };
  const tidy = () => {
    lodgeFix();
    defFix();
    jobFix();
  };
  const work = () => {
    if (today() < (o.workFrom || 0)) return;
    // With nobody free, a guard on patrol takes the work of a building that has nobody.
    for (const p of S.plots)
      if (p && WORK.includes(p.k) && !p.w.length && !jobEligible().length && S.def.guards.length)
        if (p.k === 'farm' || S.res.food > 60) {
          p.w.push(S.def.guards.shift().n);
          row.act++;
        }
    for (const c of jobEligible()) {
      chosen = true;
      const cooks = Math.ceil(allC().filter(x => !isHome(x)).length / 5),
        chefs = S.lodge.chefs,
        place = WORK.flatMap(k => S.plots.filter(p => p?.k === k)).find(
          p => p.w.length < Math.min(slots(p), p.k === 'farm' ? Math.ceil(allC().length / 4) : 1),
        );
      if (chefs.includes(null) && chefs.filter(Boolean).length < cooks) {
        S.lodge.rooms = S.lodge.rooms.map(n => (n === c.name ? null : n));
        chefs[chefs.indexOf(null)] = c.name;
      } else if (place) place.w.push(c.name);
      else if (S.def.guards.length < gSlots()) S.def.guards.push({ n: c.name, pat: true });
      else row.idle++;
      row.act++;
      tidy();
    }
  };
  const build = () => {
    const next = WANTED.find(k => !has(k)),
      raise = S.plots
        .filter(p => p && ['forge', 'barracks', 'farm', 'smithy'].includes(p.k) && p.l < 5)
        .sort((a, b) => a.l - b.l)[0];
    if (next)
      act('building', () => {
        gather(bcost(next, 0));
        if (!spend(bcost(next, 0))) return false;
        S.plots[S.plots.indexOf(null)] = { k: next, l: 1, hp: 100, w: [] };
        once(has(WANTED.at(-1)) ? 'all 8 lots' : 'the ' + next);
        return true;
      });
    else if (raise && S.tripsHome)
      act('building', () => {
        if (!spend(bcost(raise.k, raise.l))) return false;
        raise.hp += 40;
        once('the first at level ' + ++raise.l);
        return true;
      });
    calcB();
  };
  const trade = () => {
    if (S.res.food < 30) act('food', () => buy('food', Math.min(40, Math.floor(townMoney() / 3))));
    const done = WANTED.every(has),
      keep = { food: 350, herbs: 12, wood: done ? 150 : 1e9, stone: done ? 120 : 1e9 };
    for (const k in keep) {
      const n = Math.floor(S.res[k] - keep[k]);
      if (n >= (k === 'food' ? 60 : 6))
        act('market', () => sell(k, Math.min(n, k === 'food' ? 100 : 8)));
    }
  };
  const house = () => {
    const next = lodgeCost(S.lodge.lv + 1);
    if (S.lodge.lv < 5 && freeBeds() <= 0 && (S.tripsHome || 0) >= lodgeTrips(S.lodge.lv + 1))
      act('the inn', () => {
        gather(next);
        return lodgeRaise();
      });
    const i = S.quarter?.homes.findIndex(h => !h) ?? -1,
      who = homeSeekers()[0];
    if (i >= 0 && who && townMoney() >= HOMES.price + 400)
      act('homes', () => {
        once('home ' + (i + 1));
        return giveHome(i, who[0]);
      });
    for (const c of allC())
      if (c.jail && townMoney() >= debt(c) + 200) act('jail', () => debtPay(c));
  };
  const setOut = () => {
    const free = allC().filter(c => !isOut(c.name) && !restLeft(c) && !fearful(c));
    if (S.trip || S.res.food < 21 || today() < 3 || free.length < 3) return;
    const lead = ['tank', 'healer'].map(r => free.find(c => c.role === r)).filter(Boolean),
      team = [...new Set([...lead, ...free])].slice(0, 3),
      { food, wood } = S.res,
      all = allC();
    S.champs = team;
    S.bench = all.filter(c => !team.includes(c));
    // (The switch for battles that fight themselves would send the party straight at everything.)
    window.skyAuto = false;
    startDungeon(1, o.real ? { fed: 7, kits: wood > 20 ? 2 : 0 } : { food: 0 });
    tripLeave();
    if (o.real) {
      left = worldNow();
      row.act++;
      chosen = true;
      once('the first trip');
      return work();
    }
    Object.assign(S.res, { food: food - 21, wood });
    left = worldNow();
    row.act++;
    once('the first trip');
    work();
  };
  // The battle on screen, fought to its end by the party itself. The town waits as long as it took.
  const fought = async (what = 'breaks') => {
    const before = money();
    const { t: long } = await (async () => {
      while (!R.over) {
        raidStep(0.05);
        if (RUN.hold) await new Promise(yes => setTimeout(yes)); // (a death is being written down)
      }
      return R;
    })();
    const won = R.mode === 'defense' ? !R.breached : R.won;
    raidForget();
    count('in', what, money() - before);
    tx.battle((long * CLOCK.speed) / 3600);
    return won;
  };
  const liberate = async () => {
    const able = allC().filter(
        c => !isOut(c.name) && !fearful(c) && !(c.recoveringUntil > worldNow()),
      ),
      lead = ['tank', 'healer'].map(r => able.find(c => c.role === r)).filter(Boolean),
      team = [...new Set([...lead, ...able])].slice(0, 3),
      all = allC();
    if (team.length < 3) return wait('three who can fight');
    S.champs = team;
    S.bench = all.filter(c => !team.includes(c));
    window.skyAuto = true;
    const { clearedAt } = S,
      first = !met.wins;
    startDungeon(1);
    const won = await fought('goblin town');
    won ? met.wins++ : met.losses++;
    S.unlocked = 1; // (never deeper; only the first win puts the next break off)
    if (!first) S.clearedAt = clearedAt;
    if (won) once('the first win');
  };
  const wait = what => void (waits[what] = (waits[what] || 0) + 1);
  // What keeps the next building, trip and newcomer from coming.
  const waiting = () => {
    const next = WANTED.find(k => !has(k)),
      cost = next && bcost(next, 0);
    if (next && !bldLocked(next))
      for (const k in cost)
        if ((k === 'crystals' ? townMoney() : S.res[k]) < cost[k]) wait(k + ' for a building');
    if (allC().filter(c => !isOut(c.name) && !restLeft(c)).length < 3 && !S.trip)
      wait('rest before a trip');
    const p = portalWaits();
    if (p.crystals) wait('crystals for the portal');
    else if (p.bed) wait('a bed for a newcomer');
  };
  const goblins = () => {
    if (allC().filter(c => !isOut(c.name)).length < 3) return;
    tx.battle(2);
    act('goblin town', () => {
      townGain(winPays(1) + 60); // (the win, and its chests)
      S.dayWins = { day: dayId(), n: 1 };
      S.res.wood += 39;
      S.res.stone += 18;
      if (S.unlocked === 1) {
        S.unlocked = 2;
        S.clearedAt = worldNow();
      }
      return true;
    });
  };
  const day = async () => {
    if (o.act) for (const f of [work, build, trade, house]) f();
    if (o.trips) setOut();
    if (o.real) {
      waiting();
      if (!chosen) met.same.push(today() + 1);
      chosen = false;
    }
    if (o.goblins) o.real ? await liberate() : goblins();
  };
  const home = () => {
    const r = trip();
    r.t = 7 * 24 * r.mist.hour;
    Object.assign(r.mist, { crystals: 3700, wood: 10, stone: 27, herbs: 26, ore: 9 });
    act('trips', () => {
      tripFinish(true);
      return true;
    });
    delete S.tripReport;
  };
  const watch = hour => {
    const here = allC().filter(c => !isAway(c.name));
    for (const c of here) row.mood += c.hap ?? 50;
    row.moodN += here.length;
    if (S.lodge.fedOK === false) row.unfed++;
    if (new Date(hour).getHours() === 21)
      for (const c of here) row[sleeps(c)] = (row[sleeps(c)] || 0) + 1;
    for (const c of allC()) {
      if (c.jail && !inside.has(c)) {
        row.jailed++;
        once('jail');
      }
      c.jail ? inside.add(c) : inside.delete(c);
    }
    const news = ledger().news,
      n = news.indexOf(lastNews);
    row.news += n < 0 ? news.length : n;
    lastNews = news[0];
  };
  // A real trip and a real break, each half minute.
  const outside = async () => {
    if (S.trip) {
      const before = money();
      tripTick();
      if (RUN.hold) await new Promise(yes => setTimeout(yes));
      const q = S.tripReport;
      if (q) {
        met.trips.push([today(), q.home.length, q.crystals]);
        count('in', 'trips', money() - before);
        delete S.tripReport;
      }
    }
    while (S.breakQ > 0) {
      window.skyAuto = true;
      startDefense();
      const held = R ? await fought() : false;
      held ? met.held++ : met.broken++;
      if (!held) once('a break that got through');
    }
  };
  for (let last = -1, hour = S.hapT; worldNow() - start < o.days * DAY;) {
    const before = money(),
      price = portalPrice();
    tx.turn();
    const came = allC().filter(c => !names.has(c.name));
    for (const c of came) names.add(c.name);
    row.came += came.length;
    if (came.length) {
      once(allC().length + ' people');
      count('out', 'portal', price);
    }
    count('in', 'tax', Math.max(0, money() + (came.length ? price : 0) - before));
    if (checkBreak()) {
      row.breaks += S.breakQ;
      if (!o.real) S.breakQ = 0;
    }
    if (o.real) await outside();
    else if (S.trip && worldNow() - left >= 7 * DAY) home();
    if (S.hapT !== hour) watch((hour = S.hapT));
    const asked = taxAsk();
    if (asked.length) {
      row.asked++;
      once('the tax question');
      if (o.act) for (const c of asked) if (canHelp(c)) act('tax help', () => taxHelp(c));
      taxTold(taxAsk());
    }
    if (today() === last) continue;
    last = today();
    if (last) {
      const all = allC(),
        sum = f => all.reduce((a, c) => a + f(c), 0);
      Object.assign(row, { people: all.length, town: townMoney(), purses: sum(purse) });
      Object.assign(row, { stash: S.stash.length, food: S.res.food, potions: potionsAll() });
      row.pantry = Object.values(S.ing || {}).reduce((a, b) => a + b, 0);
      rows.push(row);
      row = fresh();
    }
    if (last < o.days) await day();
    if (!allC().length) break;
  }
  met.dead = (S.fallen || []).map(f => f.n);
  return {
    rows,
    first,
    met,
    waits,
    built: S.plots.filter(Boolean).map(p => p.k + p.l),
    inn: S.lodge.lv,
  };
}

// One month of a town in one row, its crystals by where they came from and went.
function month(rows) {
  const out = { in: {}, out: {} },
    last = rows.at(-1),
    ends = ['people', 'town', 'purses', 'stash', 'food', 'potions', 'pantry'];
  for (const r of rows)
    for (const k in r)
      if (k === 'in' || k === 'out') for (const w in r[k]) out[k][w] = (out[k][w] || 0) + r[k][w];
      else if (!ends.includes(k)) out[k] = (out[k] || 0) + r[k];
  for (const k of ends) out[k] = last[k];
  out.mood /= out.moodN;
  delete out.moodN;
  out.quiet = rows.filter(r => !r.act).length; // days the player did nothing in
  return out;
}
function average(list) {
  const out = {};
  for (const k of new Set(list.flatMap(Object.keys)))
    out[k] =
      typeof list[0][k] === 'object'
        ? average(list.map(x => x[k]))
        : Math.round((10 * list.reduce((a, x) => a + (x[k] || 0), 0)) / list.length) / 10;
  return out;
}

(async () => {
  const [towns = 2, only = ''] = process.argv.slice(2),
    town = async (o, seed) => {
      const game = await openGame({ seed: 'next' + seed });
      await game.found(o.n);
      await game.evaluate(clock);
      const r = await game.evaluate(play, { days: o.real ? 40 : DAYS, ...o }),
        errors = await game.close();
      if (errors.length) console.log('errors:', errors.slice(0, 3));
      return r;
    };
  for (const [name, o] of Object.entries(CASES)) {
    if (!name.startsWith(only)) continue;
    const all = [];
    // (Two at a time: every town is a thread of its own.)
    for (let i = 1; i <= +towns; i += 2)
      all.push(...(await Promise.all([i, i + 1].filter(k => k <= +towns).map(k => town(o, k)))));
    console.log(`\n${name}: ${towns} towns, averages`);
    if (all[0].met && o.real)
      for (const { met, waits, built, inn, rows } of all)
        console.log('  ', JSON.stringify({ ...met, waits, built, inn, day: rows.length }));
    for (const m of o.real ? [0, 1] : [0, 1, 2])
      console.log(
        `  month ${m + 1}`,
        JSON.stringify(
          average(
            all
              .map(r => r.rows.slice(m * 30, m * 30 + 30))
              .filter(x => x.length)
              .map(month),
          ),
        ),
      );
    for (const what of new Set(all.flatMap(r => Object.keys(r.first))))
      console.log(`  ${what}: day`, all.map(r => r.first[what] ?? '-').join(', '));
  }
})();
