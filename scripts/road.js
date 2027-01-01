// The goblin road (js/road.js) walked many times by the rules alone, from South Gate to the goblin town, by the players
// of the balance report (scripts/balanceplayer.js): how often somebody falls in each area, or the whole party.
// They keep to the road (half of them by the side track), rest after each fight and leave the finds be.
// Usage: npm run road                      four parties, 40 trips each (about a minute)
//        npm run road -- 100 1:Mage:careless 3:Archer:person     so many trips each; stars:third champion:player
//        npm run road -- 1:Mage:careless:side      the same party by the side paths (js/roadside.js)
//        npm run road -- town              the goblin town at the end of it too (much slower)
//        npm run road -- foes='[{"hp":1,"atk":1},{"hp":1,"atk":1}]'    other strengths, for this run only
//        npm run road -- mode=normal       a Normal town (js/mode.js): the fallen wake hurt, else the same
//        npm run road -- area=greywatch    an area on trial (ROAD_TRIALS in js/roadtable.js) in place of the road: by
//                                          its road, by its second road (every other trip) and, ":side", its side path
// The dice are seeded. With 40 trips a share near one half can be off by 15 in 100 through luck alone, with 100 by 10.
const { openGame } = require('../tests/rules/lib'),
  { person, party } = require('./balanceplayer');

const args = process.argv.slice(2),
  count = +(args.find(a => /^\d+$/.test(a)) || 40),
  town = args.includes('town'),
  mode = args.includes('mode=normal') ? 'normal' : 'hardcore',
  foes = args.find(a => a.startsWith('foes='))?.slice(5),
  area = args.find(a => a.startsWith('area='))?.slice(5) || '',
  asked = args.filter(a => /^\d:/.test(a)),
  rows = asked.length
    ? asked
    : [
        '1:Assassin:person',
        '1:Assassin:careless',
        '1:Mage:careless',
        '3:Assassin:careless',
        // By the side paths (the bank path, the Briar Walk): rows of their own.
        '1:Assassin:person:side',
        '1:Assassin:careless:side',
        '1:Mage:careless:side',
        '3:Assassin:careless:side',
      ];

/* global balancePerson -- put into the game by person() */
/** One trip, in the game. */
const trip = ([who, east, toTheEnd, side]) => {
  delete S.road;
  delete S.opening;
  RUN.busy = false;
  if (!roadSetOut()) throw new Error('They could not set out.');
  const all = R.units.length,
    fallen = () => all - R.units.filter(u => !u.dead).length,
    out = { all, area: 0, dead: [], secs: [0, 0, 0], killed: [0, 0, 0], won: false, late: false };
  const think = balancePerson(who === 'person', u => {
    if (raidAlive().some(o => o.hp / o.max < 0.97 || o.mp / o.mmax < 0.9))
      return void (R.dest = null);
    if (R.road) {
      if (R.dest) return;
      // (An area on trial joins nothing: its way out leads home.)
      if (roadNear(R.map.exit)) {
        if (!R.road.trial) roadTravel(false);
        else if (roadCalm()) {
          out.dead[0] = fallen();
          out.home = roadTravel(true);
        }
      } else roadWalk(false, east, side);
      return;
    }
    const camp = R.map.camps.find(k => !k.freed && !k.side),
      g =
        camp &&
        raidNearestGob(
          u,
          R.gobs.filter(o => o.camp === camp.i),
        );
    if (g && (!R.dest || rdist(R.dest, g) > 30)) delveTap(g.x, g.y);
  });
  let steps = 0;
  for (; R && !R.over && steps < 60000; steps++) {
    if (steps % 5 === 0) {
      const here = R;
      think();
      if (out.home) break;
      if (R !== here) {
        out.dead[out.area] = fallen();
        out.area = R.road ? R.road.i : 2;
        if (out.area === 2 && !toTheEnd) break;
        continue;
      }
      if (R.won) {
        out.won = true;
        raidFinish(true);
        break;
      }
    }
    raidStep(0.05);
    out.secs[out.area] += 0.05;
    out.killed[out.area] = R.killed;
  }
  out.late = steps >= 60000;
  if (!out.home && (out.area < 2 || toTheEnd)) out.dead[out.area] = fallen();
  raidForget();
  RUN.busy = false;
  return out;
};

async function play(row) {
  const [star, third, who, way] = row.split(':'),
    game = await openGame({
      seed: 'road' + row,
      init: area
        ? `() => {
        if (!window.location) window.location = { search: '?road=${area.replace(/\W/g, '')}' };
      }`
        : () => {
            if (!window.location) window.location = { search: '?road=goblins' };
          },
    }),
    trips = [];
  try {
    await game.evaluate(m => chooseMode(m), mode);
    await game.found(2);
    await game.evaluate(person);
    if (foes) await game.evaluate(f => void (ROADS.goblins.foes = f), JSON.parse(foes));
    for (let i = 0; i < count; i++) {
      await game.evaluate(party, [1, +star, ...third.split('+')]);
      trips.push(await game.evaluate(trip, [who, i % 2 === 1, town, way === 'side']));
    }
  } finally {
    await game.close();
  }
  const share = f => Math.round((100 * trips.filter(f).length) / trips.length) + '%',
    mean = f => (trips.reduce((a, x) => a + f(x), 0) / trips.length).toFixed(1),
    fell = i => x => x.dead.length > i && x.dead[i] > (i ? x.dead[i - 1] : 0);
  if (area)
    return {
      party: row,
      'someone fell': share(x => (x.home ? x.dead[0] > 0 : true)),
      'party lost': share(x => !x.home && !x.late),
      'all home alive': share(x => x.home && !x.dead[0]),
      seconds: mean(x => x.secs[0]),
      killed: mean(x => x.killed[0]),
      'never ended': trips.filter(x => x.late).length,
    };
  return {
    party: row,
    'someone fell, Fields': share(fell(0)),
    'someone fell, Wood': share(fell(1)),
    'party lost, Fields': share(x => x.area === 0),
    'party lost, Wood': share(x => x.area === 1),
    'all alive at the town': share(x => x.area === 2 && !x.dead[1]),
    ...(town ? { 'town won': share(x => x.won) } : {}),
    seconds: mean(x => x.secs[0]) + ' + ' + mean(x => x.secs[1]),
    killed: mean(x => x.killed[0]) + ' + ' + mean(x => x.killed[1]),
    'never ended': trips.filter(x => x.late).length,
  };
}
const report = async () => {
  const out = await Promise.all(rows.map(play));
  for (const { party, ...o } of out) {
    console.log(party + ' (' + count + ' trips)');
    for (const k in o) console.log('  ' + k + ': ' + o[k]);
  }
  process.exit(0);
};
module.exports = { trip };
if (require.main === module)
  report().catch(e => {
    console.error(e);
    process.exit(1);
  });
