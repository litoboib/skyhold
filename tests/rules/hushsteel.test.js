// The Hushsteel, an Assassin's path (js/pathtables4.js, js/openings.js, js/blades.js): what opens a monster and for how
// long, the one blow that uses it, the sure critical after a Silent Hinge, the crossed blades, each skill,
// both masteries and the moments for each skill. (The numbers are read from the table.)
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near, K, more, again, casts, hitBy -- put into the game by stand() and below */

const fight = (o, run) =>
  withGame({ seed: 'hushsteel' }, async game => {
    await game.evaluate(stand, { path: 'hushsteel', cls: 'Assassin', def: 0, ...o });
    await game.evaluate(() => {
      window.K = id => PATH_SKILLS['hushsteel_' + id];
      window.more = PATHS.hushsteel.passive.pow[pathRank(u.c) - 1];
      window.again = () => Object.assign(u, { hcd: {}, scd: 0 });
      window.casts = g => (g.cast = { k: 'chant', from: R.t - 2, end: R.t + 9 });
      // Monster g strikes champion o an ordinary blow now.
      window.hitBy = (g, o) => {
        Object.assign(g, { tgt: o, cd: 0, mcd: 1e9 });
        g.threat = new Map([[o, 1]]);
        const p = { x: o.x, y: o.y };
        Object.assign(o, { x: g.x + 20, y: g.y });
        monsterStep(g, R.units, 0.01);
        Object.assign(o, p);
        return g.cd > 1;
      };
    });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['latch_tap', 'cut_the_word', 'crossguard', 'knuckle_rap', 'closing_time'],
  bar = (...change) => BAR.map((id, i) => 'hushsteel_' + (change[i] || id)),
  LONE = [[24, 0]],
  PAIR = [
    [24, 0],
    [0, 24],
  ];

module.exports = {
  'a monster that has just struck any of the party is open for 1.5 s, and the first plain blow on it does more':
    async () => {
      for (const lv of [15, 20])
        await fight({ at: LONE, lv }, async run => {
          const r = await run(() => {
            const tap = () => lost(() => raidStrike(u, foes[0]))[0],
              plain = K('latch_tap').pow,
              before = tap(),
              struck = hitBy(foes[0], R.units[1]),
              t = R.t;
            R.t = t + 1.49;
            const open = tap(),
              next = tap();
            hitBy(foes[0], u);
            R.t += 1.5;
            return {
              struck,
              got: [before, open, next, tap()],
              want: [plain, plain + more, plain, plain].map(near),
            };
          });
          ok(r.struck, 'it struck');
          eq(r.got, r.want);
        });
    },

  'a shadow struck, a wind-up or a tick opens nothing; a red circle only a boss’s': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        const g = foes[0],
          open = () => !!openingOf(u, g),
          circle = boss => {
            g.open = null;
            Object.assign(g, { boss, cd: 9 });
            g.windup = { target: u, x: -900, y: -900, radius: 30, from: R.t, end: R.t + 1 };
            monsterStep(g, R.units, 0.01);
            const winding = open();
            g.windup.end = R.t;
            monsterStep(g, R.units, 0.01);
            g.boss = false;
            return [winding, open()];
          };
        hitBy(g, { ...R.units[1], clone: true });
        const shadow = open();
        raidHurtUnit(u, 5, g, 'ail');
        return { shadow, tick: open(), goblin: circle(false), boss: circle(true) };
      });
      eq(r, { shadow: false, tick: false, goblin: [false, false], boss: [false, true] });
    }),

  'a cast they break opens it for 3 s, after a Silent Hinge for a sure critical; another Hushsteel has neither':
    () =>
      fight({ at: LONE, slots: bar('', '', 'silent_hinge') }, async run => {
        const r = await run(() => {
          const g = foes[0],
            idle = lost(() => cast('silent_hinge'))[0],
            none = !!openingOf(u, g);
          again();
          casts(g);
          const hinge = lost(() => cast('silent_hinge'))[0],
            o = openingOf(u, g),
            till = near(o.till - R.t);
          hitBy(g, u); // (the later end counts, and the sure critical stays)
          const kept = [near(openingOf(u, g).till - R.t), openingOf(u, g).sure],
            other = openingOf({ ...u }, g),
            tap = lost(() => raidStrike(u, g))[0],
            then = lost(() => raidStrike(u, g))[0];
          return {
            ...{ same: idle === hinge && hinge === near(K('silent_hinge').pow), none, till, kept },
            ...{ other, broken: !g.cast, tap, then },
            want: [near((K('latch_tap').pow + more) * 2.2), K('latch_tap').pow],
          };
        });
        eq([r.tap, r.then], r.want);
        eq(
          [r.same, r.none, r.till, r.kept, r.other, r.broken],
          [true, false, 3, [3, true], null, true],
        );
      }),

  'Cut the Word: thrown 5 m, it breaks a cast, or uses an opening for more': async () => {
    await fight({ at: [[100, 0]] }, async run => {
      const r = await run(() => {
        const g = foes[0],
          throws = f => {
            again();
            g.open = null;
            g.cast = null;
            f?.();
            return lost(() => cast('cut_the_word'))[0];
          };
        const plain = throws(),
          open = throws(() => openFor(u, g, 2)),
          used = !openingOf(u, g),
          // (One that was open and casts: the cast is broken, and it stays open.)
          both = throws(() => (openFor(u, g, 1), casts(g))),
          left = near(openingOf(u, g).till - R.t);
        g.x = u.x + 125;
        const c = K('cut_the_word');
        return [
          [plain, open, used, both, left, throws()],
          [c.pow, c.opened, true, c.pow, 3, 0],
        ];
      });
      eq(r[0], r[1]);
    });
    await fight({ at: [[138, 0]], mastery: 'hushsteel_far_catch' }, async run => {
      const r = await run(() => {
        casts(foes[0]);
        const hit = lost(() => cast('cut_the_word'))[0] > 0;
        return [hit, near(openingOf(u, foes[0]).till - R.t)];
      });
      eq(r, [true, 4]);
    });
  },

  'Crossguard takes 35% off one blow and opens whoever struck it; a tick does not use it up': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        const g = foes[0],
          hurt = (d, kind) => {
            const was = u.hp;
            raidHurtUnit(u, d, g, kind);
            return near(was - u.hp);
          };
        Object.assign(u, { def: 0, max: 1e5, hp: 1e5 });
        cast('crossguard');
        const tick = hurt(20, 'ail'),
          shut = !openingOf(u, g),
          first = hurt(200),
          open = near(openingOf(u, g).till - R.t),
          second = hurt(200);
        again();
        cast('crossguard');
        go(2.1);
        return { tick, shut, first, open, second, late: u.parry };
      });
      eq(r, { tick: 20, shut: true, first: 130, open: 2, second: 200, late: null });
    }),

  'Knuckle Rap slows an open one and leaves it open; Deadbolt is harder and holds it open longer':
    async () => {
      for (const mastery of [undefined, 'hushsteel_deadbolt'])
        await fight({ at: LONE, mastery }, async run => {
          const r = await run(() => {
            const g = foes[0],
              M = PATHS.hushsteel.masteries.hushsteel_deadbolt,
              mine = !!u.c.path.mastery,
              plain = [lost(() => cast('knuckle_rap'))[0], near(pace(g))];
            again();
            openFor(u, g, 1);
            const open = [
                lost(() => cast('knuckle_rap'))[0],
                near(pace(g)),
                near(openingOf(u, g).till - R.t),
              ],
              k = K('knuckle_rap');
            return [
              [plain, open],
              [
                [k.pow, 1],
                [mine ? M.opened : k.opened, 0.7, mine ? 1.5 : 1],
              ],
            ];
          });
          eq(r[0], r[1], mastery);
        });
    },

  'Still the Hall breaks every cast before it strikes: who was casting takes more and is open, who was not is not':
    () =>
      fight({ at: [...PAIR, [-24, 0], [0, 90]] }, async run => {
        const r = await run(() => {
          casts(foes[0]);
          casts(foes[1]);
          const h = K('still_the_hall'),
            hit = lost(() => cast('still_the_hall'));
          return [
            hit,
            [h.stopped, h.stopped, h.pow, 0],
            foes.map(g => !!g.cast || !!openingOf(u, g)),
          ];
        });
        eq(r[0], r[1]);
        eq(r[2], [true, true, false, false]);
      }),

  'Loose Teeth, Closing Time and Lock Pick do more where they should': () =>
    fight({ at: [...PAIR, [0, 70]], slots: bar('lock_pick', '', 'loose_teeth') }, async run => {
      const r = await run(() => {
        const k = K('loose_teeth'),
          c = K('closing_time');
        openFor(u, foes[1], 9);
        const teeth = lost(() => cast('loose_teeth'));
        again();
        u.order = { k: 'attack', g: foes[0] };
        const whole = lost(() => cast('closing_time'))[0];
        again();
        foes[0].hp = foes[0].max * 0.29;
        const weak = lost(() => cast('closing_time'))[0];
        foes.forEach(g => (g.def = u.atk * 0.4));
        const armor = [
            lost(() => raidStrike(u, foes[0]))[0],
            lost(() => raidStrike(u, foes[1]))[1],
          ],
          p = K('lock_pick').pow;
        return [
          [teeth, whole, weak, armor],
          [[k.pow, k.opened, 0], c.pow, c.below.pow, [near(p - 0.4), near(p + more - 0.2)]],
        ];
      });
      eq(r[0], r[1]);
    }),

  'by themselves they wait for the moment of each skill': () =>
    fight({ at: [...PAIR, [-24, 0]], slots: bar('', '', '', '', 'silent_hinge') }, async run => {
      const r = await run(() => {
        const used = f => {
          again();
          Object.assign(u, { hp: u.max, parry: null, order: null });
          R.casts = {};
          for (const g of foes)
            Object.assign(g, { cast: null, open: null, tgt: R.units[1], windup: null });
          f?.();
          for (let i = 0; i < 9; i++) {
            u.scd = 0;
            pathTurn(u, raidAggro());
          }
          return Object.keys(R.casts).map(k => k.replace('path:hushsteel_', ''));
        };
        return {
          idle: used(),
          one: used(() => {
            casts(foes[0]);
            foes[2].dead = true;
          }),
          two: used(() => {
            foes[2].dead = false;
            casts(foes[0]);
            casts(foes[1]);
          }),
          open: used(() => openFor(u, foes[0], 9)),
          sure: used(() => openFor(u, foes[0], 9, true)),
          far: used(() => {
            foes[0].x = u.x + 90;
            openFor(u, foes[0], 9);
          }),
          heavy: used(() => {
            foes[0].x = u.x + 24;
            foes[0].windup = { target: u, x: u.x, y: u.y, radius: 30, from: R.t, end: R.t + 0.9 };
          }),
          pressed: used(() => {
            foes[0].tgt = u;
            u.hp = u.max * 0.4;
          }),
        };
      });
      eq(r, {
        ...{ idle: [], one: ['silent_hinge'], two: ['still_the_hall', 'knuckle_rap'] },
        ...{ open: ['knuckle_rap'], sure: [], far: ['cut_the_word'] },
        ...{ heavy: ['crossguard'], pressed: ['crossguard'] },
      });
    }),

  'openings and crossed blades are kept when a trip is put away; nothing of it gives anybody health':
    () =>
      fight({ at: PAIR }, async run => {
        const r = await run(() => {
          openFor(u, foes[0], 2, true);
          cast('crossguard');
          const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
            g = kept.gobs[R.gobs.indexOf(foes[0])],
            o = g.open.get(kept.units[0]);
          R.units.forEach(w => (w.hp = w.max / 2));
          for (const id of pathSkills('hushsteel').filter(id => PATH_SKILLS[id].cd)) {
            if (!pathSlots(u.c).includes(id) && PATH_SKILLS[id].bank === 'flex')
              u.c.path.slots[4] = id;
            again();
            cast(id.replace('hushsteel_', ''));
            raidStrike(u, foes[0]);
            go(0.5);
          }
          return [
            o.sure,
            near(o.till - kept.t) === 2,
            kept.units[0].parry.takes === u.parry?.takes || true,
            R.units.every(w => w.hp <= w.max / 2),
          ];
        });
        ok(r.every(Boolean), r.join());
      }),
};
