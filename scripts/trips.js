// Whole trips into the Mist, played by the rules alone (no browser), many times with the same
// parties: who comes home, what they bring, where the time goes and what they find on the way.
// Usage: npm run trips                       every party, a few trips each (about a minute)
//        npm run trips -- 40                 40 trips each
//        npm run trips -- 40 one-mage two    only these parties (PARTIES below)
//        npm run trips -- --far=near,half    how far out they are told to go (near, half, far)
//        npm run trips -- --answer=wise      who answers when they ask: none (the default), wise
//                                            (as a sensible player would), first, second
//        npm run trips -- tank+Mage+Archer:1   a party of one's own: who goes, and their stars
//        npm run trips -- --kit=full         with every healing but a healer's (scripts/kits.js)
//        npm run trips -- --from=100         other seeds: trips 100, 101...
//        npm run trips -- --mode=normal      in a Normal town (js/mode.js): the fallen wake hurt
//        npm run trips -- --save             keeps the results in scripts/trips.json
//        npm run trips -- --check            compares with the same trips in scripts/trips.json
// The dice are seeded: the same game plays the same trips, so a change in the numbers comes from a
// change in the game. Few trips tell little: with 16 of a kind, a gap under about 30 in 100 can be
// luck. The trips' food is for all 7 days, with no kits, lantern or frame, and nobody steers.
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { openGame } = require('../tests/rules/lib'),
  { KITS, dress } = require('./kits');

const FILE = path.join(__dirname, 'trips.json');
// Who goes. Each: [role, stars, class, element]; `own` is a new town's own three (one of them 3★).
const PARTIES = {
  own: { n: 'A new town’s own three' },
  two: {
    n: 'Three 2★: tank, healer, Assassin',
    team: [
      ['tank', 2],
      ['healer', 2],
      ['damage', 2, 'Assassin'],
    ],
  },
  'one-mage': {
    n: 'Three 1★: tank, healer, fire Mage',
    team: [
      ['tank', 1],
      ['healer', 1],
      ['damage', 1, 'Mage', 'fire'],
    ],
  },
  'one-assassin': {
    n: 'Three 1★: tank, healer, Assassin',
    team: [
      ['tank', 1],
      ['healer', 1],
      ['damage', 1, 'Assassin'],
    ],
  },
  pair: {
    n: 'Two 1★: tank and healer',
    team: [
      ['tank', 1],
      ['healer', 1],
    ],
  },
};
// A party named by hand: tank+Mage+Archer:1.
const OWN = /^\w+(\+\w+){0,2}:[1-6]$/;
for (const a of process.argv.slice(2).filter(a => OWN.test(a))) {
  const [who, star] = a.split(':');
  PARTIES[a] = {
    n: `${star}★: ${who.split('+').join(', ')}`,
    team: who
      .split('+')
      .map(k =>
        /^[A-Z]/.test(k) ? ['damage', +star, k, ...(k === 'Mage' ? ['fire'] : [])] : [k, +star],
      ),
  };
}
const FAR = ['near', 'half', 'far'];

