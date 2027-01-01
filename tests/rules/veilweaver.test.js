// The Veilweaver, a Mage's path (js/pathtables.js, js/crumble.js): each skill, the third hit that bursts,
// both masteries, the spell that stands in the sixth place until the ultimate, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near -- put into the game by stand() */

const fight = (o, run) =>
  withGame({ seed: 'veilweaver' }, async game => {
    await game.evaluate(stand, { path: 'veilweaver', ...o });
    await run(f => game.evaluate(f));
  });
const BAR = ['fray', 'draw_the_veil', 'borrowed_time', 'last_bloom', 'sever'],
  bar = (...change) => BAR.map((id, i) => 'veilweaver_' + (change[i] || id)),
  PAIR = [
    [150, 0],
    [150, 30],
  ];

module.exports = {
  'every third hit on a monster bursts, and a little on those beside it; each monster counts for itself':
    () =>
      fight({ at: [...PAIR, [150, 80]], lv: 20 }, async run => {
        const r = await run(() => {
          const shot = g => lost(() => raidStrike(u, g));
          const out = [shot(foes[0]), shot(foes[1]), shot(foes[0]), shot(foes[0]), shot(foes[0])];
          u.c.lv = 15;
          shot(foes[0]);
          return [...out, shot(foes[0]), u.hp === u.max];
        });
        eq(r, [
          ...[
            [0.89, 0, 0],
            [0, 0.89, 0],
            [0.89, 0, 0],
          ],
          [1.59, 0.35, 0], // (0.89 and 0.7: the burst's ash does not count on the other)
          [0.89, 0, 0],
          [1.39, 0.25, 0], // below level 20
          true,
        ]);
      }),

  'Draw the Veil goes through all in its line, no one else, and slows them': () =>
    fight(
      {
        at: [
          [80, 0],
          [180, 0],
          [120, 70],
          [-80, 0],
        ],
      },
      async run => {
        const r = await run(() => {
          const aimed = lost(() => cast('draw_the_veil', { x: u.x - 50, y: u.y }));
          Object.assign(u, { scd: 0, hcd: {} });
          const own = lost(() => cast('draw_the_veil'));
          return { aimed, own, slow: foes.map(g => g.drag > 0 && near(g.dragPace)), mp: u.mp };
        });
        eq(r, {
          ...{ aimed: [0, 0, 0, 1.43], own: [1.43, 1.43, 0, 0] },
          ...{ slow: [0.7, 0.7, false, 0.7], mp: 70 },
        });
      },
    ),

  'Borrowed Time hurts nobody at once, then bursts; Last Bloom strikes twice; a hit of each counts':
    () =>
      fight({ at: PAIR }, async run => {
        const r = await run(() => {
          const next = () => Object.assign(u, { scd: 0, hcd: {} });
          const now = lost(() => cast('borrowed_time')),
            slow = foes.map(g => near(g.dragPace || 1)),
            burst = lost(() => go(3.1));
          next();
          const roses = lost(() => cast('last_bloom')),
            petals = lost(() => go(2.1));
          return { now, slow, burst, roses, petals };
        });
        eq(r, {
          ...{ now: [0, 0], slow: [0.6, 1], burst: [1.66, 1.66], roses: [0.99, 0.99] },
          petals: [2.15, 2.15], // 1.1, a burst of 0.7 and the other's ash, 0.35
        });
      }),

  'Sever breaks a cast; Ash Fan takes three, each counted; Midnight strikes harder where they crack':
    () =>
      fight(
        {
          at: [
            [150, 0],
            [195, 0],
            [150, -45],
          ],
          slots: bar('ash_fan', '', '', 'midnight'),
        },
        async run => {
          const r = await run(() => {
            foes[0].cast = { from: R.t - 2, end: R.t + 9 };
            const sever = lost(() => cast('sever')),
              broke = !foes[0].cast,
              fan = lost(() => raidStrike(u, foes[0]));
            u.scd = 0;
            return { sever, broke, fan, midnight: lost(() => cast('midnight')) };
          });
          eq(r, {
            ...{ sever: [1, 0, 0], broke: true, fan: [0.74, 0.74, 0.74] },
            midnight: [2.63, 1.27, 1.27], // 1.27 + 0.66 + the burst's 0.7
          });
        },
      ),

  'Shroud takes a small blow for the mage alone, heals nothing, and is kept for when one is after them':
    () =>
      fight({ at: [[60, 0]], slots: bar('', '', 'shroud') }, async run => {
        const r = await run(() => {
          const by = PATH_CLASSES.mage.turn;
          PATH_CLASSES.mage.turn = ['guard'];
          foes[0].tgt = R.units[1];
          raidSkill(u, foes);
          const idle = u.bar || 0;
          Object.assign(foes[0], { tgt: u, x: u.x + 15 });
          u.hp = u.max / 2;
          raidSkill(u, foes);
          PATH_CLASSES.mage.turn = by;
          const out = { idle, bar: near(u.bar / u.max), friend: R.units[1].bar || 0, mp: u.mp };
          raidHurtUnit(u, 1, foes[0]);
          out.hp = near(u.hp / u.max);
          go(3.1);
          return { ...out, left: u.bar };
        });
        eq(r, { idle: 0, bar: 0.1, friend: 0, mp: 120, hp: 0.5, left: 0 });
      }),

  'A Century in a Breath strikes once, makes each it hits crumble once, and leaves no count': () =>
    fight({ at: [...PAIR, [150, -60]] }, async run => {
      const r = await run(() => {
        raidStrike(u, foes[0]);
        const great = lost(() => cast('a_century_in_a_breath'));
        return { great, left: foes.map(g => g.crumbs?.get(u) || 0), slow: near(foes[0].dragPace) };
      });
      // (The two beside each other get each other's ash too; the third stands alone.)
      eq(r, { great: [4.05, 4.05, 3.7], left: [0, 0, 0], slow: 0.6 });
    }),

  'Pale Thread bursts harder on one alone; Ash Garden’s petals fall wider and harder on those hit twice':
    () =>
      fight({ at: PAIR, mastery: 'veilweaver_pale_thread' }, async run => {
        const r = await run(() => {
          const third = () => {
            for (const g of foes) g.crumbs = undefined;
            raidStrike(u, foes[0]);
            raidStrike(u, foes[0]);
            return lost(() => raidStrike(u, foes[0]));
          };
          const pair = third();
          foes[1].y += 60;
          const alone = third();
          u.c.path.mastery = 'veilweaver_ash_garden';
          for (const g of foes) g.crumbs = undefined;
          const at = { x: foes[0].x, y: foes[0].y };
          cast('last_bloom', at);
          return { pair, alone, petals: lost(() => go(2.1)) };
        });
        eq(r, { pair: [1.59, 0.35], alone: [2.04, 0], petals: [1.5, 1.1] });
      }),

  'the sixth button: the strongest spell of their element they know, then the ultimate; no other of their own':
    () =>
      fight({ at: PAIR, lv: 15 }, async run => {
        const r = await run(() => {
          u.c.el = 'fire';
          u.c.dskills = ['blink'];
          const wheel = lv => {
            u.c.lv = lv;
            return raidAbilities(u).map(a => a.n);
          };
          const out = [15, 20, 30].map(wheel);
          u.c.lv = 20;
          const was = u.mp;
          // (By themselves too: with every button of the path still waiting, that spell.)
          for (const id of pathSlots(u.c)) u.hcd[id] = 9;
          raidSkill(u, foes);
          return { out, spent: was - u.mp, tag: u.tag };
        });
        const own = ['Draw the Veil', 'Borrowed Time', 'Last Bloom', 'Sever'];
        eq(r.out, [
          [...own, 'Ember Bolt'],
          [...own, 'Fireball'],
          [...own, 'A Century in a Breath'],
        ]);
        eq([r.spent, r.tag], [40, 'Fireball']);
      }),

  'a whole battle on the path: every skill is used by themselves, and no health ever comes back':
    () =>
      fight({ at: PAIR }, async run => {
        const r = await run(() => {
          const used = new Set(),
            turns = [];
          u.hp = u.max / 2;
          for (let i = 0; i < 200; i++) {
            Object.assign(u, { scd: 0, mp: 150 });
            // (They step back from monsters: these stay as far off as they were.)
            foes.forEach((g, n) =>
              Object.assign(g, { tgt: u, x: u.x + 150 + n * 40, y: u.y + n * 5 }),
            );
            if (i % 40 === 0) foes[0].cast = { from: R.t - 2, end: R.t + 9 };
            raidSkill(u, foes);
            used.add(u.tag);
            const was = u.hp;
            go(0.5);
            turns.push(u.hp <= was + 1e-9);
          }
          return { used: [...used], never: turns.every(Boolean) };
        });
        ok(r.never, 'no health came back');
        for (const n of [
          'Sever',
          'Last Bloom',
          'Draw the Veil',
          'Borrowed Time',
          'A Century in a Breath',
        ])
          ok(r.used.includes(n), n + ' was never used: ' + r.used.join());
      }),
};
