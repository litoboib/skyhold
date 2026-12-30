// A small battle in which only what a case asks for happens, for the tests of how champions fight
// (fightstand.test.js, aggro.test.js).
const { withGame } = require('./lib'),
  { party } = require('../party');

// A tank (T), a healer (H) and a third champion (A) on level 1 with no monsters but those a case
// makes: foe(x, y, more) is a goblin that stands still, does no harm and cannot be killed. Nobody
// casts. run(secs, each) steps the battle, calling each() after every step. Nothing of it is left to
// the dice: the three always have the same names, by which each has their own manner (js/manner.js),
// and the goblin is an ordinary one that walks straight at whom it is after.
const stage = third => `(${party})(1, 1, [0, 1, ${third}]);
  S.formation = 'ranks';
  S.champs.forEach((c, i) => (c.name = ['Bram', 'Ilse', 'Wren'][i]));
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  [globalThis.T, globalThis.H, globalThis.A] = R.units;
  R.units.forEach(u => Object.assign(u, { scd: 1e6, ccd: 1e6, kcd: 1e6, bcd: 1e6, wcd: 1e6, mp: 0 }));
  const one = R.gobs.find(g => !g.boss && !g.rng);
  R.gobs = [];
  R.map.chests = [{ x: 20, y: 20 }];
  globalThis.foe = (x, y, more) => {
    const g = { ...one, k: 'goblin', x, y, hx: x, hy: y, spawnAt: 0, aggro: true, hp: 1e6, max: 1e6 };
    Object.assign(g, { atk: 0, def: 0, spd: 0, cd: 1e6, agi: -1e3, wing: 0, wob: 0, captain: false });
    Object.assign(g, { tgt: T, threat: new Map([[T, 5]]) }, more);
    R.gobs.push(g);
    return g;
  };
  globalThis.run = (secs, each) => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) {
      raidStep(0.05);
      each?.();
    }
  };`;
const fight = (seed, third, fn) => () =>
  withGame({ seed }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage(third)} }`);
    await fn(game);
  });

module.exports = { fight, stage };
