// The Stillstring, an Archer's path (js/pathtables2.js, js/setheels.js, js/shotwho.js): the settled shot of one
// who has stood still, the red feather, armor passed by, the great shot that takes a second, the stake, both
// masteries, whom one who acts by themselves picks, and that nothing of it heals.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near, settle -- put into the game by stand() and below */

const fight = (o, run) =>
  withGame({ seed: 'stillstring' }, async game => {
    await game.evaluate(stand, { path: 'stillstring', cls: 'Archer', def: 0, weapon: null, ...o });
    await game.evaluate(() => {
      // They have stood here for `s` seconds.
      window.settle = s => {
        go(0.05);
        u.stood.at = R.t - s;
      };
    });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['quiet_draw', 'red_fletching', 'rivet_shot', 'hock_cord', 'narrow_gap'],
  bar = (...change) => BAR.map((id, i) => 'stillstring_' + (change[i] || id)),
  LONE = [[150, 0]];

module.exports = {
  'Set Heels: after 1.2 s without a step a shot is harder, by rank, at a monster 6 m off and no nearer':
    async () => {
      for (const [lv, weapon, plain, firm] of [
        [15, null, 1.1, 1.18],
        [20, null, 1.1, 1.24],
        [20, 'bow', 1.32, 1.49], // (1.2 x 1.24 = 1.488)
      ])
        await fight({ at: LONE, lv, weapon }, async run => {
          const r = await run(() => {
            const shot = (s, d) => {
              foes[0].x = u.x + d;
              settle(s);
              foes[0].x = u.x + d;
              return lost(() => raidStrike(u, foes[0]))[0];
            };
            const out = [shot(1.2, 120), shot(1.15, 120), shot(5, 119.8)];
            settle(5);
            foes[0].x = u.x + 150;
            u.y += 1; // (one step, or a push)
            go(0.05);
            return [...out, lost(() => raidStrike(u, foes[0]))[0]];
          });
          eq(r, [firm, plain, plain, plain], lv + ' ' + weapon);
        });
    },

  'the time they stood about before the fight does not count': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        foes[0].aggro = false;
        for (let i = 0; i < 60; i++) (heelStep(u, 0.05), (R.t += 0.05));
        const idle = stoodFor(u);
        foes[0].aggro = true;
        for (let i = 0; i < 30; i++) ((R.t += 0.05), heelStep(u, 0.05));
        return [idle <= 0.06, settled(u, foes[0])];
      });
      eq(r, [true, true]);
    }),

  'Walking Nock: the step or the stand, whichever is more, never both': () =>
    fight({ at: LONE, slots: bar('walking_nock') }, async run => {
      const r = await run(() => {
        const shot = () => lost(() => raidStrike(u, foes[0]))[0];
        settle(0.5);
        u.stood.moved = -99;
        const plain = shot();
        u.x += 1;
        go(0.05);
        const stepped = shot();
        settle(1.2); // (and a step within the last second all the same)
        return [plain, stepped, shot(), paceOf(u)];
      });
      eq(r, [0.9, 1.03, 1.04, 1]);
    }),

  'the red feather: 40% more on the next flex skill that hits the one that wears it, then it is gone':
    () =>
      fight({ at: [...LONE, [150, 60]] }, async run => {
        const r = await run(() => {
          const next = () => Object.assign(u, { hcd: {}, scd: 0 }),
            at = (id, g) => {
              next();
              u.order = { k: 'attack', g };
              return lost(() => cast(id));
            };
          const mark = at('red_fletching', foes[0]),
            blow = lost(() => raidStrike(u, foes[0]))[0], // (a plain shot leaves it)
            other = at('rivet_shot', foes[1]),
            on = at('rivet_shot', foes[0]),
            gone = at('rivet_shot', foes[0]);
          at('red_fletching', foes[0]);
          at('red_fletching', foes[1]); // (one at a time)
          const moved = [feathered(u, foes[0]), feathered(u, foes[1])];
          go(5.9);
          const late = feathered(u, foes[1]);
          go(0.2);
          return { mark, blow, other, on, gone, moved, late, over: feathered(u, foes[1]) };
        });
        eq(r, {
          ...{ mark: [0.8, 0], blow: 1.1, other: [0, 1.55], on: [1.95, 0], gone: [1.55, 0] },
          ...{ moved: [false, true], late: true, over: false },
        });
      }),

  'Rivet Shot passes by half the armor; Split Rivet all of it on the one with the feather':
    async () => {
      for (const [mastery, feathers] of [
        [undefined, 1.65], // (1.55 + 0.4 - half of 0.6)
        ['stillstring_split_rivet', 1.95],
      ])
        await fight({ at: LONE, mastery, def: 60 }, async run => {
          const r = await run(() => {
            u.atk = 100;
            foes[0].def = 60 / (armorOf({ ...foes[0], def: 60 }) / 60);
            const armor = Math.round(armorOf(foes[0])),
              plain = lost(() => cast('rivet_shot'))[0];
            Object.assign(u, { hcd: {}, scd: 0 });
            const mark = lost(() => cast('red_fletching'))[0];
            Object.assign(u, { hcd: {}, scd: 0 });
            return [armor, plain, mark, lost(() => cast('rivet_shot'))[0]];
          });
          eq(r, [60, 1.25, 0.2, feathers], mastery);
        });
    },

  'Hock Cord pins, Narrow Gap breaks a cast, Last Notch is harder on the weak': () =>
    fight({ at: LONE, slots: bar('', '', 'last_notch') }, async run => {
      const r = await run(() => {
        const next = () => Object.assign(u, { scd: 0, hcd: {} }),
          g = foes[0],
          cord = [lost(() => cast('hock_cord'))[0], near(g.pin)];
        next();
        g.cast = { k: 'chant', from: R.t - 2, end: R.t + 9 };
        const gap = [lost(() => cast('narrow_gap'))[0], !g.cast];
        next();
        g.hp = g.max * 0.3;
        const at = lost(() => cast('last_notch'))[0];
        next();
        g.hp = g.max * 0.299;
        return { cord, gap, at, below: lost(() => cast('last_notch'))[0] };
      });
      eq(r, { cord: [0.8, 1.8], gap: [1.15, true], at: 1.1, below: 2.05 });
    }),

  'Through the Eye: 4.1 from one who stands firm and 6 m off, 3 after a step or too near, nothing out of sight':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          const aim = f => {
            Object.assign(u, { hcd: {}, scd: 0 });
            Object.assign(foes[0], { x: u.x + 150, y: u.y });
            settle(0); // (just arrived: what counts is the second from here)
            const now = lost(() => cast('through_the_eye'))[0];
            go(0.5);
            f?.();
            const wait = lost(() => go(0.4))[0];
            return [now, wait, lost(() => go(0.2))[0], u.hcd.stillstring_through_the_eye > 70];
          };
          return {
            firm: aim(),
            step: aim(() => (u.y += 2)),
            near: aim(() => (foes[0].x = u.x + 119)),
            gone: aim(() => (foes[0].x = u.x + 400)),
            other: lost(() => go(2))[0],
          };
        });
        eq(r, {
          firm: [0, 0, 4.1, true],
          step: [0, 0, 3, true],
          near: [0, 0, 3, true],
          gone: [0, 0, 0, true],
          other: 0,
        });
      }),

  'the great shot takes the feather with it, and is lost with the Archer': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        settle(2);
        cast('red_fletching');
        Object.assign(u, { hcd: {}, scd: 0 });
        cast('through_the_eye');
        const both = lost(() => go(1.1))[0],
          spent = !u.feather;
        Object.assign(u, { hcd: {}, scd: 0 });
        cast('through_the_eye');
        u.dead = true;
        return [both, spent, lost(() => go(2))[0]];
      });
      eq(r, [4.5, true, 0]);
    }),

  'Range Stake: 3 m will do for 5 seconds; with Field Measure 0.4 seconds of standing too':
    async () => {
      for (const [mastery, quick] of [
        [undefined, 1.1],
        ['stillstring_field_measure', 1.24],
      ])
        await fight(
          { at: [[60, 0]], mastery, slots: bar('', '', '', '', 'range_stake') },
          async run => {
            const r = await run(() => {
              const shot = () => lost(() => raidStrike(u, foes[0]))[0];
              settle(1.2);
              const without = shot();
              cast('range_stake');
              const stake = shot();
              foes[0].x = u.x + 59;
              const close = shot();
              foes[0].x = u.x + 60;
              settle(0.4);
              const quick = shot();
              go(5);
              foes[0].x = u.x + 60;
              settle(3);
              return [without, stake, close, quick, shot()];
            });
            eq(r, [1.1, 1.24, 1.1, quick, 1.1], mastery);
          },
        );
    },

  'by themselves they wait for the moment of each skill': () =>
    fight({ at: [...LONE, [150, 60]], slots: bar('', '', '', 'last_notch') }, async run => {
      const r = await run(() => {
        const used = (o = {}, firm = true, g2 = { dead: true }) => {
          Object.assign(u, { hcd: {}, scd: 0, feather: null, stake: null });
          Object.assign(R, { strikes: [], casts: {} });
          for (const g of foes)
            Object.assign(g, {
              ...{ dead: false, hp: g.max, boss: false, captain: false, pin: 0, cast: null },
              ...{ tgt: R.units[1], x: u.x + 150 },
            });
          Object.assign(foes[0], o);
          Object.assign(foes[1], g2);
          settle(firm ? 2 : 0);
          u.fights = foes[0];
          for (let i = 0; i < 9; i++) {
            u.scd = 0;
            pathTurn(u, raidAggro());
          }
          return Object.keys(R.casts).map(k => k.replace('path:stillstring_', ''));
        };
        const out = {
          plain: used(),
          weak: used({ hp: foes[0].max * 0.2 }),
          // (On a boss: the feather, then the great shot, and the rest waits while it flies.)
          boss: used({ boss: true }),
          loose: used({ boss: true }, false),
          captain: used({ captain: true }),
          hunted: used({ tgt: u, x: u.x + 90 }),
          casting: used({ cast: { k: 'chant', from: R.t - 2, end: R.t + 9 } }),
        };
        u.c.path.slots[3] = 'stillstring_range_stake';
        out.close = used({ x: u.x + 90 });
        out.far = used();
        return out;
      });
      eq(r, {
        plain: ['red_fletching', 'rivet_shot'],
        weak: ['red_fletching', 'last_notch', 'rivet_shot'],
        boss: ['red_fletching', 'through_the_eye'],
        loose: ['rivet_shot'],
        captain: ['red_fletching', 'through_the_eye'],
        hunted: ['red_fletching', 'rivet_shot'],
        casting: ['narrow_gap', 'red_fletching', 'rivet_shot'],
        close: ['red_fletching', 'range_stake', 'rivet_shot'],
        far: ['red_fletching', 'rivet_shot'],
      });
    }),

  'they keep their place while there is something to shoot well off, and shoot the boss first':
    () =>
      fight({ at: [...LONE, [150, 60]] }, async run => {
        const r = await run(() => {
          const out = [rooted(u, foes)];
          foes.forEach(g => (g.x = u.x + 90));
          out.push(rooted(u, [foes[0]]));
          foes[1].boss = true;
          foes[1].x = u.x + 150;
          foes[1].y = u.y;
          out.push(foes.indexOf(ratherShoot(u, foes[0], R.units[1])));
          u.c.path.id = 'gatekite';
          return [...out, rooted(u, foes)];
        });
        eq(r, [true, false, 1, false]);
      }),

  'a put away trip keeps the feather, the stand and the shot on its way; nothing of it gives anybody health':
    () =>
      fight({ at: LONE, slots: bar('', '', '', '', 'range_stake') }, async run => {
        const r = await run(() => {
          settle(2);
          cast('red_fletching');
          Object.assign(u, { scd: 0 });
          cast('through_the_eye');
          const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
            [me] = kept.units,
            g = kept.gobs[R.gobs.indexOf(foes[0])],
            same = [
              me.feather.g === g && me.feather.left === u.feather.left,
              me.stood.at === u.stood.at,
              kept.strikes[0].on === g && kept.strikes[0].steady.pow === 4.1,
            ];
          R.units.forEach(w => (w.hp = w.max / 2));
          for (const id of pathSkills('stillstring').filter(id => PATH_SKILLS[id].cd)) {
            if (!pathSlots(u.c).includes(id) && PATH_SKILLS[id].bank === 'flex')
              u.c.path.slots[3] = id;
            Object.assign(u, { hcd: {}, scd: 0 });
            cast(id.replace('stillstring_', ''));
            raidStrike(u, foes[0]);
            go(0.5);
          }
          return [...same, R.units.every(w => w.hp <= w.max / 2)];
        });
        ok(r.every(Boolean), r.join());
      }),
};
