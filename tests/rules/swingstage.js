// The open field for the tests of a tank's attack button (freeswing.test.js, tankswings.test.js).
const { withGame } = require('./lib'),
  { party } = require('../party');

// A dungeon on open ground, led by the player: a tank (T), who leads here, a healer and an Archer far
// off. Two goblins (G) that do nothing and cannot be missed stand out of the button's reach, asleep.
const field = `(${party})(1, 1, [0, 1, 3]);
  fight(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const m = R.map;
  m.cols = Math.ceil(m.w / DCELL);
  m.rows = Math.ceil(m.h / DCELL);
  m.grid = new Uint8Array(m.cols * m.rows).fill(1);
  m.dcell = new Int16Array(m.cols * m.rows).fill(-1);
  m.doors = [];
  R.speed = 1;
  R.gobs = R.gobs.slice(0, 2);
  globalThis.G = R.gobs;
  G.forEach((g, i) => Object.assign(g, { k: 'goblin', x: 1500, y: 300 + i * 60, hp: 1e6, max: 1e6,
    atk: 0, def: 0, rng: 0, spd: 0, cd: 1e6, agi: -1e3, spawnAt: 0, trick: null, boss: false, aggro: false }));
  globalThis.T = R.units.find(u => u.beh === 'tank');
  R.units.forEach((u, i) => Object.assign(u, { x: 80, y: 1200 + i * 120, manual: u === T, cd: 99 }));
  R.units.forEach(u => u !== T && (u.order = { k: 'hold', x: u.x, y: u.y, placed: true }));
  Object.assign(T, { x: 300, y: 900, face: 0, cd: 0, order: null });
  Object.assign(R, { sel: null, lead: T, dest: null, pace: T.spd });
  globalThis.put = (o, x, y, more) => {
    R.fog.vis.fill(1);
    return Object.assign(o, { x, y, home: null }, more);
  };
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs * 20); i++) raidStep(0.05);
  };
  globalThis.lost = () => G.map(g => +(g.hp < g.max));
  // One press, let go at once, and the first moment of its swing.
  globalThis.swing = way => {
    T.cd = 0;
    R.swing = R.fire = null;
    const said = raidAttack(T, way);
    raidStep(0.05);
    return said;
  };
  R.fog.vis.fill(1);`;
/** @param {string} seed @returns {(fn: (game: any) => Promise<void>) => () => Promise<void>} */
module.exports = seed => fn => () =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${field} }`);
    await fn(game);
  });

module.exports.field = field;
