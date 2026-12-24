// The Mist's fight report: single fights as a party meets them on a trip, played by the rules alone
// (no browser), many times with the same dice. Who wins, who dies to what, and what is left after.
// Usage: npm run balance:mist                  every row, 20 fights each
//        npm run balance:mist -- 60 own two    60 fights each, only these parties (PARTIES below)
//        npm run balance:mist -- --rows        prints every row, not only the summaries
//        npm run balance:mist -- --whole       keeps the whole field's monsters (slower)
//        npm run balance:mist -- --round=0.5   bosses walk half their round (TRIP.round), 0: none
//        npm run balance:mist -- --save        also keeps the results in scripts/balancemist.json
//        npm run balance:mist -- --check       compares with scripts/balancemist.json
// Each fight is a trip that has just begun, with the party, rested, set down in front of one of the
// Mist's own packs. Fight number i has the same field, pack and dice for every party and player, so
// two rows can be compared; no fight depends on the one before, so some rows alone give the same
// numbers as all of them. It says nothing about tiredness, hunger or one fight after another.
// 20 fights still leave a lot to luck (up to 20 points either way): judge a change by hundreds.
/* global town, setDice, balanceParty, balancePerson -- put into the game by the code below */
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { openGame } = require('../tests/rules/lib'),
  { person, party } = require('./balanceplayer'),
  compare = require('./balancecheck');

const FILE = path.join(__dirname, 'balancemist.json'),
  THIRD = ['Archer', 'Assassin', 'Brawler', 'Mage', 'Necromancer', 'enhancer', 'sabotager'],
  // Who goes: stars, second and third champion beside a tank; `own` is a new town's own three.
  PARTIES = {
    own: { n: "The new town's own three" },
    ...Object.fromEntries(
      THIRD.map(k => [k, { n: `1★ tank, healer, ${k}`, team: [1, 'healer', k] }]),
    ),
    unhealed: { n: '1★ tank, Assassin, Mage (no healer)', team: [1, 'Assassin', 'Mage'] },
    two: { n: '2★ tank, healer, Assassin', team: [2, 'healer', 'Assassin'] },
  },
  LANDS = { woods: 'Woods', frost: 'Ice' },
  // What they meet: a pack of the zone (1 by the wall, 4 the deepest), its boss, or what an ambush
  // sends at them where they landed: one hunter by day, two by night (all that night changes).
  MEETS = {
    1: 'zone 1',
    2: 'zone 2',
    3: 'zone 3',
    4: 'zone 4',
    boss: 'the boss',
    day: 'ambush by day',
    night: 'ambush by night',
  },
  WHO = ['person', 'careless'],
  // The careless one leads these too; the other parties are there to compare the third champion.
  BOTH = ['own', 'Assassin', 'unhealed', 'two'],
  MOVE = { won: 0.2, deaths: 0.6, hp: 0.2 };