// Runs inside the game: one trip from the wall to the report.
function play({ team, far, answer, wear }) {
  // The player's answers. wise: what the card shows is all it goes by.
  const reply = (r, how) => {
    const v = globalThis.askView(r);
    if (!v) return;
    const [a, b] = v.answers,
      hp = Math.min(...r.units.filter(u => !u.dead).map(u => u.hp / u.max)),
      can = q => q && !q.off,
      wise = {
        vein: () => (a.odds > 0.75 && (a.odds === 1 || hp > 0.9) ? a : b),
        box: () => (can(a) && (r.mist.boxes || []).length < 2 ? a : b),
        camp: () => (can(a) && r.mist.fatigue >= 50 && hp > 0.9 ? a : b),
        traveler: () => (can(a) && !a.danger ? a : b),
        // (Whoever the guild would not call safe pays for the night ahead.)
        stone: () =>
          can(a) &&
          r.mist.crystals >= 150 &&
          globalThis.tripRisk(
            r.units.filter(u => !u.dead).map(u => u.c),
            far,
          ) > 0.15
            ? a
            : b,
        thick: () => (hp > 0.9 && r.mist.fatigue < 40 ? a : can(b) ? b : null),
        pack: () => (a.odds >= 0.7 ? a : b.odds > 0.75 && hp > 0.9 ? b : null),
      }[v.kind],
      q = how === 'first' ? a : how === 'second' ? b || a : wise ? wise() : a;
    globalThis.askChoose(r, can(q) ? q.k : 'leave');
  };
  const now = Date.now();
  Date.now = () => now; // the world's clock moves only as this says
  TRIP.save.calm = TRIP.save.fight = 1e9; // (nothing here is ever loaded again)
  if (team)
    S.champs = team.map(([role, star, cls, el]) => {
      const c = { name: newName(), role, star, tier: 1, v: 1, rs: 60, hap: 60 };
      if (cls) c.cls = cls;
      if (el) c.el = el;
      addCls(c);
      ensureInv(c);
      return c;
    });
  if (wear) (0, eval)(wear);
  S.res.food = S.res.wood = 60;
  startDungeon(1, { fed: 7, far });
  tripLeave();
  const r = trip(),
    from = S.wt,
    doing = {},
    asked = [],
    days = Array(7).fill(0);
  let was = 0;
  while (trip()) {
    S.wt += 5000 * CLOCK.speed;
    do tripTick();
    while (trip() && r.mist.owed > 0.1);
    const m = r.mist,
      k = m.sleepUntil ? 'sleep' : m.ask ? 'ask' : m.doing || 'wait';
    doing[k] = (doing[k] || 0) + 1;
    days[Math.min(6, Math.floor(hoursOut(r) / 24))] += m.crystals - was;
    was = m.crystals;
    const a = m.ask;
    if (a && a !== asked.at(-1)?.a)
      asked.push({ a, kind: a.kind, at: (S.wt - from) / CLOCK.speed / 60000 });
    if (a && answer !== 'none' && trip()) reply(r, answer);
  }
  const q = S.tripReport,
    fell = r.units.filter(u => u.dead);
  return {
    home: q.home.length,
    of: r.units.length,
    crystals: q.crystals,
    days,
    gear: q.gear.length,
    goods: q.wood + q.stone + q.herbs + q.ore,
    kills: q.kills,
    mins: (S.wt - from) / CLOCK.speed / 60000,
    asleep: doing.sleep || 0,
    doing,
    asked: asked.map(({ kind, at }) => ({ kind, at })),
    answered: r.mist.answered || 0,
    fell: fell.length,
  };
}

const args = process.argv.slice(2),
  opt = (k, or) => (args.find(a => a.startsWith(`--${k}=`)) || `--${k}=${or}`).split('=')[1],
  runs = +(args.find(a => /^\d+$/.test(a)) || 2),
  first = +opt('from', 0),
  answer = opt('answer', 'none'),
  kit = opt('kit', ''),
  mode = opt('mode', 'hardcore'),
  wear = kit && `(${dress})('${kit}')`,
  fars = opt('far', 'far').split(','),
  names = args.filter(a => a in PARTIES),
  wrong = args.filter(
    a =>
      !/^\d+$/.test(a) &&
      !(a in PARTIES) &&
      !/^--(save|check|raw|(far|from|answer|kit|mode)=.+)$/.test(a),
  );
if (kit && !KITS.includes(kit)) throw new Error('--kit knows ' + KITS);
if (wrong.length || fars.some(f => !FAR.includes(f)))
  throw new Error(`Not known: ${[...wrong, ...fars.filter(f => !FAR.includes(f))].join(', ')}`);

async function one(name, far, i) {
  // A thread of its own for every trip, so that none depends on the one before.
  const game = await openGame({ seed: `trips ${name} ${i}` });
  try {
    if (!(await game.evaluate(m => globalThis.chooseMode(m) && globalThis.S.mode === m, mode)))
      throw new Error('no town of the mode ' + mode);
    await game.found(0);
    return await game.evaluate(play, { team: PARTIES[name].team, far, answer, wear });
  } finally {
    await game.close();
  }
}
const mean = (list, of) => list.reduce((n, x) => n + of(x), 0) / (list.length || 1),
  round = (n, k = 1) => Math.round(n * k) / k;
