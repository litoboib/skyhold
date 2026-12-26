// TRIAL (tools/godot-trial/README.md): deals goblin towns (dungeon level 1) with today's game, plays each
// one here by today's rules, and writes how each began and how it ended, for battle.gd to play again in Godot.
//   node tools/godot-trial/starts.js [battles] [seed]     writes dist/godot-trial/starts.json
// The party is that of `npm run balance -- rules=1 1:1`: 1 star; tank, healer, Assassin; nobody steers.
// From the first step on each battle has dice of its own (`seed`), so Godot can throw the very same ones.
/* global S, R, SET, withDice, startDungeon, raidStep, raidForget, RUN, relV, manner, runeFx, eqBonus */
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { openGame } = require('../../tests/rules/lib'),
  { party } = require('../../scripts/balanceplayer');
const N = +(process.argv[2] || 400),
  MATCHED = process.argv[3] === 'matched',
  OUT = path.join(__dirname, '../../dist/godot-trial'),
  CHUNK = 25;

/** Runs inside the game: sines cut to ten digits, and plain square roots, as battle.gd has them. */
const cutSines = () => {
  const cut = v => Math.floor(v * 1e10 + 0.5) / 1e10;
  for (const k of ['sin', 'cos', 'atan2']) {
    const own = Math[k];
    Math[k] = (...v) => cut(own(...v));
  }
  Math.hypot = (x, y) => Math.sqrt(x * x + y * y);
};
/** Runs inside the game: one battle, how it began and how it ended. */
const play = ([seed, matched]) => {
  window.skyAuto = true;
  startDungeon(1);
  const cut = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]])),
    m = R.map,
    stop = why => {
      throw new Error('The trial does not know: ' + why);
    };
  if (m.doors.length || m.rooms || R.plan.priority !== 'assist' || SET.lead === 'hand')
    stop('this map or plan');
  // (Matched: begin on numbers that are written short, as Godot reads a long one a last digit off.)
  if (matched)
    for (const o of [...R.units, ...R.gobs, ...m.chests, ...m.camps])
      for (const k in o) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1024) / 1024;
  const units = R.units.map(u => {
    const fx = runeFx(u.c);
    if (u.rw || fx.els.length || fx.crit || u.c.el || u.c.legend || u.c.inv.some(Boolean))
      stop('what ' + u.name + ' carries');
    return {
      ...cut(u, ['name', 'beh', 'x', 'y', 'hp', 'max', 'mp', 'mmax', 'atk', 'def', 'spd']),
      ...cut(u, ['cd', 'scd', 'slot', 'face']),
      ...{ cls: u.c.cls || '', regen: eqBonus(u.c).regen || 0, react: manner(u)[0] },
      skills: u.c.heals || u.c.dskills || u.c.tskills || [],
      rel: R.units.map(o => (o === u ? 0 : relV(o.name, u.name))),
    };
  });
  if (units.some(u => u.rel.some(v => v >= RAID.save.friends))) stop('friends this close');
  const start = {
    seed,
    lead: R.units.indexOf(R.lead),
    walker: S.walker || '',
    formation: R.plan.formation,
    units,
    gobs: R.gobs.map(g => ({
      ...cut(g, ['k', 'x', 'y', 'pack', 'wing', 'captain', 'agi', 'hp', 'max', 'atk', 'def']),
      ...cut(g, ['spd', 'mcd', 'rng', 'camp', 'cd']),
      boss: !!g.boss,
    })),
    map: {
      ...cut(m, ['w', 'h', 'cols', 'rows']),
      grid: [...m.grid].map(x => +!!x).join(''),
      camps: m.camps.map(k => cut(k, ['x', 'y'])),
      chests: m.chests.map(c => cut(c, ['x', 'y'])),
    },
  };
  const sums = [];
  let steps = 0,
    hurt = 0;
  withDice(seed, () => {
    while (!R.over && steps < 36000) {
      const was = R.units.map(u => u.hp);
      raidStep(0.05);
      R.units.forEach((u, i) => (hurt += Math.max(0, was[i] - u.hp) / u.max));
      steps++;
      if (matched) {
        let sum = 0;
        for (const u of R.units) sum += u.x + 3 * u.y + 7 * u.hp + 11 * u.mp;
        for (const g of R.gobs) sum += g.x + 3 * g.y + 7 * g.hp;
        sums.push(sum);
      }
    }
  });
  const end = {
    won: !!R.won,
    deaths: R.units.filter(u => u.dead).length,
    steps,
    killed: R.killed,
    hurt,
  };
  raidForget();
  RUN.busy = false;
  return { ...start, end, ...(matched ? { sums } : {}) };
};

(async () => {
  const all = [],
    queue = Array.from({ length: Math.ceil(N / CHUNK) }, (_, i) => i);
  let ms = 0;
  const work = async () => {
    for (let c; (c = queue.shift()) !== undefined;) {
      const game = await openGame({ seed: 'godot' + c });
      if (MATCHED) await game.evaluate(cutSines);
      for (let i = c * CHUNK; i < Math.min(N, (c + 1) * CHUNK); i++) {
        await game.evaluate(party, [1, 1, 'Assassin']);
        const from = performance.now();
        all[i] = await game.evaluate(play, [(i + 1) * 7919, MATCHED]);
        ms += performance.now() - from;
      }
      const errors = await game.close();
      if (errors.length) throw new Error(errors[0]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, work));
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, MATCHED ? 'matched.json' : 'starts.json'), JSON.stringify(all));
  const mean = f => all.reduce((a, b) => a + f(b), 0) / N;
  console.log(
    `Today's game: ${all.filter(b => b.end.won).length}/${N} won, ${mean(b => b.end.deaths).toFixed(2)} deaths, ` +
      `${Math.round(mean(b => b.end.steps * 0.05))}s, cleared ${Math.round(100 * mean(b => b.end.killed / b.gobs.length))}%, ` +
      `${mean(b => b.end.hurt).toFixed(1)} bars lost; ${Math.round(ms / N)} ms a battle`,
  );
})().catch(e => {
  console.error(e);
  process.exit(1);
});