// ---------- inside the game ----------
// Once in each game: the dice can be set again, and the town as founded is kept to go back to.
const dice = () => {
  let a = 1,
    roll = () => (a = (a * 48271) % 2147483647) / 2147483647; // until the rules have loaded
  Math.random = () => roll();
  globalThis.setDice = seed => void (roll = seededRng(seed));
};
const ready = round => {
  if (round != null) TRIP.round = round;
  const now = Date.now();
  Date.now = () => now;
  TRIP.save.calm = TRIP.save.fight = 1e9; // (nothing here is ever loaded again)
  globalThis.town = JSON.stringify(S);
};
/** Fight number i of one row. */
const fight = ({ i, team, land, meet, who, whole }) => {
  const STEP = 0.05,
    LIMIT = 240, // seconds: a party that cannot finish a pack in this has not won
    fresh = i * 7919 + 13;
  setS(JSON.parse(town));
  RUN.busy = RUN.hold = false;
  setDice(fresh);
  if (team) balanceParty([1, team[0], team[2], team[1]]);
  S.res.food = 60;
  // The same dice from here on, whatever making the party took.
  setDice(fresh + 1);
  startDungeon(1, { fed: 1 });
  const zone = +meet || 0,
    here = g => g.hx >= R.map.divide === (land === 'frost'),
    ambush = meet === 'day' || meet === 'night',
    packs = [
      ...new Set(
        R.gobs
          .filter(g => !g.boss && here(g) && band(R.map, R.map.camps[g.camp]) === zone - 1)
          .map(g => g.camp + '|' + g.pack),
      ),
    ],
    id = packs[i % packs.length];
  const stand = p =>
    R.units.forEach((u, k) => Object.assign(u, { x: p.x + (k - 1) * 26, y: p.y, home: null }));
  let foes;
  if (ambush) {
    // On the right side of the border, where trips land.
    if (here({ hx: R.lead.x }) === false)
      stand({ x: R.lead.x + (land === 'frost' ? 1 : -1) * R.map.divide, y: R.lead.y });
    foes = dispatchHunt(R, R.units, meet === 'night' ? 2 : 1);
  } else {
    foes = R.gobs.filter(g => here(g) && (g.boss ? meet === 'boss' : g.camp + '|' + g.pack === id));
    // In front of them, just out of their sight, as far from everyone else as can be. From the
    // wall's side if that is as good: it is where a party comes from.
    const mid = {
        x: foes.reduce((n, g) => n + g.x, 0) / foes.length,
        y: foes.reduce((n, g) => n + g.y, 0) / foes.length,
      },
      spots = [0, 1, -1, 2, -2, 3, -3, 4]
        .map(k => ({
          x: mid.x + Math.sin((k * Math.PI) / 4) * 260,
          y: mid.y + Math.cos((k * Math.PI) / 4) * 260,
        }))
        .filter(p => p.x > 60 && p.y > 60 && p.x < R.map.w - 60 && p.y < R.map.h - 30),
      room = p =>
        Math.min(
          250,
          ...R.gobs.filter(g => !foes.includes(g)).map(g => Math.hypot(g.x - p.x, g.y - p.y)),
        ),
      best = Math.max(...spots.map(room));
    stand(spots.find(p => room(p) === best));
  }
  R.mist.rollAt = 1e9; // no other ambush meanwhile
  // Whoever is far out of reach is left out: they change nothing and cost a third of the time.
  if (!whole) R.gobs = R.gobs.filter(g => rdist(g, R.lead) < 900);
  byItself(R, false);
  const living = () => foes.filter(g => !g.dead),
    // Nobody awake: on to the nearest of them.
    think = balancePerson(who === 'person', u => {
      const g = raidNearestGob(u, living());
      if (g && (!R.dest || rdist(R.dest, g) > 30)) delveTap(g.x, g.y);
    }),
    r = R;
  let steps = 0;
  while (!r.over && r.units.some(u => !u.dead) && steps * STEP < LIMIT) {
    if (!living().length && !raidAggro().length) break;
    if (steps % 5 === 0) think();
    raidStep(STEP);
    RUN.hold = false;
    steps++;
  }
  const up = r.units.filter(u => !u.dead),
    share = (k, m) => r.units.reduce((n, u) => n + (u.dead ? 0 : u[k] / u[m]), 0) / r.units.length,
    out = {
      won: up.length > 0 && !living().length,
      out: up.length > 0 && living().length > 0, // of time
      deaths: r.units.length - up.length,
      hp: share('hp', 'max'),
      mp: share('mp', 'mmax'),
      secs: steps * STEP,
      // Whether a boss came to a fight that was not his.
      joined: meet !== 'boss' && r.gobs.some(g => g.boss && (g.dead || g.aggro)),
      fell: r.units.filter(u => u.dead).map(u => [u.c.cls || u.c.role, u.foe || 'unknown']),
    };
  raidForget();
  return out;
};

// ---------- the report ----------
const args = process.argv.slice(2),
  n = +(args.find(a => /^\d+$/.test(a)) || 20),
  round = args.filter(a => a.startsWith('--round=')).map(a => +a.slice(8))[0],
  names = args.filter(a => a in PARTIES),
  whoLeads = p => WHO.filter(who => who === 'person' || BOTH.includes(p)),
  parties = names.length ? names : Object.keys(PARTIES),
  wrong = args.filter(
    a => !/^\d+$/.test(a) && !(a in PARTIES) && !/^--(save|check|rows|whole|round=[\d.]+)$/.test(a),
  );
if (wrong.length) {
  console.error(
    `Not known: ${wrong.join(', ')}. The parties are: ${Object.keys(PARTIES).join(', ')}`,
  );
  process.exit(1);
}
const cases = parties.flatMap(p =>
    whoLeads(p).flatMap(who =>
      Object.keys(LANDS).flatMap(land =>
        Object.keys(MEETS).map(meet => ({ p, who, land, meet, k: [land, meet, p, who].join(':') })),
      ),
    ),
  ),
  named = k => {
    const [land, meet, p, who] = k.split(':');
    return `${LANDS[land]}, ${MEETS[meet]}: ${PARTIES[p].n}, ${who}`;
  },
  /** @type {Record<string, any[]>} */
  got = Object.fromEntries(cases.map(c => [c.k, []]));

// Every fight number i, in a game of its own (so the new town's own three differ).
async function play(i) {
  const game = await openGame({ init: dice });
  try {
    await game.evaluate(`() => setDice(${i + 1})`);
    await game.found(0);
    await game.evaluate(ready, round);
    await game.evaluate(person);
    await game.evaluate(`() => { globalThis.balanceParty = ${party}; }`);
    for (const { k, p, who, land, meet } of cases)
      got[k][i] = await game.evaluate(fight, {
        i,
        team: PARTIES[p].team,
        who,
        land,
        meet,
        whole: args.includes('--whole'),
      });
  } finally {
    const errors = await game.close();
    if (errors.length) throw new Error(errors.slice(0, 3).join(' | '));
  }
}

