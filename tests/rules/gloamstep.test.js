// The Gloamstep, an Assassin's path (js/pathtables4.js, js/backs.js, js/blades.js): which side of a monster is its back,
// the blow from there, hiding that ends nothing and is ended by a blow, the step behind a monster that is
// refused where there is no room, each skill, both masteries, the walk round behind and the moments
// for each skill. (The numbers are read from the table.)
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near, K, more, again, standAt, friend -- put into the game by stand() and below */

const fight = (o, run) =>
  withGame({ seed: 'gloamstep' }, async game => {
    await game.evaluate(stand, { path: 'gloamstep', cls: 'Assassin', def: 0, ...o });
    await game.evaluate(() => {
      window.K = id => PATH_SKILLS['gloamstep_' + id];
      window.more = PATHS.gloamstep.passive.pow[pathRank(u.c) - 1];
      window.again = () => Object.assign(u, { hcd: {}, scd: 0, nape: null });
      window.friend = R.units[1];
      // They stand 24 from monster g, `deg` off from straight behind it; it hunts the friend.
      window.standAt = (g, deg) => {
        Object.assign(friend, { x: g.x + 30, y: g.y, hp: 1e9, max: 1e9 });
        g.tgt = friend;
        g.threat = new Map([[friend, 1e12]]);
        const a = Math.PI + (deg * Math.PI) / 180;
        Object.assign(u, { x: g.x + Math.cos(a) * 24, y: g.y + Math.sin(a) * 24 });
      };
    });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['underarm_cut', 'lantern_out', 'quay_crossing', 'lantern_hook', 'dark_sleeve'],
  bar = (...change) => BAR.map((id, i) => 'gloamstep_' + (change[i] || id)),
  LONE = [[24, 0]];

module.exports = {
  'a blow from within 60 degrees of straight behind does more, by rank, once in two seconds':
    async () => {
      for (const lv of [15, 20])
        await fight({ at: LONE, lv }, async run => {
          const r = await run(() => {
            const g = foes[0],
              cut = (deg, ready = true) => {
                standAt(g, deg);
                if (ready) u.nape = null;
                return lost(() => raidStrike(u, g))[0];
              },
              p = K('underarm_cut').pow,
              got = [cut(0), cut(60), cut(-60), cut(60.1), cut(180)],
              t = R.t;
            cut(0);
            R.t = t + 1.8;
            const early = cut(0, false);
            R.t = t + 2;
            return [
              [...got, early, cut(0, false)],
              [p + more, p + more, p + more, p, p, p, p + more].map(near),
            ];
          });
          eq(r[0], r[1]);
        });
    },

  'a monster that hunts nobody keeps the way it looked; one that never hunted anyone has no back':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          const g = foes[0];
          standAt(g, 0);
          const back = behindIt(u, g);
          g.tgt = null;
          const kept = behindIt(u, g);
          g.looks = undefined;
          const none = behindIt(u, g);
          g.tgt = u;
          return [back, kept, none, behindIt(u, g)];
        });
        eq(r, [true, true, false, false]);
      }),

  'out of hiding a plain blow does more, most from behind, and then they are seen': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        const g = foes[0],
          out = (deg, wait = 0) => {
            standAt(g, deg);
            again();
            cast('lantern_out');
            const hid = veiled(u);
            if (wait) go(wait);
            standAt(g, deg);
            const hit = lost(() => raidStrike(u, g))[0];
            return [hid, hit, veiled(u), u.hid];
          },
          p = K('underarm_cut').pow,
          { pow, rear } = K('lantern_out').out;
        return [
          [out(180), out(0), out(0, 3.05)],
          [near(p + pow), near(p + more + rear), near(p + more)].map(n => [true, n, false, 0]),
        ];
      });
      eq(r[0], r[1]);
    }),

  'hiding ends, escapes and resets nothing: alone, the monsters stay awake, remember, and come on again':
    () =>
      fight(
        {
          at: [
            [60, 0],
            [70, 20],
          ],
        },
        async run => {
          const r = await run(() => {
            R.units[1].dead = true;
            foes.forEach((g, i) => {
              Object.assign(g, { tgt: u, spd: 40, hp: g.max * 0.5 });
              g.threat = new Map([[u, 7 + i]]);
            });
            u.hp = u.max * 0.4;
            cast('lantern_out');
            go(0.1);
            const hidden = foes.map(g => [g.tgt === u, g.aggro, g.threat.get(u) >= 7]);
            go(2.7);
            const calm = u.calm < RAID.calm && u.hp <= u.max * 0.4,
              half = foes.every(g => g.hp === g.max * 0.5);
            go(0.5);
            return {
              hidden,
              calm,
              half,
              after: foes.map(g => g.tgt === u && g.aggro),
              over: !!R.over,
            };
          });
          eq(r, {
            hidden: [
              [false, true, true],
              [false, true, true],
            ],
            ...{ calm: true, half: true, after: [true, true], over: false },
          });
        },
      ),

  'Quay Crossing lands right behind a monster that hunts somebody else, and breaks its cast': () =>
    fight({ at: [[100, 0]] }, async run => {
      const r = await run(() => {
        const g = foes[0];
        Object.assign(friend, { x: g.x - 30, y: g.y, hp: 1e9, max: 1e9 });
        g.tgt = friend;
        g.cast = { k: 'chant', from: R.t - 2, end: R.t + 9 };
        const hit = lost(() => cast('quay_crossing'))[0];
        return [
          hit === near(K('quay_crossing').pow),
          !g.cast,
          behindIt(u, g),
          Math.round(rdist(u, g)),
        ];
      });
      eq(r, [true, true, true, 18]);
    }),

  'it is refused, and not spent: on one that hunts them, too far off, in a snare, or with a wall behind':
    () =>
      fight({ at: [[100, 0]] }, async run => {
        const r = await run(() => {
          const g = foes[0],
            from = { x: u.x, y: u.y },
            tries = f => {
              Object.assign(u, { ...from, hcd: {}, scd: 0, held: 0 });
              R.map.grid.fill(1);
              Object.assign(friend, { x: g.x - 30, y: g.y });
              Object.assign(g, { tgt: friend, x: from.x + 100, y: from.y });
              f?.();
              const hit = lost(() => cast('quay_crossing'))[0];
              return [
                hit > 0,
                u.x === from.x && u.y === from.y,
                !(u.hcd.gloamstep_quay_crossing > 0),
              ];
            };
          return {
            fine: tries(),
            me: tries(() => (g.tgt = u)),
            far: tries(() => (g.x += 60)),
            snare: tries(() => (u.held = 2)),
            wall: tries(() => {
              const { cols, grid, walkCell = DCELL } = R.map,
                row = Math.floor(g.y / walkCell) * cols;
              // (The monster at the edge of its cell, and the next one is a wall.)
              g.x = (Math.floor(g.x / walkCell) + 1) * walkCell - 4;
              grid[row + Math.floor((g.x + 18) / walkCell)] = 0;
            }),
          };
        });
        const no = [false, true, true];
        eq(r, { fine: [true, false, false], me: no, far: no, snare: no, wall: no });
      }),

  'Dark Crossing keeps them hidden through the step, and for no longer': async () => {
    for (const [mastery, stays] of [
      [undefined, false],
      ['gloamstep_dark_crossing', true],
    ])
      await fight({ at: [[100, 0]], mastery }, async run => {
        const r = await run(() => {
          Object.assign(friend, { x: foes[0].x - 30, y: foes[0].y });
          foes[0].tgt = friend;
          cast('lantern_out');
          go(2);
          again();
          const hit = lost(() => cast('quay_crossing'))[0] === near(K('quay_crossing').pow);
          return [hit, veiled(u), near(u.hid)];
        });
        eq(r, [true, stays, stays ? 1 : 0], mastery);
      });
  },

  'Lantern Hook, Lamp Sweep, Back Seam and Behind the Flame by where they stand and whether they hide':
    () =>
      fight(
        { at: [...LONE, [24, 30]], slots: bar('back_seam', '', 'lamp_sweep', '', 'quick_wick') },
        async run => {
          const r = await run(() => {
            const [g, o] = foes,
              use = (id, deg, hide) => {
                standAt(g, deg);
                Object.assign(o, { x: u.x, y: u.y + 22, tgt: u });
                again();
                u.order = { k: 'attack', g };
                if (hide) veil(u, 3);
                const hit = lost(() => cast(id));
                return veiled(u) ? 'still hidden' : hit;
              },
              [h, s, w, f] = ['lantern_hook', 'lamp_sweep', 'quick_wick', 'behind_the_flame'].map(
                K,
              ),
              got = {
                hook: [
                  use('lantern_hook', 180)[0],
                  use('lantern_hook', 0)[0],
                  use('lantern_hook', 0, true)[0],
                ],
                wick: [use('quick_wick', 0)[0], use('quick_wick', 180, true)[0]],
                flame: [180, 0].flatMap(d => [
                  use('behind_the_flame', d)[0],
                  use('behind_the_flame', d, true)[0],
                ]),
              };
            standAt(g, 0);
            Object.assign(o, { x: u.x + 15, y: u.y + 25, tgt: u });
            again();
            const sweep = lost(() => cast('lamp_sweep', { x: u.x + 30, y: u.y + 20 }));
            foes.forEach(x => (x.def = u.atk * 0.4));
            const seam = [0, 180].map(d => {
              standAt(g, d);
              u.nape = R.t;
              return lost(() => raidStrike(u, g))[0];
            });
            const b = K('back_seam').pow;
            return [
              { ...got, sweep, seam },
              {
                hook: [h.pow, h.rear, h.rear],
                wick: [w.pow, w.dark],
                flame: [f.pow, f.pow + f.darker, f.rear, f.rear + f.darker].map(near),
                ...{ sweep: [s.rear, s.pow], seam: [near(b - 0.24), near(b - 0.4)] },
              },
            ];
          });
          eq(r[0], r[1]);
        },
      ),

  'Crooked Hook: the next plain blow on that monster counts as from behind, once and for two seconds':
    () =>
      fight({ at: LONE, mastery: 'gloamstep_crooked_hook' }, async run => {
        const r = await run(() => {
          const g = foes[0],
            p = K('underarm_cut').pow,
            hook = (deg, wait) => {
              standAt(g, deg);
              again();
              cast('lantern_hook');
              standAt(g, 180); // (it has turned round)
              if (wait) go(wait);
              standAt(g, 180);
              return [1, 2].map(() => {
                u.nape = null;
                return lost(() => raidStrike(u, g))[0];
              });
            };
          return [
            [hook(0), hook(0, 2.05), hook(180)],
            [
              [near(p + more), p],
              [p, p],
              [p, p],
            ],
          ];
        });
        eq(r[0], r[1]);
      }),

  'Dark Sleeve takes a quarter off every blow for 3 s, and keeps them hidden': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        Object.assign(u, { def: 0, max: 1e5, hp: 1e5 });
        const hurt = () => {
          const was = u.hp;
          raidHurtUnit(u, 200, foes[0]);
          return Math.round(was - u.hp);
        };
        cast('lantern_out');
        u.scd = 0;
        cast('dark_sleeve');
        const hid = veiled(u),
          two = [hurt(), hurt()];
        go(3.1);
        return [hid, ...two, hurt()];
      });
      eq(r, [true, 150, 150, 200]);
    }),

  'by themselves they walk round behind one that hunts somebody else, and strike from there': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        const g = foes[0];
        standAt(g, 150);
        Object.assign(u, { manual: false, cd: 0, hcd: { gloamstep_lantern_out: 99 } });
        u.order = null;
        R.lead = friend;
        const t = R.t;
        while (!behindIt(u, g) && R.t < t + 4) go(0.05);
        const there = near(R.t - t) < 2;
        g.tgt = u;
        const alone = stalk(u, g, 0.05);
        u.c.path.id = 'hushsteel';
        g.tgt = friend;
        standAt(g, 150);
        return [there, alone, stalk(u, g, 0.05)];
      });
      eq(r, [true, false, false]);
    }),

  'by themselves they wait for the moment of each skill': () =>
    fight(
      { at: [...LONE, [60, 60], [60, -60]], slots: bar('', '', '', '', 'quick_wick') },
      async run => {
        const r = await run(() => {
          const used = (deg, f, slot) => {
            if (slot) u.c.path.slots[4] = 'gloamstep_' + slot;
            again();
            Object.assign(u, { hp: u.max, hid: 0, veil: false, order: null, firm: null });
            R.casts = {};
            for (const g of foes)
              Object.assign(g, { cast: null, hp: g.max, boss: false, captain: false, tgt: friend });
            standAt(foes[0], deg);
            f?.();
            for (let i = 0; i < 9; i++) {
              u.scd = 0;
              pathTurn(u, raidAggro());
            }
            return Object.keys(R.casts).map(k => k.replace('path:gloamstep_', ''));
          };
          const wait = () => (u.hcd = { gloamstep_lantern_out: 9 }),
            me = () => {
              wait();
              foes[0].tgt = u;
            };
          return {
            front: used(180, me),
            behind: used(0, wait),
            boss: used(0, () => (wait(), (foes[0].boss = true))),
            hide: used(0, () => (foes[0].hp = foes[0].max * 0.4)),
            // (Hidden they keep still but for a cast, or the great blow from behind.)
            hidden: used(0, () => (veil(u, 3), (foes[0].boss = true))),
            waits: used(180, () => (me(), veil(u, 3))),
            casting: used(
              0,
              () => (wait(), (foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 })),
            ),
            hurt: used(180, () => (me(), (u.hp = u.max * 0.5)), 'dark_sleeve'),
          };
        });
        eq(r, {
          ...{
            front: [],
            behind: ['behind_the_flame', 'lantern_hook'],
            boss: ['behind_the_flame', 'lantern_hook'],
          },
          ...{ hide: ['lantern_out'], hidden: ['behind_the_flame', 'lantern_out'], waits: [] },
          ...{ casting: ['quick_wick', 'behind_the_flame', 'lantern_hook'], hurt: ['dark_sleeve'] },
        });
      },
    ),

  'hiding and the way each monster looks are kept when a trip is put away; nothing of it gives anybody health':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          standAt(foes[0], 0);
          cast('lantern_out');
          const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
            same = [
              veiled(kept.units[0]) && kept.units[0].hid === u.hid,
              kept.gobs[R.gobs.indexOf(foes[0])].looks === foes[0].looks,
            ];
          R.units.forEach(w => (w.hp = w.max / 2));
          for (const id of pathSkills('gloamstep').filter(id => PATH_SKILLS[id].cd)) {
            if (!pathSlots(u.c).includes(id) && PATH_SKILLS[id].bank === 'flex')
              u.c.path.slots[4] = id;
            again();
            cast(id.replace('gloamstep_', ''));
            raidStrike(u, foes[0]);
            go(0.5);
          }
          return [...same, R.units.every(w => w.hp <= w.max / 2)];
        });
        ok(r.every(Boolean), r.join());
      }),
};
