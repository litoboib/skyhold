// The tax and the jail (js/tax.js, js/jail.js; docs/proposals/ECONOMY.md). What matters most is
// what must never happen, whatever the player does: someone jailed who was not asked about
// a full day before, someone lost over it, a bill or a debt paid twice, or a way out of it. Most cases take
// the rules one by one; the last plays at random and holds the game to them (TAX_SEEDS=200 plays
// more such games). A town that plays itself for 90 days is in tests/rules/selfplay.test.js, and
// the questions on the screen are in tests/tax.test.js.
/* global tx */
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');
const { clock } = require('./days');

const SAVES = path.join(__dirname, '../saves'),
  MORE = +process.env.TAX_SEEDS || 0;

// A case in a town of 3 + n champions with empty pockets: what run() gives back, played inside the
// game. It is Monday, 9 in the morning; every bill comes in 30 days, at 9.
const town = (n, want, run) => () =>
  withGame({ seed: 'tax' }, async game => {
    await game.found(n);
    await game.evaluate(clock);
    eq(await game.evaluate(run), want, 'what became of it');
  });

// A player who does anything at all, at any moment, and a book kept beside the game of what it owes
// everyone: who was asked and when, what was paid and by whom. Whatever the game then does to
// someone must follow from the book.
function play(days) {
  const { HOUR, DAY } = tx,
    pick = list => list[Math.floor(rand() * list.length)],
    some = p => rand() < p,
    wrong = [],
    did = {
      paid: 0,
      jailed: 0,
      helped: 0,
      freed: 0,
      released: 0,
      cleared: 0,
      trips: 0,
      posts: 0,
      cuts: 0,
    };
  // What the game has saved is what a cut goes back to, and the book with it. But whoever is gone
  // stays gone, and whoever is in jail is there until somebody pays or the month is over.
  let book = { played: 0, lived: 0, who: {} },
    keptText = '',
    keptBook = '';
  const gone = new Set(),
    inside = new Map();
  const say = (c, what) =>
    wrong.push(`${c.name || c}: ${what} (day ${Math.floor(tx.played / DAY)})`);
  const page = c =>
    (book.who[c.name] ||= { at: c.tax?.at, told: null, purse: purse(c), jail: null });
  const since = told => told && [tx.played - told.played, tx.lived - told.lived];
  const voided = p => void (p.told = null);
  // What must be true of everyone after anything that happens. acts: what the player just did to
  // them, by name: 'help', or 'free' for a debt that the town pays.
  const look = (acts = {}) => {
    const now = worldNow();
    for (const c of allC()) {
      const p = page(c),
        act = acts[c.name],
        away = isAway(c.name);
      if (gone.has(c.name)) say(c, 'came back from the dead');
      if (purse(c) < 0) say(c, 'owes money');
      if ((c.jail || c.owes) && c.tax) say(c, 'is billed in jail or in debt');
      if (c.jail && c.owes) say(c, 'has two debts');
      // Their month is over: out, with the same debt.
      if (!c.jail && inside.has(c.name) && act !== 'free') {
        if (now < p.jail) say(c, 'out early with nobody paying');
        Object.assign(p, { owes: inside.get(c.name), jail: null, told: null });
        inside.delete(c.name);
        did.released++;
      }
      if (c.jail && !p.jail) {
        const [played, lived] = since(p.told) || [0, 0];
        did.jailed++;
        if (played < DAY || lived < 24) say(c, `jailed ${played / HOUR} h after being asked`);
        if (now < p.at) say(c, 'jailed before the day');
        if (away || p.away) say(c, 'jailed while away');
        if (purse(c) || !(c.jail.debt > 0 && c.jail.debt <= 1000)) say(c, 'jailed with money');
        if (p.purse >= 1000) say(c, 'jailed though they had it');
        // (In a battle's catching up the hour they went in may be three days ago.)
        const end = c.jail.at - 30 * DAY;
        if (end < p.at || end < p.told?.at + DAY || end > now) say(c, 'jailed for another time');
        p.jail = c.jail.at;
        p.told = null;
        inside.set(c.name, c.jail.debt);
      } else if (p.owes) {
        // Working it off: half of two wages a day, 15 each, and only from wages.
        const less = p.owes - (c.owes || 0),
          wages = 2 * Math.ceil((tx.lived - book.lived) / 24) * 15;
        if (act === 'free') {
          if (c.owes || c.tax?.at !== now + 30 * DAY) say(c, 'the debt was not settled');
        } else {
          if (less < 0 || less > wages) say(c, `the debt fell by ${less} in ${wages / 30} days`);
          if (less && away && p.away) say(c, 'paid off a debt while away');
          if (!c.owes) {
            did.cleared++;
            const month = c.tax?.at - 30 * DAY;
            if (!(month <= now && month > now - 73 * HOUR)) say(c, 'no new month after the debt');
          }
        }
        p.owes = c.owes;
        p.told = null;
      } else if (!c.jail && inside.has(c.name)) {
        if (c.tax?.at !== now + 30 * DAY) say(c, 'freed without a next bill in 30 days');
        inside.delete(c.name);
        p.jail = p.told = null;
        did.freed++;
      } else if (c.jail) {
        if (c.jail.debt !== inside.get(c.name) || c.jail.at !== p.jail) say(c, 'has another term');
        if (S.champs.includes(c)) say(c, 'in the party and in jail');
        if (hasJob(c.name) || S.lodge.rooms.includes(c.name)) say(c, 'has a job or a room in jail');
        if (
          away ||
          freeReserve().includes(c) ||
          jobEligible().includes(c) ||
          defenders().includes(c)
        )
          say(c, 'out of jail');
        if (purse(c)) say(c, 'earns in jail');
      } else if (c.tax && p.at !== undefined && c.tax.at !== p.at) {
        // A bill was settled: exactly one, on its day (or with the town's help), for 1,000.
        if (c.tax.at !== p.at + 30 * DAY) say(c, `the bill moved ${(c.tax.at - p.at) / DAY} days`);
        if (away) say(c, 'paid while away');
        if (act === 'help') did.helped++;
        else {
          did.paid++;
          if (now < p.at) say(c, 'paid before the day');
          // (They may have earned a wage or two in the same turn, and had supper.)
          if (p.purse + 60 * 4 < 1000 && !acts.many) say(c, 'paid what they did not have');
          if (purse(c) > p.purse - 1000 + 60 * 5) say(c, 'did not pay for it');
        }
        p.told = null;
      } else if (p.told && !away && c.tax && purse(c) < 1000) {
        // Nobody gets away with it either.
        const [played, lived] = since(p.told);
        if (now > c.tax.at + 2 * HOUR && played > DAY + 2 * HOUR && lived > 26)
          say(c, `still free ${played / HOUR} h after being asked`);
      }
      if (c.tax) p.at = c.tax.at;
      p.purse = purse(c);
      // Away from here, a question asked before counts no more.
      if (S.trip?.team.includes(c.name)) voided(p);
      p.away = away;
    }
    // Who is missing?
    for (const n in book.who) {
      if (gone.has(n) || tx.by(n)) continue;
      gone.add(n);
      if (acts[n] === 'dead') continue;
      say(n, 'is gone, and did not die');
    }
    Object.assign(book, { played: tx.played, lived: tx.lived });
    const text = localStorage.getItem('skyhold');
    if (text !== keptText) [keptText, keptBook] = [text, JSON.stringify(book)];
  };
  const reopen = (later, cut) => {
    // (What was done since the last save is lost, as on a phone that stops there.)
    if (cut) {
      did.cuts++;
      book = JSON.parse(keptBook);
      Object.assign(tx, { played: book.played, lived: book.lived });
    } else {
      save();
      look();
    }
    tx.reopen(later, cut);
    look();
  };
  // The question, answered in every way there is.
  const questions = () => {
    if (!taxAsk().length || some(0.3)) return; // (the screen may fail to ask)
    if (some(0.1)) reopen(some(0.5) ? 0 : 1e8, some(0.5));
    if (some(0.3)) S.manaCrystals = pick([0, 500, 3000]);
    for (const c of taxAsk())
      if (some(0.3)) {
        const had = townMoney(),
          n = taxNeed(c),
          ok = taxHelp(c);
        if (ok !== had >= n || (ok && townMoney() > had - n + 500)) say(c, 'the town paid wrong');
        look(ok ? { [c.name]: 'help' } : {});
      }
    const left = taxAsk();
    taxTold(some(0.9) ? left : allC());
    for (const c of left) page(c).told = { played: tx.played, lived: tx.lived, at: worldNow() };
    save();
    look();
    if (some(0.1)) reopen(0, true);
  };
  const live = hours => {
    for (let k = Math.round(hours * 5); k > 0; k--) {
      const lived = tx.lived;
      tx.turn();
      if (tx.lived === lived && localStorage.getItem('skyhold') === keptText) continue;
      look();
      questions();
    }
  };
  const free = () => allC().filter(c => !isOut(c.name));
  const ACTS = {
    live: () => live(1 + rand() * 60),
    more: () => live(24 + rand() * 72),
    long: () => live(24 * (3 + rand() * 7)),
    battle() {
      tx.battle(1 + rand() * 100);
      look({ many: true });
    },
    cutBattle() {
      RUN.busy = true;
      for (let k = rand() * 200; k > 0; k--) tx.turn();
      reopen(rand() * 1e8, true);
    },
    trip() {
      if (!S.trip) {
        if (S.champs.length < 2 || S.champs.some(c => c.jail)) return;
        tx.out();
        if (S.trip) did.trips++;
        return look();
      }
      const team = S.trip.team,
        dead = some(0.2) ? [pick(team)] : [];
      trip();
      tx.home(Math.floor(rand() * 9000), dead);
      save();
      look(Object.fromEntries(dead.map(n => [n, 'dead'])));
    },
    // Whoever works goes out for a moment (as into a battle), and is back at it if they can be.
    posts() {
      const all = allC().filter(c => hasJob(c.name));
      if (!all.length) return;
      leaveJobs(all.map(c => c.name));
      did.posts++;
      if (inside.size) S.posts = S.posts.concat({ n: [...inside.keys()][0], at: 'guard' });
      if (some(0.5)) live(1);
      backToWork();
      look();
    },
    work() {
      const c = pick(free());
      if (!c) return;
      if (some(0.6) && S.bench.includes(c) && !hasJob(c.name))
        S.def.guards.push({ n: c.name, pat: some(0.5) });
      else S.def.guards = S.def.guards.filter(g => g.n !== c.name);
      save();
    },
    money() {
      const c = pick(free());
      if (c && some(0.7)) resident(c).coin = Math.floor(rand() * 1300);
      else S.manaCrystals = Math.floor(rand() * 4000);
      save();
      look({ many: true });
      for (const c of allC()) page(c).purse = purse(c);
    },
    clock: () => tx.device((rand() - 0.5) * 1e11),
    close: () => reopen(rand() * 1e11, false),
    cut: () => reopen(rand() * 1e9, true),
    newcomer() {
      if (allC().length < 9) summonOne();
      save();
      look();
    },
    party() {
      const c = pick(S.bench.filter(c => !isOut(c.name) && !hasJob(c.name))),
        o = pick(S.champs.filter(c => !isOut(c.name)));
      if (S.trip || (S.champs.length > 2 && !o)) return;
      if (c && S.champs.length < 3) S.champs.push(c);
      else if (c && o) S.champs[S.champs.indexOf(o)] = c;
      if (!S.champs.includes(c)) return;
      S.bench = S.bench.filter(x => x !== c);
      if (o && !S.champs.includes(o)) S.bench.push(o);
      save();
      look();
    },
    couple() {
      const [a, b] = [pick(allC()), pick(allC())];
      if (a === b || resident(a).partner || resident(b).partner) return;
      Object.assign(resident(a), { partner: b.name, married: true });
      Object.assign(resident(b), { partner: a.name, married: true });
    },
    ill() {
      const c = pick(allC());
      resident(c).illUntil = worldNow() + rand() * 1e9;
    },
    pay() {
      const c = pick(allC().filter(debt));
      if (!c || some(0.6)) return;
      const had = townMoney(),
        n = debt(c),
        ok = debtPay(c);
      if (ok !== had >= n || (ok && townMoney() !== had - n)) say(c, 'freed at the wrong price');
      look(ok ? { [c.name]: 'free' } : {});
    },
  };
  save();
  look();
  for (let k = 0; tx.played < days * DAY && !wrong.length && allC().length; k++) {
    const act = pick(Object.keys(ACTS));
    ACTS[act]();
    if (wrong.length) wrong.push(`step ${k}: ${act}`);
    if (!allC().length) break;
    live(1);
  }
  return { wrong, ...did };
}

