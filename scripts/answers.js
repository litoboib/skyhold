// Small questions to the game's rules with their exact answers, for the same rules written again in
// another engine (docs/proposals/GODOT_MOVE.md): a whole battle never comes out the same there, but one
// blow, one price or one path must. Writes dist/answers.json: a list of
//   { rule, ask, answer }     rule: the function's name in js/; ask: what it was given
// Numbers are written in full. Compare whole numbers exactly and others to one part in a billion;
// the dice must be the same to the last digit. Run: npm run answers [-- where to]
// Only the goblin town (dungeon level 1) is asked about, the owner's choice.
const fs = require('fs'),
  path = require('path');
const { openGame } = require('../tests/rules/lib');
const out = path.resolve(process.argv[2] || path.join(__dirname, '../dist/answers.json'));

/** Runs inside the game. */
const ask = () => {
  const list = [],
    note = (rule, ask, answer) => list.push(JSON.parse(JSON.stringify({ rule, ask, answer })));
  // ---------- the dice, and what stands on them ----------
  const many = (seed, n) => {
    const die = seededRng(seed);
    return Array.from({ length: n }, die);
  };
  note('seededRng', { seed: 1, rolls: 10000 }, many(1, 10000));
  for (const seed of [0, -1, 7331, 2147483647, -2147483648])
    note('seededRng', { seed, rolls: 20 }, many(seed, 20));
  for (const n of [1, 2, 3, 7, 12]) {
    const from = Array.from({ length: n }, (_, i) => i);
    note(
      'shuffle',
      { seed: n, list: from.slice() },
      withDice(n, () => shuffle(from.slice())),
    );
  }
  // Equal things keep their order when sorted: Godot's own sort does not promise it.
  const people = [3, 1, 2, 1, 3, 2, 1, 2, 3, 1, 1, 2, 3, 3, 2, 1, 2, 1, 3, 2].map((rank, at) => ({
    rank,
    at,
  }));
  note(
    'sort',
    { by: 'rank', list: people.map(p => ({ ...p })) },
    people.slice().sort((a, b) => a.rank - b.rank),
  );
  // ---------- champions ----------
  const who = (role, cls, star, lv, more = {}) => ({
    ...{ name: 'Aria', role, star, tier: 1, v: 1, lv, rs: 50, hap: 60, ...more },
    ...(cls ? { cls } : {}),
  });
  for (const [role, cls] of [
    ['tank'],
    ['healer'],
    ['enhancer'],
    ['sabotager'],
    ...CLASSES.map(c => ['damage', c]),
  ])
    for (const [star, lv, more] of [
      [1, 1],
      [1, 12],
      [2, 1, { rs: 80 }],
      [3, 30, { v: 1.07 }],
      [3, 5, { born: 1 }],
    ]) {
      const c = who(role, cls, star, lv, more);
      note('stats', c, stats(c));
    }
  // ---------- prices ----------
  for (const k in BLD)
    for (const l of [0, 1, 4, 9]) if (BLD[k].c) note('bcost', [k, l], bcost(k, l));
  for (const n of [0, 0.1, 1.0001, 2.0004, 7.3, 1000]) note('price', [n], price(n));
  for (const [hp, max] of [
    [0, 100],
    [33, 140],
    [139, 140],
    [140, 140],
  ])
    note(
      'repCost',
      [{ wood: 100, stone: 70 }, hp, max],
      repCost({ wood: 100, stone: 70 }, hp, max),
    );
  // ---------- the goblin town ----------
  note('mon', [1], mon(1));
  for (const kind in MONSTER)
    if (FAMILY.Goblins.roster.some(r => r[0] === kind))
      note('hitChance', { acc: RAID.acc, kind }, hitChance(RAID.acc, agiOf(kind, 'Goblins')));
  S.champs = [who('tank', '', 1, 1), who('healer', '', 1, 1, { name: 'Bren' })];
  S.champs.push(who('damage', 'Archer', 1, 1, { name: 'Cole' }));
  S.bench = [];
  S.champs.forEach(c => ensureInv(c));
  S.started = true;
  withDice(1, () => startDungeon(1));
  const { w, h, cols, rows, grid } = R.map;
  note('levelMap', [1], { w, h, cols, rows, grid: [...grid].map(x => +!!x).join('') });
  withDice(11, () => {
    const spot = () => ({ x: rnd(w), y: rnd(h) });
    for (let i = 0; i < 60; i++) {
      const a = spot(),
        b = spot(),
        hero = { x: a.x, y: a.y, c: S.champs[0] };
      note('dWalk', [a.x, a.y, true], !!dWalk(a.x, a.y, true));
      note('dSnap', [a.x, a.y, true], dSnap(a.x, a.y, true));
      note('dClear', [a, b], !!dClear(a, b));
      note('dPath', [{ ...a, champion: true }, b.x, b.y], dPath(hero, b.x, b.y));
      note('turn', [a.x / 100, b.x / 100], turn(a.x / 100, b.x / 100));
    }
  });
  // One blow on a champion: what is left, with armour and while bracing behind a shield.
  const u = R.units[0],
    was = { ...u };
  for (const def of [0, 3, 11])
    for (const d of [0.4, 5, 12.5, 27])
      for (const wall of [0, 2]) {
        Object.assign(u, was, { hp: 500, max: 500, def, wall, sh: 0, bub: 0, calm: 9 });
        raidHurtUnit(u, d, R.gobs[0], '');
        note('raidHurtUnit', { hp: 500, def, wall, blow: d }, 500 - u.hp);
      }
  return list;
};

(async () => {
  const game = await openGame({ seed: 'answers' }),
    list = await game.evaluate(ask),
    errors = await game.close();
  if (errors.length) throw new Error(errors[0]);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // (One to a line, so that two files can be compared.)
  fs.writeFileSync(out, '[\n' + list.map(q => JSON.stringify(q)).join(',\n') + '\n]\n');
  const rules = new Set(list.map(q => q.rule));
  console.log(`Wrote ${list.length} questions about ${rules.size} rules to ${out}`);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
