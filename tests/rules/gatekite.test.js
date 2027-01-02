// The Gatekite, an Archer's path (js/pathtables2.js, js/tightline.js): the cord that catches whatever has
// come close to whom it hunts, pushing it away, pins and circles of arrows round a friend, both masteries,
// whom one who acts by themselves picks, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near, hunt, friend -- put into the game by stand() and below */

const fight = (o, run) =>
  withGame({ seed: 'gatekite' }, async game => {
    await game.evaluate(stand, { path: 'gatekite', cls: 'Archer', def: 0, weapon: null, ...o });
    await game.evaluate(() => {
      window.friend = R.units[1];
      // Monster g hunts the tank, who stands `gap` before it (on the far side from the Archer).
      window.hunt = (g, gap) => {
        g.tgt = friend;
        Object.assign(friend, { x: g.x + gap, y: g.y, hp: 1e9, max: 1e9 });
      };
    });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['escort_shot', 'towline', 'wheel_pin', 'cut_the_cry', 'gravel_wake'],
  bar = (...change) => BAR.map((id, i) => 'gatekite_' + (change[i] || id)),
  LONE = [[150, 0]];

module.exports = {
  'Tight Line: a shot on a monster 2.5 m from whom it hunts does more, by rank, however many arrows land':
    async () => {
      for (const [lv, weapon, shot, more, pace] of [
        [15, null, 1, 0.3, 0.75],
        [20, null, 1, 0.45, 0.65],
        [20, 'bow', 1.2, 0.45, 0.65],
        [20, 'dcrossbow', 1.5, 0.45, 0.65],
      ])
        await fight({ at: LONE, lv, weapon }, async run => {
          const r = await run(() => {
            const at = gap => {
              hunt(foes[0], gap);
              foes[0].cords = null;
              foes[0].drag = 0;
              return [lost(() => raidStrike(u, foes[0]))[0], near(pace(foes[0]))];
            };
            const out = [at(50), at(50.2)];
            foes[0].tgt = null;
            foes[0].cords = null;
            return [...out, lost(() => raidStrike(u, foes[0]))[0]];
          });
          eq(
            r,
            [[Math.round((shot + more) * 100) / 100, pace], [shot, 1], shot],
            lv + ' ' + weapon,
          );
        });
    },

  'the cord catches the same monster again after five seconds, and a missed shot does not use it':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          hunt(foes[0], 40);
          const shot = () => lost(() => raidStrike(u, foes[0]))[0],
            t = R.t;
          RAID.acc = -1000;
          // (Even so one in many lands.)
          let missed = 1;
          while (!R.missed) {
            foes[0].cords = null;
            missed = shot();
          }
          RAID.acc = 1000;
          const first = shot();
          R.t = t + 4.99;
          const early = shot();
          R.t = t + 5;
          return [missed, first, early, shot(), shot()];
        });
        eq(r, [0, 1.45, 1, 1.45, 1]);
      }),

  'Close String is harder at a monster close to the Archer': () =>
    fight(
      {
        at: [
          [80, 0],
          [90, 40],
        ],
        slots: bar('close_string'),
      },
      async run => {
        const r = await run(() => {
          foes.forEach(g => (g.tgt = null));
          return [
            lost(() => raidStrike(u, foes[0])),
            lost(() => raidStrike(u, foes[1])),
            paceOf(u),
          ];
        });
        eq(r, [[1, 0], [0, 0.9], 0.95]);
      },
    ),

  'Towline pushes a monster away from whom it hunts; a boss stays and takes more; one that hunts nobody is only hit':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          const g = foes[0],
            tow = f => {
              Object.assign(u, { hcd: {}, scd: 0 });
              Object.assign(g, { boss: false, x: u.x + 150, y: u.y, shove: null });
              hunt(g, 30);
              f?.();
              const x = g.x,
                hit = lost(() => cast('towline'))[0];
              go(0.5);
              return [hit, Math.round(x - g.x)];
            };
          return [tow(), tow(() => (g.boss = true)), tow(() => (g.tgt = null))];
        });
        eq(r, [
          [1, 40], // (toward the Archer: the friend stands on the far side)
          [1.45, 0],
          [1, 0],
        ]);
      }),

  'Long Rope pushes 3 m, and a wall on the way is a hit more; never on a boss': () =>
    fight({ at: LONE, mastery: 'gatekite_long_rope' }, async run => {
      const r = await run(() => {
        const g = foes[0],
          { grid, cols, walkCell = DCELL } = R.map;
        // The friend stands below it, so it goes up: 16 further on stands a wall, or none.
        g.y = Math.floor(g.y / walkCell) * walkCell + 16;
        const { x, y } = g,
          above = (Math.floor(y / walkCell) - 1) * cols + Math.floor(x / walkCell),
          tow = (wall, boss = false) => {
            Object.assign(u, { hcd: {}, scd: 0 });
            grid[above] = wall ? 0 : 1;
            Object.assign(g, { boss, x, y, shove: null, tgt: friend });
            Object.assign(friend, { x, y: y + 30 });
            const hit = lost(() => cast('towline'))[0];
            go(0.5);
            return [hit, Math.round(y - g.y)];
          };
        return [tow(false), tow(true), tow(true, true)];
      });
      eq(r[0], [1, 60]);
      eq(r[1][0], 1.4);
      ok(r[1][1] > 8 && r[1][1] <= 16, 'stopped at the wall: ' + r[1][1]);
      eq(r[2], [1.45, 0]);
    }),

  'Wheel Pin pins, Cut the Cry breaks a cast, Gravel Wake slows all round a friend': () =>
    fight({ at: [...LONE, [150, 30], [150, 90]] }, async run => {
      const r = await run(() => {
        const next = () => Object.assign(u, { scd: 0, hcd: {} });
        hunt(foes[0], 60);
        const pin = lost(() => cast('wheel_pin')),
          held = near(foes[0].pin);
        next();
        foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 };
        const cut = lost(() => cast('cut_the_cry')),
          broken = !foes[0].cast;
        next();
        Object.assign(friend, { x: foes[0].x + 20, y: foes[0].y });
        const wake = lost(() => cast('gravel_wake', { x: friend.x, y: friend.y }));
        return { pin, held, cut, broken, wake, slow: foes.map(g => near(g.dragPace || 1)) };
      });
      eq(r, {
        ...{ pin: [0.85, 0, 0], held: 2.5, cut: [1.15, 0, 0], broken: true },
        ...{ wake: [0.8, 0.8, 0], slow: [0.6, 0.6, 1] },
      });
    }),

  'Running Knot hits again only if the monster has got 1.5 m from where it was hit, pushed or not':
    () =>
      fight({ at: LONE, slots: bar('', '', 'running_knot') }, async run => {
        const r = await run(() => {
          const knot = move => {
            Object.assign(u, { hcd: {}, scd: 0 });
            Object.assign(foes[0], { x: u.x + 150, y: u.y });
            const first = lost(() => cast('running_knot'))[0];
            foes[0].y += move;
            const wait = lost(() => go(1.4))[0];
            return [first, wait, lost(() => go(0.2))[0]];
          };
          // (There and back again is not away.)
          const back = knot(50);
          Object.assign(u, { hcd: {}, scd: 0 });
          cast('running_knot');
          foes[0].y += 50;
          go(1);
          foes[0].y -= 50;
          const returned = lost(() => go(1))[0];
          return [back, knot(29), knot(30), returned];
        });
        eq(r, [[1, 0, 0.75], [1, 0, 0], [1, 0, 0.75], 0]);
      }),

  'Gate Bolt is harder on one that is held, by whomever; Iron Ferrule more, and ends the Archer’s own pin':
    async () => {
      const bolt = [...bar('', '', 'gate_bolt').slice(0, 3), ...bar().slice(3)],
        both = bar('', '', 'gate_bolt', 'wheel_pin');
      await fight({ at: LONE, slots: bolt }, async run => {
        const r = await run(() => {
          const shot = o => {
            Object.assign(u, { hcd: {}, scd: 0 });
            Object.assign(foes[0], { pin: 0, drag: 0, slow: 0, ...o });
            return lost(() => cast('gate_bolt'))[0];
          };
          return [shot({}), shot({ pin: 1 }), shot({ slow: 1 }), shot({ drag: 1, dragPace: 0.7 })];
        });
        eq(r, [1.5, 2, 2, 2]);
      });
      await fight({ at: LONE, slots: both, mastery: 'gatekite_iron_ferrule' }, async run => {
        const r = await run(() => {
          const again = () => Object.assign(u, { hcd: {}, scd: 0 });
          cast('wheel_pin');
          go(0.5);
          again();
          const own = [lost(() => cast('gate_bolt'))[0], foes[0].pin > 0];
          again();
          cast('wheel_pin');
          foes[0].pin = 9; // (someone else holds it for longer)
          again();
          const others = [lost(() => cast('gate_bolt'))[0], foes[0].pin > 0];
          again();
          Object.assign(foes[0], { pin: 0, slow: 1 });
          return [own, others, lost(() => cast('gate_bolt'))[0]];
        });
        eq(r, [[2.25, false], [2.25, true], 2]);
      });
    },

  'Bar the Road: two goblins and a boss round a friend take 2.1, 2.1 and 2.9, and only the goblins are pinned':
    () =>
      fight({ at: [...LONE, [150, 60], [150, -60], [150, 200]] }, async run => {
        const r = await run(() => {
          foes[2].boss = true;
          Object.assign(friend, { x: foes[0].x, y: foes[0].y });
          const hit = lost(() => cast('bar_the_road', { x: friend.x, y: friend.y }));
          return { hit, pin: foes.map(g => near(g.pin || 0)), full: friend.hp <= friend.max };
        });
        eq(r, { hit: [2.1, 2.1, 2.9, 0], pin: [2, 2, 0, 0], full: true });
      }),

  'by themselves they wait for the moment of each skill': () =>
    fight(
      { at: [...LONE, [150, 20], [150, -20]], slots: bar('', '', '', 'gate_bolt') },
      async run => {
        const r = await run(() => {
          const used = (n, gap, f = () => {}) => {
            Object.assign(u, { hcd: {}, scd: 0 });
            Object.assign(R, { strikes: [], casts: {} });
            foes.forEach((g, i) =>
              Object.assign(g, {
                ...{ dead: i >= n, hp: g.max, boss: false, pin: 0, slow: 0, drag: 0, cast: null },
                tgt: friend,
              }),
            );
            Object.assign(friend, { x: foes[0].x + gap, y: foes[0].y });
            f();
            for (let i = 0; i < 9; i++) {
              u.scd = 0;
              pathTurn(u, raidAggro());
            }
            return Object.keys(R.casts).map(k => k.replace('path:gatekite_', ''));
          };
          const out = {
            far: used(1, 120),
            running: used(1, 80),
            there: used(1, 24),
            three: used(3, 45),
            right: used(3, 10), // (right at the friend: pushed first)
            boss: used(1, 200, () => (foes[0].boss = true)),
          };
          u.c.path.slots[3] = 'gatekite_cut_the_cry';
          out.cast = used(
            1,
            200,
            () => (foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 }),
          );
          out.nobody = used(1, 200);
          return out;
        });
        eq(r, {
          far: [],
          running: ['wheel_pin', 'gate_bolt'],
          there: ['towline', 'gravel_wake', 'gate_bolt'],
          three: ['bar_the_road', 'towline', 'gate_bolt'],
          right: ['towline', 'bar_the_road', 'gate_bolt'],
          boss: ['towline', 'gate_bolt'],
          ...{ cast: ['cut_the_cry'], nobody: [] },
        });
      },
    ),

  'their plain shots go to whatever is closest to a friend, and leave the tank’s monster for it':
    () =>
      fight({ at: [...LONE, [100, 60], [100, -60]] }, async run => {
        const r = await run(() => {
          foes[0].tgt = friend;
          Object.assign(friend, { x: foes[0].x + 100, y: foes[0].y });
          const me = foes.indexOf(ratherShoot(u, foes[0], friend));
          u.x = foes[1].x - 30;
          u.y = foes[1].y;
          const close = foes.indexOf(ratherShoot(u, foes[0], friend));
          delete u.c.path;
          return [me, close, foes.indexOf(ratherShoot(u, foes[0], friend))];
        });
        eq(r, [0, 1, 0]); // (nobody near enough to anybody: the tank's)
      }),

  'a put away trip keeps the cords and the pins that are their own; nothing of it gives anybody health':
    () =>
      fight({ at: LONE, slots: bar('', '', '', 'running_knot') }, async run => {
        const r = await run(() => {
          hunt(foes[0], 40);
          raidStrike(u, foes[0]);
          cast('wheel_pin');
          u.scd = 0;
          cast('running_knot');
          const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
            g = kept.gobs[R.gobs.indexOf(foes[0])];
          R.units.forEach(w => (w.hp = w.max / 2));
          for (const id of pathSkills('gatekite').filter(id => PATH_SKILLS[id].cd)) {
            if (!pathSlots(u.c).includes(id) && PATH_SKILLS[id].bank === 'flex')
              u.c.path.slots[4] = id;
            Object.assign(u, { hcd: {}, scd: 0 });
            cast(id.replace('gatekite_', ''));
            raidStrike(u, foes[0]);
            go(0.5);
          }
          return [
            g.cords.get(kept.units[0]) === foes[0].cords.get(u) || g.cords.has(kept.units[0]),
            g.ours.u === kept.units[0],
            kept.strikes[0].on === g && !!kept.strikes[0].one,
            R.units.every(w => w.hp <= w.max / 2),
          ];
        });
        ok(r.every(Boolean), r.join());
      }),
};
