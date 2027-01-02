// A Guardian's three paths beside each other, beside a Guardian on none, and beside a healer's worth,
// by the rules alone: the goblin town and the goblin road (both dungeon level 1), the Guardian set to
// level 15, 30 and 40, their two companions at level 1. NOT the deeper levels, where a Guardian of
// these levels belongs: it says how the paths stand to each other, not whether they are right there.
// Against today's goblins such a Guardian hardly loses health, so the same goblins stand here a second
// time, stronger in health and blows (the same for every row of a level).
// Usage: npm run paths                 20 battles and 20 trips a row
//        npm run paths -- 60           so many of each
//        npm run paths -- 20 town      only the town (or: road)
//        npm run paths -- 60 hard      only against the stronger goblins
//        npm run paths -- foes=3       other strengths for the second time
//        npm run paths -- mage         a Mage's paths: there all three of the party have the level (they
//                                      need it against such goblins), and the Mage acts by themselves
//        npm run paths -- archer       an Archer's, the same way (or: assassin)
//        npm run paths -- healer       a healer's paths, the same way, beside an Archer in their place
// The dice are seeded, but each row deals other battles: with 20 a share near one half can be off by
// 22 in 100 through luck alone, with 60 by 13. The Guardian is led by the balance report's careless
// player (scripts/balanceplayer.js), who uses every skill and does not step out of red circles.
const { openGame } = require('../tests/rules/lib'),
  { person, party, battle } = require('./balanceplayer'),
  { trip } = require('./road');

const args = process.argv.slice(2),
  N = +(args.find(a => /^\d+$/.test(a)) || 20),
  hard = args.includes('hard'),
  only = args.find(a => a === 'town' || a === 'road'),
  FOES = args.find(a => a.startsWith('foes='))?.slice(5),
  JOBS = Math.max(1, Math.min(4, require('os').availableParallelism())),
  LEVELS = [15, 30, 40],
  // (A class of damage dealer: theirs are the paths to measure.)
  HEALER = args.includes('healer'),
  CLS = args.includes('mage')
    ? 'Mage'
    : args.includes('archer')
      ? 'Archer'
      : args.includes('assassin')
        ? 'Assassin'
        : HEALER
          ? 'Healer'
          : '',
  WAYS = {
    Mage: ['none', 'hellbinder', 'veilweaver', 'storm_thief'],
    Archer: ['none', 'rainwright', 'gatekite', 'stillstring'],
    Assassin: ['none', 'stitchknife', 'hushsteel', 'gloamstep'],
    Healer: ['none', 'sun_cantor', 'briarsage', 'red_doctor', 'Archer'],
    '': ['none', 'vanguard', 'revenant', 'gravewarden'],
  }[CLS],
  // How much stronger the goblins are the second time, by the level.
  MORE = CLS ? { 15: 2, 30: 3, 40: 3.5 } : { 15: 1.5, 30: 1.75, 40: 2 };

/** Sets the one measured to this level and path. All know Second Wind and carry the same gear. */
const dress = ([way, lv, cls]) => {
  const c = S.champs[cls === 'Healer' ? 1 : cls ? 2 : 0];
  S.champs[0].tskills = ['wind'];
  for (const o of cls ? S.champs : [c]) setFloor(o, lv - 1);
  if (pathLevel(c) !== lv) throw new Error('Expected level ' + lv + ', not ' + pathLevel(c));
  if (way === 'none' || way === 'Archer') return;
  if (!choosePath(c, way)) throw new Error('No path ' + way);
  // (The first of its two masteries.)
  if (lv >= PATH_LV.mastery) chooseMastery(c, Object.keys(PATHS[way].masteries)[0]);
};

async function play({ where, lv, way, second, more }) {
  const game = await openGame({
      // (The same dice for every path of a row's kind.)
      seed: ['paths', where, lv, second, more].join(),
      init: () => {
        if (!window.location) window.location = { search: '?road=goblins' };
      },
    }),
    out = [];
  try {
    await game.found(2);
    await game.evaluate(person);
    await game.evaluate(m => {
      globalThis.balanceFoes = m;
      ROADS.goblins.foes = ROADS.goblins.foes.map(f => ({ hp: f.hp * m, atk: f.atk * m }));
    }, more);
    for (let i = 0; i < N; i++) {
      await game.evaluate(party, [
        1,
        1,
        CLS && !HEALER ? CLS : 'Assassin',
        way === 'Archer' ? way : second,
      ]);
      await game.evaluate(dress, [way, lv, CLS]);
      if (where === 'town') out.push(await game.evaluate(battle, [1, 'careless']));
      else {
        const r = await game.evaluate(trip, ['careless', i % 2 === 1, false, false]);
        out.push({
          won: r.area === 2,
          deaths: r.dead.at(-1) || 0,
          secs: r.secs[0] + r.secs[1],
          late: r.late,
        });
      }
    }
  } finally {
    await game.close();
  }
  const mean = f => out.reduce((a, x) => a + f(x), 0) / N;
  return {
    won: Math.round(100 * mean(x => +x.won)) + '%',
    fell: mean(x => x.deaths).toFixed(2),
    lost: where === 'town' ? mean(x => x.hurt).toFixed(1) : '-',
    secs: Math.round(mean(x => x.secs)),
  };
}

(async () => {
  const rows = [];
  for (const where of ['town', 'road'].filter(w => !only || w === only))
    for (const lv of LEVELS)
      for (const more of hard ? [+(FOES || MORE[lv])] : [1, +(FOES || MORE[lv])])
        for (const second of HEALER ? ['healer'] : ['healer', 'Archer'])
          for (const way of WAYS) rows.push({ where, lv, way, second, more });
  const done = Array(rows.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: JOBS }, async () => {
      while (next < rows.length) {
        const i = next++;
        done[i] = await play(rows[i]);
      }
    }),
  );
  console.log(
    `${N} each. won: the town won, or the town reached by road; fell: champions fallen a time, of 3;\n` +
      'lost: full health bars the party lost in all; secs: game seconds. Dungeon level 1 only.',
  );
  rows.forEach((r, i) => {
    if (i % WAYS.length === 0)
      console.log(
        `\n${r.where}, ${CLS ? 'all at' : 'Guardian'} level ${r.lv}, goblins x${r.more}, ${HEALER ? 'the healer (Archer: one in their place)' : r.second === 'healer' ? 'with a healer' : 'no healer (an Archer)'}`,
      );
    const d = done[i];
    console.log(
      `  ${r.way.padEnd(12)} won ${d.won.padStart(4)}  fell ${d.fell}  lost ${d.lost.padStart(5)}  secs ${d.secs}`,
    );
  });
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
