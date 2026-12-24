// Fights where watching pays (docs/proposals/FIGHTS_NEXT.md, section 5): the tank's wall and the
// group heals when they are needed. What the screen shows of it is in tests/casts.test.js.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with everyone where a case wants them: only the monsters it asks for.
const stage = `(${party})(1, 1);
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 30, y: 1800, cd: 99, scd: 0 }));`;

module.exports = {
  'a tank close to falling raises Shield Wall with no mana, and just after a Taunt': () =>
    withGame({ seed: 'wall' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.units.find(u => u.beh === 'tank'),
          g = R.gobs[0];
        Object.assign(g, { x: u.x + 20, y: u.y, aggro: true });
        const wall = how => {
          Object.assign(u, { hp: u.max * 0.3, wall: 0, wcd: 0 }, how);
          raidSkill(u, [g]);
          return u.wall > 0;
        };
        return [
          wall({ mp: 0, scd: 0 }),
          wall({ mp: 150, scd: 7 }),
          wall({ mp: 0, scd: 7, hp: u.max * 0.9 }),
          wall({ wcd: 5 }),
        ];
      }, stage);
      eq(r, [true, true, false, false], 'no mana, after a Taunt, healthy, not back yet');
    }),

  'a group heal waits for 2 hurt allies in a party of 3, and for 3 among more': () =>
    withGame({ seed: 'choir' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const h = R.units.find(u => u.beh === 'healer');
        h.c.heals = ['chorus'];
        const sung = hurt => {
          Object.assign(h, { mp: 300, cd: 0, hcd: {} });
          R.units.forEach((u, i) => (u.hp = u.max * (i < hurt ? 0.6 : 1)));
          return raidHeal(h, R.units, []);
        };
        const three = [sung(1), sung(2)];
        R.units.push({ ...R.units[0], name: 'Fourth', hots: [] });
        return [...three, sung(2), sung(3)];
      }, stage);
      eq(r, [false, true, false, true], 'one and two of three hurt; two and three of four');
    }),
};