const pct = x => Math.round(x * 100) + '%',
  mean = (list, k) => list.reduce((a, r) => a + r[k], 0) / (list.length || 1),
  sum = list => ({
    won: +mean(list, 'won').toFixed(3),
    deaths: +mean(list, 'deaths').toFixed(2),
    hp: +mean(list, 'hp').toFixed(2),
    mp: +mean(list, 'mp').toFixed(2),
    secs: Math.round(mean(list, 'secs')),
  }),
  line = r =>
    `won ${pct(r.won)}, deaths ${r.deaths}, health left ${pct(r.hp)}, mana ${pct(r.mp)}, ${r.secs}s`,
  // All fights of the cases that fit.
  all = fits => cases.filter(fits).flatMap(c => got[c.k]);

function print(out) {
  if (args.includes('--rows')) for (const k in out) console.log(`${named(k)}: ${line(out[k])}`);
  for (const p of parties) {
    console.log(`\n${PARTIES[p].n}`);
    for (const who of whoLeads(p)) {
      console.log(`  ${who}, all fights: ${line(sum(all(c => c.p === p && c.who === who)))}`);
    }
    for (const land in LANDS)
      console.log(
        `  ${LANDS[land]}, won and deaths per fight, person${BOTH.includes(p) ? ' (careless)' : ''}: ` +
          Object.keys(MEETS)
            .map(meet => {
              const [a, b] = whoLeads(p).map(who => out[[land, meet, p, who].join(':')]);
              return (
                `${MEETS[meet]} ${pct(a.won)} ${a.deaths}` +
                (b ? ` (${pct(b.won)} ${b.deaths})` : '')
              );
            })
            .join(', '),
      );
  }
  const thirds = parties
    .filter(p => THIRD.includes(p))
    .map(p => ({ p, ...sum(all(c => c.p === p && c.who === 'person')) }))
    .sort((a, b) => a.deaths - b.deaths || b.hp - a.hp);
  if (thirds.length > 1) {
    console.log('\nThe best third champion at 1★ (fewest deaths, all fights, person):');
    thirds.forEach((r, i) => console.log(`  ${i + 1}. ${r.p}: ${line(r)}`));
  }
  console.log('\nPack fights a boss walked into:');
  for (const meet of ['1', '2', '3', '4'])
    console.log(
      `  ${MEETS[meet]}: ${Object.keys(LANDS)
        .map(
          l =>
            `${LANDS[l]} ${pct(
              mean(
                all(c => c.meet === meet && c.land === l),
                'joined',
              ),
            )}`,
        )
        .join(', ')}`,
    );
  const fell = {};
  for (const r of all(() => true))
    for (const [whom, by] of r.fell) {
      const f = (fell[by] ||= { n: 0, whom: {} });
      f.n++;
      f.whom[whom] = (f.whom[whom] || 0) + 1;
    }
  console.log('\nWhat killed whom:');
  for (const [by, f] of Object.entries(fell).sort((a, b) => b[1].n - a[1].n))
    console.log(
      `  ${by} ${f.n}: ${Object.entries(f.whom)
        .sort((a, b) => b[1] - a[1])
        .map(([w, k]) => `${w} ${k}`)
        .join(', ')}`,
    );
}

(async () => {
  const from = Date.now();
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism(), n)) }, async () => {
      while (next < n) await play(next++);
    }),
  );
  const out = Object.fromEntries(cases.map(c => [c.k, sum(got[c.k])]));
  print(out);
  const slow = all(r => r).filter(r => r.out).length;
  if (slow) console.log(`\n${slow} fights had no end within the time.`);
  console.log(`\n${cases.length * n} fights in ${Math.round((Date.now() - from) / 1000)}s`);
  if (args.includes('--save') && round == null) {
    const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {},
      rows = Object.entries({ ...was, ...out }).map(
        ([k, r]) => `  ${JSON.stringify(k)}: ${JSON.stringify(r)}`,
      );
    fs.writeFileSync(FILE, `{\n${rows.join(',\n')}\n}\n`);
    console.log('Saved to scripts/balancemist.json');
  }
  if (args.includes('--check'))
    compare({
      title: 'The Mist',
      file: FILE,
      save: 'npm run balance:mist -- --save',
      now: out,
      named,
      move: MOVE,
      brief: true,
      columns: [
        ['won', 'Won', pct],
        ['deaths', 'Deaths', x => x],
        ['hp', 'Health left', pct],
        ['mp', 'Mana left', pct],
        ['secs', 'Length', x => x + 's'],
      ],
    });
})().catch(e => {
  console.error(e);
  process.exit(1);
});
