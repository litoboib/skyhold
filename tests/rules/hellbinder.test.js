// The Hellbinder, a Mage's path (js/pathtables.js, js/chains.js): the pact and who stays in it, the echo,
// each skill, both masteries, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near -- put into the game by stand() */

const fight = (o, run) =>
  withGame({ seed: 'hellbinder' }, async game => {
    await game.evaluate(stand, { path: 'hellbinder', ...o });
    await run(f => game.evaluate(f));
  });
const BAR = ['wax_seal', 'chain_pact', 'burn_notice', 'foreclose', 'gag_order'],
  bar = (...change) => BAR.map((id, i) => 'hellbinder_' + (change[i] || id)),
  // Three close together, and one too far off for the pact (which reaches 100).
  PACK = [
    [110, 0],
    [110, 30],
    [150, -20],
    [-60, 0],
  ];

module.exports = {
  'Chain Pact binds those near its mark; a shot at one echoes on all the others, and an echo never echoes':
    () =>
      fight({ at: PACK }, async run => {
        const r = await run(() => {
          const shot = g => lost(() => raidStrike(u, g));
          const before = shot(foes[0]);
          u.order = { k: 'attack', g: foes[0] };
          const pact = lost(() => cast('chain_pact'));
          const out = { before, pact, on: foes.map(g => bound(u).includes(g)) };
          out.echo = shot(foes[1]);
          out.free = shot(foes[3]);
          u.c.lv = 15;
          out.low = shot(foes[1]);
          out.count = u.chains.echoes;
          // (One shot that slays still sends its echoes.)
          foes[0].hp = 1;
          const was = foes[1].hp;
          raidStrike(u, foes[0]);
          out.slain = [foes[0].dead, foes[1].hp < was];
          return out;
        });
        eq(r, {
          ...{ before: [0.95, 0, 0, 0], pact: [1.34, 0, 0, 0], on: [true, true, true, false] },
          ...{ echo: [0.4, 0.95, 0.4, 0], free: [0, 0, 0, 0.95], low: [0.3, 0.95, 0.3, 0] },
          ...{ count: 2, slain: [true, true] },
        });
      }),

  'chains fall off the slain and whoever gets away, and are over after 5 seconds; one alone echoes on itself':
    () =>
      fight({ at: PACK.slice(0, 3) }, async run => {
        const r = await run(() => {
          u.order = { k: 'attack', g: foes[0] };
          cast('chain_pact');
          u.order = null;
          foes[0].dead = true;
          foes[1].x += 600;
          go(0.1);
          const left = foes.map(g => bound(u).includes(g)),
            alone = lost(() => raidStrike(u, foes[2]));
          foes[1].x -= 600;
          go(0.1);
          const back = bound(u).length;
          go(4.7);
          const held = bound(u).length;
          go(0.2);
          return { left, alone, back, held, over: u.chains };
        });
        eq(r, { left: [false, false, true], alone: [0, 0, 1.35], back: 1, held: 1, over: null });
      }),

  'Foreclose snaps the chains, and with none to snap costs nothing; by themselves they wait for three echoes':
    () =>
      fight({ at: PACK }, async run => {
        const r = await run(() => {
          PATH_CLASSES.mage.turn = ['area'];
          const none = [cast('foreclose') !== '', u.mp, u.hcd.hellbinder_foreclose || 0];
          u.order = { k: 'attack', g: foes[0] };
          cast('chain_pact');
          u.scd = 0;
          raidSkill(u, foes);
          const waits = bound(u).length;
          for (let i = 0; i < 3; i++) raidStrike(u, foes[0]);
          const snap = lost(() => raidSkill(u, foes));
          return { none, waits, snap, left: bound(u).length, mp: u.mp };
        });
        eq(r, { none: [true, 150, 0], waits: 3, snap: [1.99, 1.99, 1.99, 0], left: 0, mp: 90 });
      }),

  'Burn Notice goes with its monster; Gag Order breaks a cast; Hellfire Fan takes three and echoes once':
    () =>
      fight({ at: PACK, slots: bar('hellfire_fan') }, async run => {
        const r = await run(() => {
          const next = () => Object.assign(u, { scd: 0, hcd: {}, mp: 150 });
          u.order = { k: 'attack', g: foes[0] };
          const now = lost(() => cast('burn_notice'));
          foes[0].x = foes[3].x + 5;
          const burst = lost(() => go(2.1));
          foes[0].x = foes[1].x;
          next();
          foes[2].cast = { from: R.t - 2, end: R.t + 9 };
          const gag = lost(() => cast('gag_order')),
            broke = !foes[2].cast;
          next();
          cast('chain_pact');
          return { now, burst, gag, broke, fan: lost(() => raidStrike(u, foes[0])) };
        });
        eq(r, {
          ...{ now: [0, 0, 0, 0], burst: [1.98, 0, 0, 1.98], gag: [0, 0, 1.05, 0], broke: true },
          fan: [0.89, 1.29, 1.29, 0], // the shot on all three, and its echo on two
        });
      }),

  'Iron Gate holds all but bosses; Brimstone burns three times; The Devil Kneels is harder on the chained':
    () =>
      fight({ at: PACK, slots: bar('', '', 'iron_gate', 'brimstone') }, async run => {
        const r = await run(() => {
          const next = () => Object.assign(u, { scd: 0, hcd: {}, mp: 150 }),
            at = { x: foes[0].x, y: foes[0].y + 15 };
          foes[1].boss = true;
          const gate = lost(() => cast('iron_gate', at)),
            pins = foes.map(g => near(g.pin || 0));
          next();
          const lit = lost(() => cast('brimstone', at)),
            burnt = [1, 1, 1, 1].map(s => lost(() => go(s))[0]);
          next();
          u.order = { k: 'attack', g: foes[0] };
          cast('chain_pact');
          u.chains.on = [foes[0]];
          next();
          const claw = lost(() => cast('the_devil_kneels', at));
          return { gate, pins, lit, burnt, claw };
        });
        eq(r.gate, [1.05, 1.05, 0, 0]);
        eq(r.pins, [1.5, 0, 0, 0]);
        eq(r.lit, [0, 0, 0, 0], 'nothing at once');
        eq(r.burnt, [0.61, 0.61, 0.61, 0]);
        eq(r.claw, [6.9, 5.7, 5.7, 0]);
      }),

  'Blood Ink holds longer and bites one alone harder; Broken Seals counts up to three echoes': () =>
    fight({ at: PACK, mastery: 'hellbinder_blood_ink' }, async run => {
      const r = await run(() => {
        const pact = () => {
          Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: { k: 'attack', g: foes[0] } });
          cast('chain_pact');
          u.order = null;
          u.scd = 0;
        };
        pact();
        const left = u.chains.left,
          pair = lost(() => raidStrike(u, foes[0]));
        u.chains.on = [foes[0]];
        const alone = lost(() => raidStrike(u, foes[0]));
        u.c.path.mastery = 'hellbinder_broken_seals';
        const snap = n => {
          pact();
          for (let i = 0; i < n; i++) raidStrike(u, foes[0]);
          return lost(() => cast('foreclose'))[1];
        };
        return { left, pair, alone, snaps: [0, 2, 5].map(snap) };
      });
      eq(r, {
        ...{ left: 7, pair: [0.95, 0.4, 0.4, 0], alone: [1.55, 0, 0, 0] },
        snaps: [1.99, 2.69, 3.04],
      });
    }),

  'by themselves they use every skill of the path, and no health ever comes back': () =>
    fight({ at: PACK.slice(0, 3) }, async run => {
      const r = await run(() => {
        const used = new Set(),
          at = foes.map(g => [g.x - u.x, g.y - u.y]);
        let healed = false;
        u.hp = u.max / 2;
        for (let i = 0; i < 200; i++) {
          Object.assign(u, { scd: 0, mp: 150 });
          foes.forEach((g, n) =>
            Object.assign(g, { tgt: u, x: u.x + at[n][0], y: u.y + at[n][1] }),
          );
          if (i % 40 === 0) foes[0].cast = { from: R.t - 2, end: R.t + 9 };
          raidStrike(u, foes[0]);
          raidSkill(u, foes);
          used.add(u.tag);
          const was = u.hp;
          go(0.5);
          healed ||= u.hp > was + 1e-9;
        }
        return { used: [...used], healed };
      });
      ok(!r.healed, 'health came back');
      for (const n of ['Chain Pact', 'Burn Notice', 'Foreclose', 'Gag Order', 'The Devil Kneels'])
        ok(r.used.includes(n), n + ' was never used: ' + r.used.join());
    }),
};