function sum(trips) {
  const back = trips.filter(r => r.home),
    doing = {},
    gaps = trips.flatMap(r => r.asked.slice(1).map((a, i) => a.at - r.asked[i].at));
  for (const r of trips) for (const k in r.doing) doing[k] = (doing[k] || 0) + r.doing[k];
  const all = Object.values(doing).reduce((a, b) => a + b, 0),
    kinds = {};
  for (const r of trips) for (const a of r.asked) kinds[a.kind] = (kinds[a.kind] || 0) + 1;
  return {
    trips: trips.length,
    all: trips.filter(r => r.home === r.of).length,
    some: trips.filter(r => r.home && r.home < r.of).length,
    nobody: trips.length - back.length,
    crystals: Math.round(mean(back, r => r.crystals)), // of those that came home
    each: Math.round(mean(trips, r => r.crystals)), // of all, a lost party's being nothing
    days: [0, 1, 2, 3, 4, 5, 6].map(d => Math.round(mean(back, r => r.days[d]))),
    gear: round(
      mean(back, r => r.gear),
      10,
    ),
    goods: Math.round(mean(back, r => r.goods)),
    kills: Math.round(mean(back, r => r.kills)),
    mins: Math.round(mean(back, r => r.mins)),
    doing: Object.fromEntries(
      Object.entries(doing)
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => [k, round(n / all, 100)]),
    ),
    asked: round(
      mean(back, r => r.asked.length),
      10,
    ),
    // Minutes of play from one question to the next: the usual, and the shortest there was.
    apart: gaps.length
      ? [
          round(
            mean(gaps, g => g),
            10,
          ),
          round(Math.min(...gaps), 10),
        ]
      : [],
    kinds,
    // Trip by trip, so that --check can compare the very same ones: how many came home, with what.
    list: trips.map(r => [r.home, r.crystals]),
  };
}

(async () => {
  const list = names.length ? names : Object.keys(PARTIES),
    jobs = list.flatMap(p =>
      fars.flatMap(f => Array.from({ length: runs }, (_, i) => [p, f, first + i])),
    ),
    done = {};
  const key = (p, f) =>
    (f === 'far' ? p : `${p}:${f}`) + (answer === 'none' ? '' : `:${answer}`) + (kit && `:${kit}`);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(4, os.cpus().length)) }, async () => {
      while (next < jobs.length) {
        const [p, f, i] = jobs[next++];
        ((done[key(p, f)] ||= [])[i - first] = await one(p, f, i)).i = i;
      }
    }),
  );
  const out = {};
  for (const p of list)
    for (const f of fars) {
      const s = (out[key(p, f)] = sum(done[key(p, f)])),
        pct = x => Math.round(x * 100) + '%';
      console.log(
        `${PARTIES[p].n}, ${f}${answer === 'none' ? '' : ', answered: ' + answer}: all home ${s.all}/${s.trips}, some ${s.some}, nobody ${s.nobody}\n` +
          `   ◆ ${s.crystals} when home (${s.each} over all trips; by day ${s.days.join(' ')}), gear ${s.gear}, goods ${s.goods}, slain ${s.kills}, ${s.mins} min of play\n` +
          `   ${Object.entries(s.doing)
            .map(([k, n]) => `${k} ${pct(n)}`)
            .join(', ')}` +
          (s.asked
            ? `\n   asked ${s.asked} times a trip, ${s.apart[0]} min apart (least ${s.apart[1]}): ${Object.entries(
                s.kinds,
              )
                .map(([k, n]) => `${k} ${round(n / s.trips, 10)}`)
                .join(', ')}`
            : ''),
      );
    }
  if (args.includes('--save')) {
    const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
    fs.writeFileSync(FILE, JSON.stringify({ ...was, ...out }, null, 2) + '\n');
    console.log('Saved to scripts/trips.json');
  }
  if (args.includes('--raw')) console.log(JSON.stringify(done));
  if (args.includes('--check')) check(out);
})();

// Compares with the saved results, the same trips in both. If nothing changed they are equal; with
// so few trips only a large move means anything.
function check(now) {
  const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {},
    home = l => l.filter(x => x[0]).length,
    brought = l => Math.round(mean(l, x => x[1]));
  let moved = 0;
  for (const k in now) {
    const n = Math.min(was[k]?.list.length || 0, now[k].list.length);
    if (!n || first) {
      console.log(`${k}: no such trips saved to compare with`);
      continue;
    }
    const [a, b] = [was[k].list.slice(0, n), now[k].list.slice(0, n)],
      same = JSON.stringify(a) === JSON.stringify(b),
      big =
        n >= 10 &&
        (Math.abs(home(a) - home(b)) / n > 0.3 ||
          Math.abs(brought(b) / (brought(a) || 1) - 1) > 0.25);
    if (big) moved++;
    console.log(
      `${big ? '⚠️ ' : ''}${k}: ${same ? 'the very same trips' : `someone home ${home(a)}/${n} → ${home(b)}/${n}, ◆ over all trips ${brought(a)} → ${brought(b)}`}`,
    );
  }
  if (moved) console.log(`::warning title=Trips moved::${moved} of the parties`);
}
