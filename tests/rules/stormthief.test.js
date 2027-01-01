// The Storm Thief, a Mage's path (js/pathtables.js, js/stormname.js): where the name goes, the sparks,
// each skill, both masteries, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near -- put into the game by stand() */

const fight = (o, run) =>
  withGame({ seed: 'stormthief' }, async game => {
    await game.evaluate(stand, { path: 'storm_thief', ...o });
    await run(f => game.evaluate(f));
  });
const BAR = ['storm_ink', 'false_name', 'ball_lightning', 'crosscurrent', 'thunderclap'],
  bar = (...change) => BAR.map((id, i) => 'storm_thief_' + (change[i] || id)),
  // Three, too far from each other for a spark (which reaches 80).
  APART = [
    [110, 0],
    [0, -110],
    [-110, 0],
  ];

module.exports = {
  'the name jumps to those not struck yet; the fourth bolt strikes one of them again, never the last one':
    () =>
      fight({ at: APART }, async run => {
        const r = await run(() => {
          const rounds = [];
          for (let n = 0; n < 6; n++) {
            Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: { k: 'attack', g: foes[0] } });
            const now = lost(() => cast('false_name'));
            u.order = null;
            // (Who bolts one to four strike.)
            const who = [1, 1, 1, 1].map((s, i) =>
              lost(() => go(i ? 1 : 1.05))
                .map((x, k) => (x ? k + ':' + x : ''))
                .join(''),
            );
            rounds.push([now.join(), who, !!u.lit]);
          }
          return rounds;
        });
        for (const [now, who, still] of r) {
          eq([now, still], ['0,0,0', false]);
          eq(who[0], '0:0.7', 'first who was named');
          eq([...who.slice(0, 3)].sort(), ['0:0.7', '1:0.7', '2:0.7'], 'then the two others');
          ok(who[3] !== who[2] && /^[012]:0\.7$/.test(who[3]), 'the last: ' + who.join());
        }
        ok(new Set(r.map(x => x[1].join())).size > 1, 'by chance');
      }),

  'one alone takes all four; a slain bearer passes the name on; with nobody left it goes out': () =>
    fight({ at: APART.slice(0, 2) }, async run => {
      const r = await run(() => {
        const begin = () =>
          Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: { k: 'attack', g: foes[0] } });
        begin();
        cast('false_name');
        foes[0].dead = true;
        const passed = lost(() => go(1.05)),
          alone = lost(() => go(3.1));
        foes[0].dead = false;
        begin();
        cast('false_name');
        for (const g of foes) g.dead = true;
        go(1.05);
        return { passed, alone, out: u.lit };
      });
      eq(r, { passed: [0, 0.7], alone: [0, 2.1], out: null });
    }),

  'First Contact: the first bolt on each throws a spark at the one nearest it, which goes no further':
    () =>
      fight(
        {
          at: [
            [110, 0],
            [110, 40],
            [110, -60],
          ],
        },
        async run => {
          const r = await run(() => {
            const bolt = lv => {
              Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: { k: 'attack', g: foes[0] } });
              u.c.lv = lv;
              cast('false_name');
              const first = lost(() => go(1.05));
              // (Kept on the same one: no second spark for it.)
              u.lit.g = foes[0];
              return [first, lost(() => go(1))];
            };
            const out = { high: bolt(40), low: bolt(15)[0] };
            u.c.lv = 40;
            u.c.path.mastery = 'storm_thief_open_circuit';
            return { ...out, two: bolt(40)[0] };
          });
          eq(r, {
            ...{
              high: [
                [0.7, 0.5, 0],
                [0.7, 0, 0],
              ],
              low: [0.7, 0.35, 0],
              two: [0.7, 0.5, 0.25],
            },
          });
        },
      ),

  'Stolen Thunder: the last of four on the same one is harder, and only then': () =>
    fight({ at: APART, mastery: 'storm_thief_stolen_thunder' }, async run => {
      const r = await run(() => {
        const four = far => {
          Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: { k: 'attack', g: foes[0] } });
          if (far) for (const g of foes.slice(1)) g.x += 900;
          cast('false_name');
          return lost(() => go(4.1)).reduce((a, x) => a + x, 0);
        };
        return [near(four(false)), near(four(true))];
      });
      eq(r, [2.8, 3.7]);
    }),

  'every third Storm Ink goes through all in its way; Forked Quill takes two': () =>
    fight(
      {
        at: [
          [80, 0],
          [140, 3],
          [90, -60],
        ],
      },
      async run => {
        const r = await run(() => {
          const shot = () => lost(() => raidStrike(u, foes[0])),
            ink = [shot(), shot(), shot(), shot()];
          u.c.path.slots[0] = 'storm_thief_forked_quill';
          return { ink, forked: shot() };
        });
        eq(r, {
          ink: [
            [0.95, 0, 0],
            [0.95, 0, 0],
            [0.95, 0.95, 0],
            [0.95, 0, 0],
          ],
          forked: [0.84, 0.84, 0],
        });
      },
    ),

  'Ball Lightning strikes three times, Crosscurrent at once and twice more, only across the way':
    () =>
      fight(
        {
          at: [
            [110, 0],
            [110, 45],
            [150, 0],
          ],
        },
        async run => {
          const r = await run(() => {
            const at = { x: foes[0].x, y: foes[0].y },
              beats = id => {
                Object.assign(u, { scd: 0, hcd: {}, mp: 150 });
                return [lost(() => cast(id, at)), ...[1.05, 1, 1, 1].map(s => lost(() => go(s)))];
              };
            return { ball: beats('ball_lightning'), cross: beats('crosscurrent') };
          });
          const all = x => [x, x, x],
            two = [0.66, 0.66, 0];
          eq(r.ball, [0, 0.55, 0.55, 0.55, 0].map(all));
          eq(r.cross, [two, two, two, all(0), all(0)]);
        },
      ),

  'Thunderclap breaks casts; Storm Cage holds; Black Lightning is for who bears the name; the ultimate lifts':
    () =>
      fight(
        {
          at: [
            [110, 0],
            [110, 30],
            [-80, 0],
          ],
          slots: bar('', '', 'storm_cage', 'black_lightning'),
        },
        async run => {
          const r = await run(() => {
            const next = () => Object.assign(u, { scd: 0, hcd: {}, mp: 150, order: null }),
              at = { x: foes[0].x, y: foes[0].y };
            foes[1].boss = true;
            foes[0].cast = { from: R.t - 2, end: R.t + 9 };
            const clap = lost(() => cast('thunderclap')),
              broke = !foes[0].cast;
            next();
            const cage = lost(() => cast('storm_cage', at)),
              pins = foes.map(g => near(g.pin || 0));
            next();
            u.order = { k: 'attack', g: foes[1] };
            const plain = lost(() => cast('black_lightning'));
            next();
            u.order = { k: 'attack', g: foes[0] };
            cast('false_name');
            next();
            const lit = lost(() => cast('black_lightning'));
            next();
            const sky = lost(() => cast('the_sky_knows_my_name', at));
            return { clap, broke, cage, pins, plain, lit, sky, up: foes.map(g => g.daze > 0) };
          });
          eq(r, {
            ...{ clap: [1, 1, 0], broke: true, cage: [1.11, 1.11, 0], pins: [2, 0, 0] },
            ...{ plain: [0, 1.71, 0], lit: [2.3, 0, 0], sky: [5.4, 5.4, 0] },
            up: [true, false, false],
          });
        },
      ),

  'by themselves they use every skill of the path, and no health ever comes back': () =>
    fight(
      {
        at: [
          [110, 0],
          [110, 20],
          [130, -15],
        ],
        slots: bar('', '', '', '', 'black_lightning'),
      },
      async run => {
        const r = await run(() => {
          const used = new Set(),
            at = foes.map(g => [g.x - u.x, g.y - u.y]);
          let healed = false;
          u.hp = u.max / 2;
          for (let i = 0; i < 200; i++) {
            if (i === 100) u.c.path.slots = pathStart('storm_thief');
            Object.assign(u, { scd: 0, mp: 150 });
            foes.forEach((g, n) =>
              Object.assign(g, { tgt: u, x: u.x + at[n][0], y: u.y + at[n][1] }),
            );
            if (i % 40 === 0) foes[0].cast = { from: R.t - 2, end: R.t + 9 };
            raidSkill(u, foes);
            used.add(u.tag);
            const was = u.hp;
            go(0.5);
            healed ||= u.hp > was + 1e-9;
          }
          return { used: [...used], healed };
        });
        ok(!r.healed, 'health came back');
        for (const n of [
          ...['False Name', 'Ball Lightning', 'Crosscurrent', 'Thunderclap', 'Black Lightning'],
          'The Sky Knows My Name',
        ])
          ok(r.used.includes(n), n + ' was never used: ' + r.used.join());
      },
    ),
};