module.exports = {
  'tax warnings count the final shift only when the worker can earn it': town(
    1,
    [
      [0, false, false, 0],
      [0, false, false, 0],
      [30, true, true, 970],
      [0, false, false, 0],
    ],
    () => {
      const c = allC()[3],
        at = (h, m) => new Date(2026, 0, 5, h, m).getTime();
      S.def.guards = [{ n: c.name, pat: false }];
      const check = (now, due, well) => {
        // The last town update was 16:30. Payroll runs at 17:30, before tax.
        S.hapT = at(16, 30);
        setWorld(now);
        c.tax = { at: due };
        Object.assign(resident(c), { coin: 970, illUntil: well });
        const warning = [taxShort(c), !!taxMark(c), taxAsk().includes(c)];
        setWorld(at(17, 30));
        hapTick();
        return [...warning, purse(c)];
      };
      return [
        check(at(17, 10), at(17, 30), 0),
        check(at(16, 40), at(17, 30), 0),
        check(at(16, 40), at(17, 30), at(17, 31)),
        check(at(16, 40), at(17, 30), at(17, 30)),
      ];
    },
  ),
  'everyone pays the town 1,000 crystals every 30 days, and a newcomer’s first month is free': town(
    1,
    {
      day29: [0, 0, 0, 0],
      day30: [1, 1, 1, 1],
      took30: 4000,
      day60: [2, 2, 2, 2, 0],
      day65: [2, 2, 2, 2, 1],
      took65: 9000,
      left: true,
    },
    () => {
      const first = S.champs[0].tax.at,
        out = {},
        months = [first, first, first, first],
        // How many bills each has paid, and what the town took in: half of it is the portal's.
        paid = () => allC().map((c, i) => Math.round((c.tax.at - months[i]) / tx.DAY) / 30),
        took = () => townMoney() + portal().held;
      tx.purses(5000);
      tx.live(29.9 * 24);
      out.day29 = paid();
      tx.live(24);
      [out.day30, out.took30] = [paid(), took()];
      tx.live(4 * 24);
      summonOne();
      tx.live(1);
      const c = S.bench[S.bench.length - 1];
      months.push(c.tax.at);
      resident(c).coin = 5000;
      tx.live(25.2 * 24);
      out.day60 = paid();
      tx.live(5 * 24);
      [out.day65, out.took65] = [paid(), took()];
      // (The rest of what is gone from their purses went on the inn, and once on furniture.)
      out.left = allC().every((x, i) => {
        const spent = 5000 - out.day65[i] * 1000 - purse(x);
        return spent === (i < 4 ? 65 : 30) * INN.night + COST.nook;
      });
      return out;
    },
  ),
  'in every older save the first bill comes 30 days after the upgrade, and only then': async () => {
    // (Those from before the tax. A town that knows it keeps its dates and debts: oldtown.test.js.)
    const older = f =>
      f.endsWith('.json') && !fs.readFileSync(path.join(SAVES, f), 'utf8').includes('"tax":');
    // (A game each: in the browser the tax question of one would stop the world of the next.)
    for (const f of fs.readdirSync(SAVES).filter(older))
      await withGame({ seed: 'old' }, async game => {
        const r = await game.evaluate(
          ([raw, clock]) => {
            localStorage.removeItem('skyhold-good');
            localStorage.setItem('skyhold', raw);
            setS(load());
            finishLoad();
            const before = allC().filter(c => c.tax || c.jail).length;
            (0, eval)('(' + clock + ')')();
            const n = allC().length,
              days = new Set(allC().map(c => Math.round((c.tax.at - worldNow()) / tx.DAY)));
            tx.live(28.8 * 24);
            tx.purses(0);
            const early = taxAsk().length;
            tx.live(10);
            const home = allC().filter(c => !isOut(c.name)).length;
            return [before, [...days], early, taxAsk().length - home, allC().length - n];
          },
          [fs.readFileSync(path.join(SAVES, f), 'utf8'), clock.toString()],
        );
        eq(r, [0, [30], 0, 0, 0], f);
      });
  },
  'on pace is a thirtieth for each day, the one in hand included, and nobody spends below it': town(
    1,
    {
      pace: [0, 34, 34, 300, 334, 967, 1000, 1000],
      left: [200, 200, 219, 100],
      furniture: [1, 0, 0, 0],
      night: ['bed', 'bed', 'tax', 'tax'],
    },
    () => {
      const all = allC(),
        out = {},
        start = all[0].tax.at - 30 * tx.DAY;
      out.pace = [0, 0.99, 1, 9, 9.01, 28.5, 29.5, 40].map(d =>
        taxPace(all[0], start + d * tx.DAY),
      );
      // From the fifth morning to the sixth: furniture for 20 at two, and a bed for 20 at eight.
      tx.live(5 * 24);
      [240, 220, 219, 100].forEach((n, i) => (resident(all[i]).coin = n));
      tx.live(23);
      out.left = all.map(purse);
      out.furniture = all.map(c => (resident(c).room ? 1 : 0));
      out.night = all.map(c => (sleeps(c) === 'bed' ? 'bed' : c.life.stable.why));
      return out;
    },
  ),
  'a week before, whoever will not make it is marked, with what is missing': town(
    3,
    {
      early: [null, null, null],
      week: [
        [997, 7],
        [421, 7],
        [300, 7],
      ],
      enough: null,
      later: [[997, 3], null, null],
      dayBefore: [[997, 1], [61, 1], null],
      asked: [true, true, false],
      enoughToday: [null, false],
    },
    () => {
      // One without work, a guard who will just earn it, and one who gets the rest in time.
      const them = allC().slice(3),
        [idle, guard, lucky] = them,
        out = {},
        marks = () =>
          them.map(c => {
            const m = taxMark(c);
            return m && [m.need, Math.ceil(m.left / tx.DAY)];
          });
      S.def.guards = [{ n: guard.name, pat: false }];
      tx.until(idle, 7.2);
      [3, 579, 700].forEach((n, i) => (resident(them[i]).coin = n));
      out.early = marks();
      tx.until(idle, 6.98);
      out.week = marks();
      resident(guard).coin = 580; // (a week's work earns the other 420)
      out.enough = marks()[1];
      tx.until(idle, 2.9);
      earn(lucky, 400); // (and sleeps in a bed from what is not needed yet)
      out.later = marks();
      tx.until(idle, 1);
      resident(guard).coin = 939;
      out.dayBefore = marks();
      out.asked = them.map(c => taxAsk().includes(c));
      resident(guard).coin = 940;
      out.enoughToday = [marks()[1], taxAsk().includes(guard)];
      return out;
    },
  ),
  'a day before, one question about everyone short whose bill falls on that day': town(
    2,
    { early: '.....', dayBefore: 'ab..e', answered: '.....', later: '..c..' },
    () => {
      const [a, b, c, d] = allC(),
        is = () => [...'abcde'].map((l, i) => (taxAsk().includes(allC()[i]) ? l : '.')).join('');
      // Bills at 9 in the morning; b's at 7 that evening, c's at 5 the next morning. d has enough.
      b.tax.at += 10 * tx.HOUR;
      c.tax.at += 20 * tx.HOUR;
      const out = {};
      tx.until(a, 1.1);
      resident(d).coin = 1100;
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
  'the town can pay for everyone in a question, whoever comes first': town(
    1,
    { asked: 4, paid: [true, true, true, true], next: 0, day: 0 },
    () => {
      // The last bill is ten hours after the first, more than a day away when they are asked.
      const all = allC().slice();
      all.forEach((c, i) => (c.tax.at += 3 * i * tx.HOUR));
      tx.until(all[0], 1);
      S.manaCrystals = 4000;
      const out = { asked: taxAsk().length, paid: all.map(taxHelp) };
      out.next = taxAsk().length;
      tx.live(2 * 24);
      out.day = all.filter(jailed).length;
      return out;
    },
  ),
  'on the day whoever cannot pay goes to jail, and is then in nobody’s way or list': town(
    5,
    {
      asked: 4,
      before: 0,
      after: 4,
      debts: [600, 1000, 1000, 1000],
      paidIn: 200,
      purses: [0, 0, 0, 0],
      party: 2,
      jobs: [[], [], [null], []],
      freeBeds: 1,
      lists: [],
      asks: ['Mate is in jail.', 'Mate is in jail.', 'Mate is in jail.'],
      married: [true, true],
      month: [0, true, 0],
      saved: 4,
    },
    () => {
      const [, mate, , guard, cook, smith, , friend] = allC(),
        them = [mate, guard, cook, smith],
        inside = () => them.filter(jailed).length,
        any = list => list.some(x => them.some(c => c === x || c.name === (x?.name ?? x))),
        out = {};
      S.plots[0] = { k: 'smithy', l: 1, hp: 100, w: [smith.name] };
      S.def.guards = [{ n: guard.name, pat: false }];
      S.lodge.chefs = [cook.name];
      Object.assign(resident(mate), { partner: friend.name, married: true });
      Object.assign(resident(friend), { partner: mate.name, married: true });
      them.forEach(c => (c.wins = 3));
      tx.until(mate, 0.9);
      tx.purses(1000);
      // Too ill to earn anything.
      for (const c of them) Object.assign(resident(c), { coin: 0, illUntil: 1e15 });
      resident(mate).coin = 400;
      S.manaCrystals = 0;
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      const told = worldNow();
      while (worldNow() - told < tx.DAY - tx.HOUR / 10) tx.turn();
      out.before = inside();
      S.manaCrystals = 0; // (the others have paid)
      S.lodge.rooms[0] = mate.name;
      while (worldNow() - told < tx.DAY + tx.HOUR) tx.turn();
      out.after = inside();
      out.debts = them.map(c => c.jail?.debt);
      out.paidIn = townMoney();
      out.purses = them.map(purse);
      out.party = S.champs.length;
      out.jobs = [S.plots[0].w, S.def.guards, S.lodge.chefs, S.lodge.rooms.filter(Boolean)];
      // Eight champions, and only the four who are free need one of the five beds.
      out.freeBeds = freeBeds();
      out.lists = Object.entries({
        work: freeReserve(),
        guard: guardEligible(),
        jobs: jobEligible(),
        meals: innGuests(),
        defence: defenders(),
        free: freeChamps(),
        walks: strollers(),
      }).flatMap(([k, l]) => (any(l) ? [k] : []));
      const say = s => s.replaceAll(mate.name, 'Mate');
      out.asks = [
        say(noParty(mate)),
        say(townAction('train', mate)),
        say(townAction('peace', friend, mate)),
      ];
      // Two weeks: nothing earned, nothing paid, no new bill, still married, and no work that waited.
      them.forEach(c => (c.life.illUntil = 0));
      tx.live(14 * 24);
      out.married = [friend.life.partner === mate.name, mate.life.partner === friend.name];
      out.month = [Math.max(...them.map(purse)), them.every(c => !c.tax && jailed(c)), 0];
      S.posts = [{ n: guard.name, at: 'guard', pat: false }];
      backToWork();
      out.month[2] = S.def.guards.length;
      out.saved = tx.kept().bench.filter(c => c.jail).length;
      return out;
    },
  ),
  'the town pays before the day only what is missing, once, and only when asked and able': town(
    1,
    {
      early: false,
      needsNone: false,
      // 400 of the town's crystals are gone; of a's own 600 the town and the portal get half each.
      helped: [true, 4900, 300, 0, 60],
      again: [false, 4900],
      tooPoor: [false, 999, true],
      late: [true, 0, 60, undefined],
      end: [60, 60, 60, 60, 0],
    },
    () => {
      const [a, b, c, d] = allC(),
        out = {},
        next = x => Math.round((x.tax.at - bill) / tx.DAY) + 30,
        bill = a.tax.at;
      S.manaCrystals = 5000;
      tx.until(a, 2);
      [a, b, c, d].forEach((x, i) => (resident(x).coin = [600, 1000, 0, 1000][i]));
      out.early = taxHelp(a);
      tx.until(a, 0.95);
      resident(b).coin = resident(d).coin = 1000;
      out.needsNone = taxHelp(b);
      out.helped = [taxHelp(a), townMoney(), portal().held, purse(a), next(a)];
      out.again = [taxHelp(a), townMoney()];
      // c was left to earn it, and is helped after all.
      taxTold(taxAsk());
      S.manaCrystals = 999;
      out.tooPoor = [taxHelp(c), townMoney(), c.tax.told > 0];
      S.manaCrystals = 1000;
      tx.live(12);
      out.late = [taxHelp(c), townMoney(), next(c), c.tax.told];
      tx.live(3 * 24);
      out.end = [...allC().map(next), allC().filter(jailed).length];
      return out;
    },
  ),
  'the town can pay at any time and they walk free at once, with 30 days to the next bill': town(
    0,
    {
      post: false,
      poor: [false, 699, true],
      free: [true, 0, false, 30, 0],
      again: [false, 0],
      back: [true, true, ''],
      still: false,
    },
    () => {
      const out = {},
        c = S.champs[1];
      // (Work that waited for them waits no more.)
      S.posts = [{ n: c.name, at: 'guard', pat: false }];
      tx.jail(c, 300);
      out.post = !!S.posts;
      tx.live(12 * 24);
      S.manaCrystals = 699;
      out.poor = [debtPay(c), townMoney(), jailed(c)];
      S.manaCrystals = 700;
      const pays = debtPay(c);
      out.free = [pays, townMoney(), jailed(c), (c.tax.at - worldNow()) / tx.DAY, purse(c)];
      out.again = [debtPay(c), townMoney()];
      out.back = [freeReserve().includes(c), freeChamps().includes(c), noParty(c)];
      tx.reopen(0, true);
      out.still = jailed(tx.by(c.name));
      return out;
    },
  ),
  'after 30 days they are out, the hero too, and half of each wage pays the debt before a new tax':
    town(
      3,
      {
        in: [2, 2],
        out: [
          [false, 1000, undefined, 0],
          [false, 640, undefined, 0],
        ],
        here: [6, 0, true, true],
        news: [true, true],
        // A day's work is 60: 30 stays with them (they sleep in the stable here), 30 goes to the debt
        // and reaches the town as the tax does, half of it for the portal.
        day: [30, 970, 15, 15],
        idle: [0, 640, undefined],
        // 1,000 at 30 a day: paid on the 34th, and the month to the next tax begins there.
        cleared: [33, undefined, true, 30],
        town: [500, 500],
        full: [60, 60],
        told: true,
        never: [0, 0],
        free: [false, true, true],
      },
      () => {
        const [hero, , , c, d] = allC(),
          two = [hero, d],
          out = {},
          news = s => S.journal.news.some(n => n.line.includes(s)),
          gear = d.eq.main;
        SUMMON.least = 1e9;
        const far = () =>
          allC().forEach(x => !two.includes(x) && (x.tax = { at: worldNow() + 900 * tx.DAY }));
        relAdd(c.name, d.name, 70);
        tx.jail(hero);
        tx.jail(d, 360);
        far();
        const end = hero.jail.at;
        while (end - worldNow() > tx.HOUR) tx.turn();
        out.in = [two.filter(jailed).length, prisoners().length];
        S.manaCrystals = 0;
        S.portal = { held: 0 };
        while (worldNow() < end + tx.HOUR) tx.turn();
        out.out = two.map(x => [jailed(x), x.owes, x.tax, purse(x)]);
        out.here = [
          allC().length,
          S.fallen?.length ?? 0,
          d.eq.main === gear,
          relV(c.name, d.name) >= 60,
        ];
        out.news = [news(hero.name + ' is out of jail'), news('still owes 640')];
        // The hero works; the other does not, and their debt waits, without growing.
        S.lodge.chefs = [hero.name]; // (a cook sleeps in the kitchen: no bed to pay for)
        const from = worldNow();
        tx.live(24);
        out.day = [purse(hero), hero.owes, townMoney(), portal().held];
        out.idle = [purse(d), d.owes, d.tax];
        let most = 0;
        while (hero.owes) {
          tx.turn();
          most = Math.max(most, allC().filter(jailed).length + taxAsk().length);
        }
        out.cleared = [
          Math.floor((worldNow() - from) / tx.DAY),
          hero.owes,
          'at' in hero.tax,
          Math.round((hero.tax.at - worldNow()) / tx.DAY),
        ];
        out.town = [townMoney(), portal().held];
        const had = purse(hero);
        tx.live(24);
        out.full = [purse(hero) - had, TAX.wage];
        out.told = news(hero.name + ' has worked off the whole debt');
        tx.live(60);
        out.never = [most, allC().filter(jailed).length];
        out.free = [isOut(d.name), jobEligible().includes(d), freeChampions().includes(d)];
        return out;
      },
    ),
  'only wages go to a debt, never more than is owed, and in hours caught up on just the same': town(
    1,
    {
      gifts: [true, 500],
      last: [50, undefined, 5, 5],
      month: true,
      caughtUp: [410, 90],
      away: [500, 1],
    },
    () => {
      const [a, b, , c] = allC(),
        out = {},
        owe = (x, n) => {
          delete x.tax;
          x.owes = n;
          Object.assign(resident(x), { coin: 0, illUntil: 0 });
        };
      resident(c).room = 'Fern'; // (wants no furniture)
      // Money from anywhere else is theirs.
      owe(c, 500);
      earn(c, 600);
      tx.live(24);
      out.gifts = [purse(c) >= 560, c.owes]; // (a bed for a night or two)
      // The last wage: 10 of its 15 are owed.
      owe(c, 10);
      S.manaCrystals = 0;
      S.portal = { held: 0 };
      S.lodge.rooms = S.lodge.rooms.map(n => (n === c.name ? null : n));
      S.lodge.chefs = [c.name]; // (sleeps in the kitchen, not at the inn)
      const from = worldNow();
      tx.live(24);
      out.last = [purse(c), c.owes, townMoney(), portal().held];
      out.month = c.tax.at > from + 30 * tx.DAY && c.tax.at < from + 31 * tx.DAY;
      // Three days in one go, as after a battle.
      owe(c, 500);
      tx.battle(72);
      out.caughtUp = [c.owes, purse(c)];
      // Out in the Mist nothing is earned and nothing paid. What it brings home is theirs.
      for (const x of S.champs) owe(x, 500);
      tx.out();
      tx.live(5 * 24);
      tx.home(9);
      tx.live(1);
      out.away = [a.owes, purse(b)];
      return out;
    },
  ),
  'the town can pay the debt early, once, and their next bill comes 30 days later': town(
    0,
    {
      poor: [false, 639, 640],
      paid: [true, 0, undefined, 30, 0],
      again: [false, 5000],
      kept: true,
    },
    () => {
      const c = S.champs[1],
        out = {};
      tx.jail(c, 360);
      tx.live(31 * 24);
      S.manaCrystals = 639;
      out.poor = [debtPay(c), townMoney(), c.owes];
      S.manaCrystals = 640;
      const ok = debtPay(c);
      out.paid = [ok, townMoney(), c.owes, (c.tax.at - worldNow()) / tx.DAY, purse(c)];
      S.manaCrystals = 5000;
      out.again = [debtPay(c), townMoney()];
      tx.reopen(0, true);
      out.kept = !tx.by(c.name).owes && !!tx.by(c.name).tax;
      return out;
    },
  ),
  'closed at any moment, or with a save that is refused, a debt is paid once and a purse not twice':
    town(1, { odd: [], refused: [true, true], cleared: 1, after: [true, 30] }, () => {
      const name = S.bench[0].name,
        c = () => tx.by(name),
        out = { odd: [] };
      Object.assign(c(), { owes: 200, tax: undefined });
      delete c().tax;
      S.lodge.chefs = [name]; // (sleeps in the kitchen, so nothing is spent)
      resident(c()).room = 'Fern'; // (wants no furniture)
      S.manaCrystals = 0;
      S.portal = { held: 0 };
      save();
      // What is owed, what is in the purse and what the town took in always agree.
      const agree = () => {
        const paid = 200 - (c().owes || 0);
        if (townMoney() + portal().held !== paid || (c().owes && purse(c()) !== paid))
          out.odd.push([c().owes, purse(c()), townMoney(), portal().held]);
      };
      // Storage that refuses: the town goes back to its last save, all of it.
      tx.live(24);
      const set = localStorage.setItem,
        was = tx.kept().bench.find(x => x.name === name);
      localStorage.setItem = () => {
        throw new Error('full');
      };
      tx.live(48);
      const now = c().owes;
      localStorage.setItem = set;
      tx.reopen(0, true);
      out.refused = [now < was.owes, c().owes === was.owes && purse(c()) === was.life.coin];
      agree();
      for (let k = 0; k < 60 && c().owes; k++) {
        tx.live(5);
        tx.reopen(k * 1e7, k % 2 === 0);
        agree();
      }
      out.cleared = S.journal.news.filter(n => n.line.includes('worked off')).length;
      const at = c().tax.at;
      out.after = [at === (tx.reopen(1e9), c().tax.at), Math.round((at - worldNow()) / tx.DAY)];
      return out;
    }),
  'whoever has a debt lives as before: goes out, marries, and a death ends it': town(
    1,
    { trip: [true, true], wed: true, dead: [false, 1, 'rite', 0] },
    () => {
      const [a, b, c] = allC(),
        out = {};
      for (const x of [a, b]) {
        delete x.tax;
        x.owes = 700;
      }
      tx.out();
      out.trip = [S.trip.team.includes(a.name), isAway(b.name)];
      tx.live(24);
      tx.home(0);
      Object.assign(resident(b), { partner: c.name, married: true });
      Object.assign(resident(c), { partner: b.name, married: true });
      tx.live(24);
      out.wed = resident(b).partner === c.name;
      die(a, { L: 0, by: 'rite' });
      save();
      tx.reopen(0, true);
      out.dead = [!!tx.by(a.name), S.fallen.length, S.fallen[0].by, debtors().length - 1];
      return out;
    },
  ),
  'with everyone in jail the portal calls someone at once, or the town would be stuck': town(
    0,
    { few: [2, 1], notEmpty: false, stuck: [4, 1, 0], after: 4 },
    () => {
      const out = {},
        [a, b, c] = allC();
      S.portal = { held: 0 };
      // With two free it draws from the mist, as it does for fewer than three alive.
      tx.jail(a);
      S.portal = { held: 0 };
      tx.live(24);
      out.few = [freeChampions().length, +(portal().held > 0)];
      tx.jail(b);
      tx.jail(c);
      S.portal = { held: 10 };
      out.notEmpty = townEmpty();
      tx.live(1);
      out.stuck = [allC().length, freeChampions().length, portal().held];
      tx.live(5 * 24);
      out.after = allC().length;
      return out;
    },
  ),
  'whoever was jailed while “Dissolve?” was open stays, and so does their debt': town(
    3,
    {
      alone: { said: '{a} is in jail.', here: true, owes: 1000, essence: 0 },
      both: { said: true, a: true, b: false, owes: 1000, essence: true },
    },
    () => {
      const [a, b] = S.bench,
        names = [a.name, b.name],
        here = n => allC().some(c => c.name === n),
        had = S.res.essence || 0;
      sendToJail([a], S.wt);
      const alone = {
        said: synth([a.name]).replace(names[0], '{a}'),
        here: here(names[0]),
        owes: debt(a),
        essence: (S.res.essence || 0) - had,
      };
      // Asked about together, the one who is free goes and the one in jail stays.
      const gain = essOf(b),
        said = synth(names);
      return {
        alone,
        both: {
          said: said.includes(t('synth.dissolvedOne', { n: 1, gain })) && said.includes(names[0]),
          a: here(names[0]),
          b: here(names[1]),
          owes: debt(a),
          essence: S.res.essence - had === gain,
        },
      };
    },
  ),
  'nobody goes to jail for a question that was not answered, however long it stands': town(
    1,
    { twoMonths: [0, 4], battle: 0, answered: 0, over: 3, paid: [0, 30] },
    () => {
      const c = S.bench[0],
        out = {},
        inside = () => allC().filter(jailed).length,
        bill = c.tax.at;
      tx.live(60 * 24);
      out.twoMonths = [inside(), taxAsk().length];
      tx.battle(60);
      out.battle = inside();
      // Answered at last, a month late: they have a full day, and owe the first bill first.
      taxTold(taxAsk());
      tx.live(23.8);
      out.answered = inside();
      earn(c, 1000);
      tx.live(2);
      out.over = inside();
      out.paid = [purse(c), (c.tax.at - bill) / tx.DAY];
      return out;
    },
  ),
  'every hour of the town counts once toward the last day, caught up on or not': town(
    1,
    { lived: [5, 5], caughtUp: [40, 40] },
    () => {
      const c = S.bench[0],
        out = {};
      tx.until(c, 1);
      for (const how of ['lived', 'caughtUp']) {
        taxTold([c]);
        c.tax.hours = 100;
        const from = S.hapT;
        how === 'lived' ? tx.live(5) : tx.battle(40);
        out[how] = [Math.round((S.hapT - from) / tx.HOUR), 100 - c.tax.hours];
      }
      return out;
    },
  ),
  'whoever finds work in time pays, and a day’s work earns what the question says': town(
    2,
    { wage: true, asked: 2, worked: [false, 0], idle: true },
    () => {
      const [, , , guard, idle] = allC(),
        work = () => (S.def.guards = [{ n: guard.name, pat: false }]),
        out = {};
      work();
      tx.live(8.6); // (it is half past five)
      out.wage = purse(guard) === TAX.wage && TAX.wage === PAY.day;
      S.def.guards = [];
      tx.until(guard, 1);
      allC().forEach(c => (resident(c).coin = c === guard || c === idle ? 940 : 1000));
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      work();
      tx.live(26);
      out.worked = [jailed(guard), purse(guard)];
      out.idle = jailed(idle);
      return out;
    },
  ),
  // The town lives at most the last three days of a long battle (hapTick in js/lodge.js), so the
  // day can be over before it has lived one hour of it, and paid one wage.
  'after a battle of days nobody is jailed before the town has lived a day, wages included': town(
    2,
    { guard: [false, true], idle: true },
    () => {
      const [, , , guard, idle] = allC(),
        bill = guard.tax.at;
      tx.until(guard, 1);
      allC().forEach(c => (resident(c).coin = c === guard ? 940 : c === idle ? 999 : 1000));
      taxTold(taxAsk());
      S.def.guards = [{ n: guard.name, pat: false }];
      tx.battle(100);
      return { guard: [jailed(guard), guard.tax?.at > bill], idle: jailed(idle) };
    },
  ),
  'in a battle no time is up: the question waits until the town has caught up': town(
    1,
    { fighting: [0, 0], after: [4, 0, true], secondBattle: 0, over: 4 },
    () => {
      const c = S.bench[0],
        out = {},
        inside = () => allC().filter(jailed).length;
      tx.until(c, 1.5);
      // The day itself goes by in a battle.
      RUN.busy = true;
      for (let k = 0; k < 5 * 60; k++) tx.turn();
      out.fighting = [taxAsk().length, inside()];
      RUN.busy = false;
      tx.turn();
      out.after = [taxAsk().length, inside(), c.tax.at < worldNow()];
      taxTold(taxAsk());
      tx.battle(23);
      RUN.busy = true;
      for (let k = 1; k < 50; k++) taxHour(worldNow() + k * tx.HOUR); // (should it ever run in one)
      RUN.busy = false;
      out.secondBattle = inside();
      tx.live(2.2);
      out.over = inside();
      return out;
    },
  ),
  'nobody is taxed or jailed out in the Mist: they owe it at home, with a day to find it': town(
    1,
    {
      asked: 2,
      away: [0, 1000, null, 0, true],
      stillAway: [0, 1000, 0],
      share: [2, 1002],
      home: [2, 30],
      again: true,
      dayLater: false,
      over: [true, 998],
    },
    () => {
      const [a, b, c] = S.champs.map(c => c.name),
        is = name => tx.by(name),
        inside = () => allC().filter(jailed).length,
        bill = is(a).tax.at,
        out = {};
      S.bench[0].tax.at += 90 * tx.DAY;
      tx.until(is(a), 0.8);
      resident(is(b)).coin = 1000;
      // Told before they left: that day neither goes on out there nor counts at home.
      out.asked = taxAsk().length;
      taxTold(taxAsk());
      tx.live(10);
      tx.out();
      tx.live(3 * 24);
      out.away = [inside(), purse(is(b)), taxMark(is(a)), taxAsk().length, bill < worldNow()];
      tx.reopen(5e6);
      tx.live(4 * 24);
      out.stillAway = [inside(), purse(is(b)), (is(a).tax.at - bill) / tx.DAY];
      // c dies out there; the others bring home 12 crystals, a share of 2 each.
      tx.home(12, [c]);
      out.share = [purse(is(a)), purse(is(b))];
      tx.live(1);
      out.home = [purse(is(b)), (is(b).tax.at - bill) / tx.DAY];
      out.again =
        taxAsk()
          .map(c => c.name)
          .join() === a;
      taxTold(taxAsk());
      tx.live(23);
      out.dayLater = jailed(is(a));
      tx.live(3);
      out.over = [jailed(is(a)), is(a).jail?.debt];
      return out;
    },
  ),
  'a bill that comes due on a short trip waits too, but going on one is no way out': town(
    3,
    { due2: [true, true, false, true], due20: [true, true, false, true] },
    () => {
      const out = {};
      for (const due of [2, 20]) {
        const c = S.champs[0],
          steps = [];
        tx.purses(5000);
        allC().forEach(x => delete x.restUntil);
        c.tax = { at: worldNow() + due * tx.HOUR };
        resident(c).coin = 0;
        taxTold(taxAsk());
        tx.out();
        steps.push(isOut(c.name));
        tx.live(3.2);
        tx.home(0);
        steps.push(taxAsk().includes(c));
        taxTold(taxAsk());
        tx.live(due === 2 ? 22 : 23);
        steps.push(jailed(c));
        tx.live(4);
        steps.push(jailed(c));
        out['due' + due] = steps;
        S.manaCrystals = 1000;
        debtPay(c);
        S.bench = S.bench.filter(x => x !== c);
        S.champs = [c, ...S.champs.filter(x => x !== c)].slice(0, 3);
      }
      return out;
    },
  ),
  'closing the game, or its device’s clock, neither hurries a day nor puts it off': town(
    1,
    {
      unanswered: [true, undefined],
      answered: [true, 0],
      jumps: [false, true],
      jail: [true, true],
      term: [false, true, 1000],
      still: [false, 1000],
    },
    () => {
      const YEAR = 365 * 864e5,
        name = S.bench[0].name,
        c = () => tx.by(name),
        out = {};
      const twist = told => {
        // A year ahead, two years back, again and again: only what is played counts.
        for (let k = 0; k < 20; k++) {
          tx.live(1);
          tx.device(k % 2 ? YEAR : -2 * YEAR);
          tx.reopen(k % 3 ? 0 : YEAR, k % 5 === 0);
        }
        return worldNow() - told < tx.DAY;
      };
      const hours = told => (worldNow() - told) / tx.HOUR;
      tx.until(c(), 1);
      // Closed for a year with the question on the screen: it stands there again.
      tx.reopen(YEAR);
      out.unanswered = [taxAsk().includes(c()), c().tax.told];
      taxTold(taxAsk());
      let told = worldNow();
      // The answer is kept at once, also when the game stops there and then.
      tx.reopen(1000, true);
      out.answered = [c().tax.told === told, taxAsk().length];
      const early = twist(told);
      out.jumps = [jailed(c()), early];
      while (!jailed(c()) && hours(told) < 40) tx.turn();
      out.jail = [jailed(c()), hours(told) >= 24 && hours(told) < 25.3];
      const end = c().jail.at;
      tx.reopen(YEAR);
      while (end - worldNow() > tx.DAY) tx.turn();
      twist(0);
      while (jailed(c())) tx.turn();
      const late = (worldNow() - end) / tx.HOUR;
      out.term = [jailed(c()), late >= 0 && late < 1.3, c().owes];
      tx.reopen(0, true);
      tx.reopen(YEAR);
      out.still = [jailed(c()), c().owes];
      return out;
    },
  ),
  'opening the game again never bills anyone twice, or gives a bill back': town(
    1,
    { purses: [1000, 1000, 1000, 1000], next: [30, 30, 30, 30] },
    () => {
      const bill = S.bench[0].tax.at;
      tx.until(S.bench[0], 0.02);
      tx.purses(2000);
      for (let k = 0; k < 4; k++) {
        tx.live(0.4);
        tx.reopen(k * 1e7, k % 2 === 0);
      }
      return { purses: allC().map(purse), next: allC().map(c => (c.tax.at - bill) / tx.DAY) };
    },
  ),
  'many hours at once come to the same as hour by hour': async () => {
    const ends = [];
    for (const how of ['live', 'battle'])
      await withGame({ seed: 'hours' }, async game => {
        await game.found(5);
        await game.evaluate(clock);
        const end = await game.evaluate(how => {
          const all = allC().slice();
          S.def.guards = S.bench.slice(0, 2).map(c => ({ n: c.name, pat: false }));
          tx.until(all[0], 1);
          all.forEach((c, i) => (resident(c).coin = 1000 - 13 * i));
          taxTold(taxAsk());
          // Past the day, in one go or not.
          tx[how](65);
          return all.map(c => [purse(c), c.jail?.debt, c.tax?.at]);
        }, how);
        ends.push(end);
      });
    eq(ends[1], ends[0], 'purses, debts and next bills');
    eq(new Set(ends[0].map(x => !!x[1])).size, 2, 'some paid and some did not');
  },
  'whatever is played, nobody goes unwarned, pays twice, gets away or comes back': async () => {
    const all = {},
      // (What happens in a game is chance: a few more of them, until each thing was seen.)
      enough = () => Object.values(all).every(n => n > 3);
    let n = 0;
    const playOn = async () => {
      while (n < (MORE || 20) || (n < 40 && !enough())) {
        const i = ++n;
        await withGame({ seed: 'any' + i }, async game => {
          await game.found(3);
          await game.evaluate(clock);
          const { wrong, ...did } = await game.evaluate(play, 100);
          eq(wrong, [], `game ${i} (seed any${i})`);
          for (const k in did) all[k] = (all[k] || 0) + did[k];
        });
      }
    };
    await Promise.all([playOn(), playOn(), playOn(), playOn()]);
    if (MORE) console.log('   ', JSON.stringify(all));
    for (const k in all) ok(all[k] > 3, `too few: ${k} ${all[k]}`);
  },
};
