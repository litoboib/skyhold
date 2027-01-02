// The Rainwright, an Archer's path (js/pathtables2.js, js/rains.js): what each weapon makes of its shots,
// each skill, the second fall on those the first one hit, both masteries, the moments one who acts by
// themselves waits for, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near -- put into the game by stand() */

const fight = (o, run) =>
  withGame({ seed: 'rainwright' }, async game => {
    await game.evaluate(stand, { path: 'rainwright', cls: 'Archer', def: 0, weapon: null, ...o });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['side_nock', 'orchard_rain', 'mud_scatter', 'low_ceiling', 'threshing_fan'],
  bar = (...change) => BAR.map((id, i) => 'rainwright_' + (change[i] || id)),
  PAIR = [
    [150, 0],
    [150, 30],
  ],
  LONE = [[150, 0]];

module.exports = {
  'Side Nock: each weapon’s arrows do their share of the shot, and the neighbour is hit once however many land':
    async () => {
      for (const [weapon, main] of [
        [null, 0.95],
        ['bow', 1.14],
        ['longbow', 1.14],
        ['hcrossbow', 1.14],
        ['dcrossbow', 1.43], // (3 x 0.5 x 0.95)
      ])
        await fight({ at: [...PAIR, [150, 80]], weapon }, async run => {
          const r = await run(() => {
            const shots = lost(() => raidStrike(u, foes[0])),
              rw = u.rw && [u.rw.shots, !!u.rw.pierce];
            RAID.acc = -1000;
            return { shots, rw, missed: lost(() => raidStrike(u, foes[0])), hp: u.hp === u.max };
          });
          eq(r.shots, [main, 0.3, 0], weapon);
          eq(r.missed, [0, 0, 0], 'none landed: nothing for the neighbour');
          ok(r.hp && !!r.rw === !!weapon, weapon);
        });
    },

  'armor is taken off each arrow as ever, and a heavy crossbow’s bolt alone passes it by': () =>
    fight({ at: LONE, weapon: 'bow', def: 5 }, async run => {
      const r = await run(() => {
        u.atk = 100;
        const shot = lost(() => raidStrike(u, foes[0]));
        u.rw = { shots: 1, hit: 1.2, pierce: 1 };
        return [shot, lost(() => raidStrike(u, foes[0])), lost(() => cast('mud_scatter'))];
      });
      eq(r, [[1.04], [1.14], [0.75]]);
    }),

  'an Archer on no path shoots as ever': () =>
    fight({ at: PAIR, weapon: 'bow' }, async run => {
      const r = await run(() => {
        delete u.c.path;
        return [lost(() => raidStrike(u, foes[0])), paceOf(u) === RAID.atkCd.ranged];
      });
      eq(r, [[1.2, 0], true]);
    }),

  'the second fall is harder on those the first one hit, by rank, and not on who comes later':
    async () => {
      for (const [lv, more] of [
        [15, 0.15],
        [20, 0.25],
      ])
        await fight({ at: [...PAIR, [150, 100], [150, -30]], lv }, async run => {
          const r = await run(() => {
            const first = lost(() => cast('orchard_rain', { x: foes[0].x, y: foes[0].y })),
              walk = (g, dy) => (g.y += dy);
            walk(foes[1], 200); // (gone)
            walk(foes[2], -70); // (come)
            walk(foes[3], -200);
            const before = lost(() => go(1.4));
            walk(foes[3], 200); // (away and back again)
            return { first, before, second: lost(() => go(0.2)), over: lost(() => go(3)) };
          });
          eq(r.first, [0.55, 0.55, 0, 0.55]);
          eq(r.before, [0, 0, 0, 0]);
          eq(r.second, [0.65 + more, 0, 0.65, 0.65 + more]);
          eq(r.over, [0, 0, 0, 0]);
        });
    },

  'two casts keep their own count, and nothing falls once the Archer has': () =>
    fight({ at: LONE, slots: bar('', '', 'roof_nails') }, async run => {
      const r = await run(() => {
        cast('orchard_rain');
        foes[0].x += 200;
        u.scd = 0;
        cast('roof_nails', { x: foes[0].x - 200, y: foes[0].y }); // (meets nobody: not spent)
        const spent = !!u.hcd.rainwright_roof_nails;
        foes[0].x -= 200;
        cast('roof_nails');
        const both = lost(() => go(1.6));
        Object.assign(u, { scd: 0, hcd: {} });
        cast('orchard_rain');
        u.dead = true;
        return { spent, both, after: lost(() => go(2)) };
      });
      eq(r, { spent: false, both: [2.15], after: [0] }); // (1.25 of the nails and 0.9 of the rain)
    }),

  'Drum Nock is harder where more of their own arrows are about to fall, and only there': () =>
    fight({ at: [...LONE, [150, 100]], slots: bar('drum_nock') }, async run => {
      const r = await run(() => {
        const dry = lost(() => raidStrike(u, foes[0]));
        cast('orchard_rain', { x: foes[0].x, y: foes[0].y });
        const wet = lost(() => raidStrike(u, foes[0])),
          beside = lost(() => raidStrike(u, foes[1]));
        go(1.6);
        return [dry, wet, beside, lost(() => raidStrike(u, foes[0])), paceOf(u)];
      });
      eq(r, [[1, 0], [1.12, 0], [0, 1], [1, 0], 1.1]);
    }),

  'Mud Scatter slows, Low Ceiling breaks a cast and hits those right beside, the fan keeps to its width and length':
    () =>
      fight(
        {
          at: [
            [60, 0],
            [60, 25],
            [60, 60],
            [-60, 0],
            [140, 0],
          ],
        },
        async run => {
          const r = await run(() => {
            const next = () => Object.assign(u, { scd: 0, hcd: {} });
            foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 };
            const roof = lost(() => cast('low_ceiling')),
              broken = !foes[0].cast;
            next();
            const fan = lost(() => cast('threshing_fan', { x: u.x + 50, y: u.y }));
            next();
            const behind = lost(() => cast('threshing_fan', { x: u.x - 50, y: u.y }));
            next();
            const nobody = cast('threshing_fan', { x: u.x, y: u.y - 50 });
            const mud = lost(() => cast('mud_scatter', { x: u.x + 60, y: u.y }));
            return {
              roof,
              broken,
              fan,
              behind,
              nobody,
              mud,
              slow: foes.map(g => near(g.dragPace || 1)),
            };
          });
          ok(r.nobody, 'nobody that way: it says so, and is not spent');
          delete r.nobody;
          eq(r, {
            ...{ roof: [1, 0.45, 0, 0, 0], broken: true, fan: [1, 1, 0, 0, 0] },
            ...{ behind: [0, 0, 0, 1, 0], mud: [0.8, 0.8, 0, 0, 0] },
            slow: [0.65, 0.65, 1, 1, 1],
          });
        },
      ),

  'Late Harvest looks at their health as it falls; Black Orchard falls twice, wide': () =>
    fight({ at: [...PAIR, [150, 65]], slots: bar('', '', 'late_harvest') }, async run => {
      const r = await run(() => {
        foes[0].hp = foes[0].max * 0.41;
        foes[1].hp = foes[1].max * 0.4;
        const now = lost(() => cast('late_harvest', { x: foes[0].x, y: foes[0].y }));
        foes[0].hp = foes[0].max * 0.39;
        const falls = lost(() => go(1.1));
        foes.forEach(g => (g.hp = g.max));
        Object.assign(u, { scd: 0, hcd: {} });
        const black = lost(() => cast('black_orchard', { x: foes[0].x, y: foes[0].y }));
        return { now, falls, black, again: lost(() => go(2.1)) };
      });
      eq(r, {
        ...{ now: [0, 0, 0], falls: [1.5, 0.9, 0] },
        ...{ black: [1.1, 1.1, 1.1], again: [1.8, 1.8, 1.8] },
      });
    }),

  'the masteries: Low Branches slows with the first fall, never a boss; Roofing Crew widens the second':
    async () => {
      await fight({ at: PAIR, mastery: 'rainwright_low_branches' }, async run => {
        const r = await run(() => {
          foes[1].boss = true;
          cast('orchard_rain');
          const slow = foes.map(g => near(g.dragPace || 1));
          go(1.45);
          const still = foes[0].drag > 0;
          go(0.2);
          return [slow, still, foes[0].drag > 0];
        });
        eq(r, [[0.7, 1], true, false]);
      });
      await fight(
        {
          at: [
            [150, 0],
            [150, 40],
          ],
          ...{ slots: bar('', '', 'roof_nails'), mastery: 'rainwright_roofing_crew' },
        },
        async run => {
          const r = await run(() => {
            const spot = { x: foes[0].x, y: foes[0].y };
            return [lost(() => cast('roof_nails', spot)), lost(() => go(1.1))];
          });
          eq(r, [
            [0.7, 0],
            [1.25, 1],
          ]);
        },
      );
    },

  'by themselves they wait for the moment of each skill': () =>
    fight(
      {
        at: [
          [150, 0],
          [150, 25],
          [150, -20],
          [150, 15],
        ],
        slots: bar('', '', 'roof_nails', '', 'late_harvest'),
      },
      async run => {
        const r = await run(() => {
          const used = (n, f = () => {}) => {
            Object.assign(u, { hcd: {}, scd: 0 });
            R.strikes = [];
            R.casts = {};
            foes.forEach((g, i) =>
              Object.assign(g, { dead: i >= n, hp: g.max, boss: false, pin: 0, cast: null }),
            );
            f();
            const out = [];
            for (let i = 0; i < 9; i++) {
              u.scd = 0;
              pathTurn(u, raidAggro());
            }
            for (const k in R.casts) out.push(k.replace('path:rainwright_', ''));
            return out;
          };
          return {
            lone: used(1),
            pinned: used(1, () => (foes[0].pin = 2)),
            boss: used(1, () => (foes[0].boss = true)),
            hurtBoss: used(1, () => Object.assign(foes[0], { boss: true, hp: foes[0].max * 0.3 })),
            two: used(2),
            weak: used(2, () => (foes[1].hp = foes[1].max * 0.3)),
            four: used(4),
            casting: used(4, () => (foes[0].cast = { k: 'chant', from: R.t, end: R.t + 9 })),
            seen: used(1, () => (foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 })),
          };
        });
        eq(r, {
          ...{ lone: [], pinned: ['roof_nails'], boss: ['orchard_rain', 'roof_nails'] },
          hurtBoss: ['orchard_rain', 'roof_nails', 'late_harvest'],
          two: ['orchard_rain', 'roof_nails'],
          weak: ['orchard_rain', 'roof_nails', 'late_harvest'],
          four: ['low_ceiling', 'black_orchard', 'orchard_rain', 'roof_nails'],
          // (A cast not noticed yet: Low Ceiling is kept for it.)
          casting: ['black_orchard', 'orchard_rain', 'roof_nails'],
          seen: ['low_ceiling'],
        });
      },
    ),

  'a shot that would do nothing special goes to one where it does, but never away from whom the tank fights':
    () =>
      fight({ at: [[150, -100], ...PAIR] }, async run => {
        const r = await run(() => {
          const tank = R.units[1],
            i = (g, by) => foes.indexOf(ratherShoot(by || u, g, tank)),
            crowd = [i(foes[0]), i(foes[2])];
          foes[0].tgt = tank;
          const kept = i(foes[0]);
          foes[0].tgt = u;
          u.c.path.slots[0] = 'rainwright_drum_nock';
          const dry = i(foes[0]);
          cast('orchard_rain', { x: foes[2].x, y: foes[2].y });
          const wet = i(foes[0]);
          delete u.c.path;
          return { crowd, kept, dry, wet: wet > 0, none: i(foes[0]) };
        });
        eq(r, { crowd: [1, 2], kept: 0, dry: 0, wet: true, none: 0 });
      }),

  'arrows still to fall are kept when a trip is put away, with whom they hit first': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        cast('orchard_rain');
        // (Through text, as the save goes: js/mistpack.js.)
        const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
          [s] = kept.strikes;
        return [
          s !== R.strikes[0] && s.again.hit.length === 1 && kept.gobs.includes(s.again.hit[0]),
          s.u === kept.units[0],
          near(s.at - s.rain) === 1.5 && near(s.again.pow) === 0.25,
        ];
      });
      eq(r, [true, true, true]);
    }),

  'nothing of it gives anybody health': () =>
    fight({ at: PAIR, slots: bar('', '', 'roof_nails', '', 'late_harvest') }, async run => {
      const r = await run(() => {
        R.units.forEach(w => (w.hp = w.max / 2));
        for (const id of pathSkills('rainwright').filter(id => PATH_SKILLS[id].cd)) {
          const n = pathSlots(u.c).indexOf(id);
          if (n < 0 && PATH_SKILLS[id].bank === 'flex') u.c.path.slots[3] = id;
          Object.assign(u, { hcd: {}, scd: 0 });
          cast(id.replace('rainwright_', ''));
          raidStrike(u, foes[0]);
          go(0.5);
        }
        return R.units.map(w => w.hp <= w.max / 2);
      });
      ok(r.every(Boolean), r.join());
    }),
};
