// A battle played by the computer always goes on: no party stands before something it cannot see or
// reach, whoever is in it. Each battle is seeded and stepped by the rules alone. STALL=100 plays that
// many of each kind (about a second and a half apiece) instead of the few that are enough here.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party'),
  { party: mixed } = require('../../scripts/balanceplayer');

const MANY = +(process.env.STALL || 0);
// Seconds in which nobody loses or gets back health or mana, no goblin is on its way and the party
// comes to no place it has not been. In 1,500 battles the longest was 14, but for one last shooter
// without a tank, who backs away over the whole level (35: RAID.firstStands in js/dungeons.js).
const QUIET = 60;

// Runs inside the game: battle number k of this kind, with a party the dice choose, now and then
// with one or two missing. Gives back the longest quiet stretch and whether it ended.
const BATTLE = `([mode, k, QUIET]) => {
  globalThis.window = globalThis;
  globalThis.skyAuto = true;
  const dice = seededRng(k * 7919 + 13),
    any = l => l[Math.floor(dice() * l.length)],
    third = any(['Archer', 'Assassin', 'Brawler', 'Mage', 'Necromancer', 'enhancer', 'sabotager']),
    second = any(['healer', 'healer', 'enhancer', 'sabotager', 'Archer', 'Brawler', 'Mage']);
  (${mixed})([1, any([1, 1, 2]), third, second]);
  if (dice() < 0.35) S.champs.splice(Math.floor(dice() * 3), 1);
  if (dice() < 0.5) S.champs.reverse();
  S.formation = any(['ranks', 'wedge', 'arc']);
  if (mode === 'dungeon') startDungeon(1);
  else {
    S.breakQ = 1;
    startDefense();
  }
  if (R.raf) cancelAnimationFrame(R.raf);
  const been = new Set();
  let was = 0,
    quiet = 0,
    longest = 0,
    steps = 0;
  while (!R.over && steps++ < 40000 && quiet < QUIET) {
    raidStep(0.05);
    const first = R.units.find(u => !u.dead),
      at = first && Math.floor(first.x / 30) + ',' + Math.floor(first.y / 30),
      all = [...R.gobs, ...R.units].reduce((a, o) => a * 1.0001 + o.hp + (o.mp || 0), 0),
      comes = R.gobs.some(g => !g.dead && R.t < g.spawnAt);
    quiet = all !== was || comes || (at && !been.has(at)) ? 0 : quiet + 0.05;
    been.add(at);
    was = all;
    longest = Math.max(longest, quiet);
  }
  return { over: R.over, longest, who: S.champs.map(c => c.cls || c.role).join(', ') };
}`;
const battles = (mode, from, n) => async () => {
  for (let k = from; k < from + (MANY || n); k++)
    await withGame({ seed: 'standstill ' + k }, async game => {
      await game.found(2);
      const r = await game.evaluate(BATTLE, [mode, k, QUIET]);
      ok(r.over, `${mode} ${k} (${r.who}): ended; quiet for ${r.longest.toFixed(1)} s at most`);
    });
};

module.exports = {
  'dungeon level 1, mixed parties: every battle comes to its end': battles('dungeon', 0, 4),
  'the town’s defense, mixed parties: every battle comes to its end': battles('defense', 100, 6),

  'a party led by the computer walks round a corner to a sleeper close by that it cannot see': () =>
    withGame({ seed: 'corner' }, async game => {
      await game.found(2);
      const r = await game.evaluate(`() => {
        (${party})(1, 1, [0, 1, 3]);
        globalThis.window = globalThis;
        globalThis.skyAuto = true;
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        // Open ground with one short wall, a single cell thick; the last sleeper lies behind it.
        const m = R.map,
          col = Math.floor(450 / DCELL),
          row = Math.floor(1200 / DCELL);
        m.grid.fill(1);
        for (let c = col - 4; c <= col + 4; c++) m.grid[row * m.cols + c] = 0;
        const y = (row + 0.5) * DCELL,
          one = R.gobs.find(g => !g.boss && !g.rng);
        Object.assign(one, { x: 450, hx: 450, y: y - 17, hy: y - 17, aggro: false, hp: 1e6, max: 1e6 });
        Object.assign(one, { trick: null, k: 'goblin', atk: 0 });
        R.gobs = [one];
        m.camps.forEach(c => (c.freed = c.i !== one.camp));
        Object.assign(m.camps.find(c => c.i === one.camp), { x: 450, y: y - 17, side: false });
        R.reached = one.camp;
        R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 2, y: y + 17 }));
        const out = { near: rdist(R.units[0], one) < 40, sees: dClear(R.units[0], one) };
        let steps = 0;
        while (one.hp === 1e6 && steps < 20 * 30) {
          raidStep(0.05);
          steps++;
        }
        return { ...out, struck: one.hp < 1e6, secs: steps / 20 };
      }`);
      eq([r.near, r.sees], [true, false], 'close by, with the wall between');
      ok(r.struck, `they came to blows (${r.secs} s)`);
    }),
};
