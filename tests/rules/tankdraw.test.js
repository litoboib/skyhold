// A tank's skills anger monsters (RAID.tankDraw, drawOn in js/aggro.js), and Taunt is cheap (the
// owner, 26 December 2026): Shield Wall and Second Wind every awake monster within a Taunt's reach,
// Shield Bash the one struck; Taunt and Sweeping Slash as before. Nobody else's skill does.
/* global T, anger */ // (the field makes them, inside the game)
const { withGame, ok, eq } = require('./lib');
const { party } = require('../party');

// A level 1 battle standing still: tank, healer and an Archer, two awake goblins beside the tank
// and one far off, none of whom strikes or falls.
const field = `(${party})(1, 1, [0, 1, 3]);
  window.skyAuto = false;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  globalThis.T = R.units.find(u => u.beh === 'tank');
  T.c.tskills = ['wind'];
  R.gobs = R.gobs.filter(g => !g.boss).slice(0, 3);
  R.gobs.forEach((g, i) => {
    Object.assign(g, { k: 'goblin', captain: false, rng: 0, trick: null, hp: 1e6, max: 1e6, def: 0,
      atk: 0, cd: 1e9, spd: 0, spawnAt: 0, aggro: true, tgt: T, taunt: 0 });
    Object.assign(g, { x: T.x + (i < 2 ? 30 : RAID.tauntR + 200), y: T.y + i * 20 });
    g.threat = new Map();
  });
  R.fog.vis.fill(1);
  R.units.forEach(u => Object.assign(u, { manual: true, cd: 1e9, scd: 0, kcd: 0, wcd: 0, rcd: 0 }));
  globalThis.anger = () => R.gobs.map(g => Math.round(g.threat.get(T) || 0));`;

const on = (seed, fn) => () =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${field} }`);
    await fn(game);
  });

module.exports = {
  'Taunt costs half what it did, and still holds every monster nearby': on('taunt', async game => {
    const r = await game.evaluate(() => {
      const was = T.mp,
        did = raidTaunt(T, raidAggro(), true);
      return [did, was - T.mp, RAID.skill.tank.mp, anger(), R.gobs.map(g => g.taunt > 0)];
    });
    eq(r, [true, 15, 15, [50, 50, 0], [true, true, false]], 'the Taunt');
  }),

  'Shield Wall and Second Wind anger every awake monster in reach, Shield Bash the one struck': on(
    'draw',
    async game => {
      const r = await game.evaluate(() => {
        const out = { D: RAID.tankDraw };
        raidWall(T, true);
        out.wall = anger();
        R.gobs.forEach(g => g.threat.clear());
        T.hp = T.max / 2;
        raidWind(T, raidAggro(), true);
        out.wind = anger();
        R.gobs.forEach(g => g.threat.clear());
        // (The blow itself angers as any blow of a tank's does: the skill adds its own on top.)
        const hp = R.gobs[0].hp;
        raidBash(T, true);
        out.blow = Math.round((hp - R.gobs[0].hp) * RAID.tankThreat);
        out.bash = anger();
        out.tgt = R.gobs.every(g => g.tgt === T);
        return out;
      });
      eq(r.wall, [r.D.wall, r.D.wall, 0], 'Shield Wall: the two in reach');
      eq(r.wind, [r.D.wind, r.D.wind, 0], 'Second Wind: the two in reach');
      ok(r.blow > 0, 'the bash lands');
      eq(r.bash, [r.blow + r.D.bash, 0, 0], 'Shield Bash: the one struck, over the blow');
      ok(r.tgt, 'nobody is made to turn');
    },
  ),

  'a monster another champion has angered a little comes back to a tank who raises the wall': on(
    'turn',
    async game => {
      const r = await game.evaluate(() => {
        const A = R.units.find(u => u.c.cls === 'Archer'),
          g = R.gobs[0];
        R.gobs = [g];
        Object.assign(A, { x: T.x - 20, y: T.y });
        g.threat.set(A, 20);
        g.threat.set(T, 1);
        g.tgt = A;
        for (let i = 0; i < 4; i++) raidStep(0.05);
        const before = g.tgt === A;
        raidWall(T, true);
        for (let i = 0; i < 4; i++) raidStep(0.05);
        return [before, g.tgt === T, g.taunt > 0];
      });
      eq(r, [true, true, false], 'on the Archer, then on the tank, by anger alone');
    },
  ),

  'nobody else angers a monster with a skill that hurts nobody': on('others', async game => {
    const r = await game.evaluate(() => {
      const H = R.units.find(u => u.beh === 'healer');
      return [raidBubble(H, T), R.gobs.map(g => g.threat.get(H) || 0)];
    });
    eq(r, [true, [0, 0, 0]], 'a healer’s bubble');
  }),
};
