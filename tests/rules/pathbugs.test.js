// What a hunt for bugs in the Mage's paths found (js/pathspells.js, js/stormname.js, js/raidskills.js):
// each of these was wrong once.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast -- put into the game by stand() */

const fight = (o, run) =>
  withGame({ seed: 'pathbugs' }, async game => {
    await game.evaluate(stand, o);
    // (Nobody walks up to those asleep.)
    await game.evaluate(() => void R.units.forEach(w => (w.spd = 0)));
    await run((f, arg) => game.evaluate(f, arg));
  });

module.exports = {
  'a Mage who casts by themselves, or without aiming, leaves those asleep alone; an aimed spell does not':
    () =>
      fight(
        {
          path: 'storm_thief',
          // (Further off than from where they notice anybody by themselves.)
          at: [
            [180, 0],
            [180, 30],
            [180, -30],
          ],
        },
        async run => {
          const r = await run(() => {
            const begin = awake =>
              foes.forEach((g, i) =>
                Object.assign(g, { aggro: i < awake, pack: 90 + i, camp: g.camp, tgt: null }),
              ) || Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: null });
            begin(1);
            const alone = lost(() => {
              castPath(u, 'storm_thief_ball_lightning', false);
              go(1.05);
            });
            begin(2);
            const two = lost(() => {
              castPath(u, 'storm_thief_ball_lightning', false);
              go(1.05);
            });
            R.strikes = [];
            begin(2);
            const at = { x: foes[0].x, y: foes[0].y },
              aimed = lost(() => cast('thunderclap', at));
            return { alone, two, aimed };
          });
          eq(r, { alone: [0, 0, 0], two: [0.25, 0.25, 0], aimed: [0.45, 0.45, 0.45] });
        },
      ),

  'a spark of First Contact wakes nobody': () =>
    fight(
      {
        path: 'storm_thief',
        at: [
          [180, 0],
          [180, 30],
          [180, -60],
        ],
      },
      async run => {
        const r = await run(() => {
          foes.forEach((g, i) => Object.assign(g, { aggro: i !== 1, pack: 90 + i }));
          cast('false_name');
          return [lost(() => go(1.05)), foes[1].aggro];
        });
        ok(!r[1], 'it slept on');
        eq(r[0][1], 0);
      },
    ),

  'a Mage on a path keeps no mana back for the Blink they gave up': () =>
    fight(
      {
        path: 'veilweaver',
        lv: 20,
        at: [
          [110, 0],
          [110, 15],
          [110, -15],
        ],
      },
      async run => {
        const r = await run(() => {
          u.c.dskills = ['blink'];
          const [sp] = spellsOf(u.c);
          Object.assign(u, { scd: 0, hcd: {}, mp: sp.mp });
          return [!!raidMage(u, raidAggro()), sp.n];
        });
        eq(r[0], true, r[1]);
      },
    ),

  'a barrier that finds a stronger one in its place costs nothing': () =>
    fight({ path: 'veilweaver', at: [[30, 0]] }, async run => {
      const r = await run(() => {
        u.c.path.slots[4] = 'veilweaver_shroud';
        Object.assign(u, { scd: 0, hcd: {}, mp: 100 });
        Object.assign(u, { bar: u.max * 0.9, barT: 9 });
        const used = castPath(u, 'veilweaver_shroud', true);
        return [used, u.mp, u.bar === u.max * 0.9];
      });
      eq(r, [false, 100, true]);
    }),

  'what a held button shows is what the spell takes: the thickest of them, and only the strip across the way':
    () =>
      fight(
        {
          path: 'storm_thief',
          at: [
            [90, -70],
            [150, 20],
            [150, -20],
          ],
        },
        async run => {
          const r = await run(() => {
            const a = id => raidAbilities(u).find(x => x.id === 'p:storm_thief_' + id),
              who = p => (p?.hit || []).map(g => foes.indexOf(g)).sort(),
              at = { x: foes[1].x, y: foes[1].y },
              side = { x: foes[1].x - 45, y: foes[1].y };
            return {
              ball: who(a('ball_lightning').ring.look?.(null)),
              cross: who(a('crosscurrent').ring.look?.(at)),
              beside: who(a('crosscurrent').ring.look?.(side)),
              no: castAt(u, 'p:storm_thief_crosscurrent', side),
              cd: u.hcd.storm_thief_crosscurrent || 0,
            };
          });
          eq([r.ball, r.cross, r.beside, r.cd], [[1, 2], [1, 2], [], 0]);
          ok(r.no, 'and it says why nothing came');
        },
      ),

  'the shot that goes through all in its way wakes nobody far behind its mark': () =>
    fight(
      {
        path: 'storm_thief',
        at: [
          [100, 0],
          [150, 0],
          [205, 0],
        ],
      },
      async run => {
        const r = await run(() => {
          foes[2].aggro = false;
          const shots = [1, 2, 3].map(() => lost(() => raidStrike(u, foes[0])));
          return [shots[2], foes[2].aggro];
        });
        eq(r, [[1.5, 1.5, 0], false]);
      },
    ),

  'tapped with as many here as there, an area goes to the one they are at, else to the nearest':
    () =>
      fight(
        {
          path: 'storm_thief',
          at: [
            [200, 0],
            [0, -90],
            [-180, 0],
          ],
        },
        async run => {
          const r = await run(() => {
            const tap = order => {
              Object.assign(u, { scd: 0, hcd: {}, mp: 150, order });
              return lost(() => cast('thunderclap'));
            };
            return [tap(null), tap({ k: 'attack', g: foes[2] })];
          });
          eq(r, [
            [0, 0.45, 0],
            [0, 0, 0.45],
          ]);
        },
      ),
};
