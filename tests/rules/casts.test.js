// Fights where watching pays (docs/proposals/FIGHTS_NEXT.md, section 5): the tank's wall and the
// group heals when they are needed. What the screen shows of it is in tests/casts.test.js.
const { withGame, eq } = require('./lib'),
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

  'the leader’s skills wait for the player, everyone else casts, and a new leader waits too': () =>
    withGame({ seed: 'lead' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const [tank, healer] = R.units,
          g = R.gobs[0];
        R.gobs = [g];
        // Both have every reason to: a hurt friend, a tank close to falling, a monster on another.
        const cast = (set = undefined, how = () => {}) => {
          SET.lead = set;
          Object.assign(tank, { hp: tank.max * 0.3, wall: 0, wcd: 0, scd: 0, mp: 150 });
          Object.assign(healer, { mp: 300, cd: 0, hcd: {}, hgcd: 0, cast: null });
          Object.assign(g, { x: 450, y: 1700, aggro: true, hp: 1e6, cd: 99, atk: 0, warned: true });
          R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 30, y: 1800, order: null }));
          how();
          raidStep(0.05);
          return [tank.wall > 0, healer.mp < 300];
        };
        R.lead = tank;
        const out = { tank: cast(), self: cast('self') };
        R.lead = healer;
        out.healer = cast();
        out.ordered = cast(undefined, () => (healer.order = { k: 'attack', g }));
        out.attacks = cast(undefined, () => {}) && healer.cd > 0;
        R.auto = true;
        out.auto = cast();
        return out;
      }, stage);
      eq(r.tank, [false, true], 'the tank leads');
      eq(r.self, [true, true], 'the tank leads, and Settings say by themselves');
      eq(r.healer, [true, false], 'the healer leads now');
      eq(r.ordered, [true, false], 'the healer leads, told to attack');
      eq(r.attacks, true, 'a leader still attacks');
      eq(r.auto, [true, true], 'a battle on auto');
    }),

  'in the Mist and in a town’s defense, only one the player steers waits': () =>
    withGame({ seed: 'steer' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const waits = () => R.units.map(u => !castsAlone(u));
        S.breakQ = 1;
        startDefense();
        const nobody = waits();
        R.sel = R.units[1];
        const one = waits();
        raidForget();
        RUN.busy = false;
        S.breakQ = 0;
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const alone = waits();
        byItself(R, false);
        return [nobody.filter(x => x).length, one[1], one.filter(x => x).length, alone, waits()];
      });
      eq(r[0], 0, 'waiting in a defense nobody steers');
      eq(r.slice(1, 3), [true, 1], 'the one picked in a defense');
      eq(r[3].includes(true), false, 'nobody on a trip left to itself');
      eq(r[4].filter(x => x).length, 1, 'the leader, once the player steers');
    }),

  'those the player does not lead step out of a red circle once they have seen it': () =>
    withGame({ seed: 'circle' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const g = R.gobs[0],
          lead = R.lead,
          friend = R.units.find(u => u !== lead && u.beh !== 'healer'),
          was = RAID.circle.late;
        R.gobs = [g];
        // One circle under champion u, seen after `late` seconds: did it hurt, and did they move?
        const under = (u, late, how = {}) => {
          RAID.circle.late = late;
          R.units.forEach((o, i) =>
            Object.assign(o, { x: 300 + i * 90, y: 1700, hp: o.max }, { order: null }),
          );
          Object.assign(u, how);
          if (u.order) Object.assign(u, { x: u.order.x, y: u.order.y });
          const at = { x: u.x, y: u.y };
          Object.assign(g, { x: u.x + 24, y: u.y, aggro: true, hp: 1e6, cd: 0, warned: true });
          g.windup = { target: u, ...at, radius: 29, from: R.t, end: R.t + RAID.circle.time };
          for (let i = 0; g.windup && i < 100; i++) raidStep(0.05);
          const out = [u.hp < u.max, rdist(u, at) >= 29];
          g.cd = 99;
          return out;
        };
        const out = {
          soon: under(friend, [0.4, 0], { order: { k: 'hold', x: 390, y: 1700 } }),
          slow: under(friend, [1.2, 0], { order: { k: 'hold', x: 390, y: 1700 } }),
          led: under(lead, [0, 0], { order: { k: 'hold', x: 300, y: 1700 } }),
        };
        RAID.circle.late = was;
        return out;
      }, stage);
      eq(r.soon, [false, true], 'one who saw it in time');
      eq(r.slow, [true, false], 'one who saw it too late');
      eq(r.led, [true, false], 'the leader is the player’s to move');
    }),
};
