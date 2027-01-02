// The Stitchknife, an Assassin's path (js/pathtables4.js, js/seams.js, js/blades.js): a wound of their own on one
// monster, its six stitches and last pull, the one sure critical, what closes it, both masteries, the
// little health Waxed Cord gives back and when it does not, and the moments for each skill.
// (The numbers are read from the table, so that raising one there does not touch what these say.)
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast, near, K, tick, pull -- put into the game by stand() and below */

const fight = (o, run) =>
  withGame({ seed: 'stitchknife' }, async game => {
    await game.evaluate(stand, { path: 'stitchknife', cls: 'Assassin', def: 0, ...o });
    await game.evaluate(() => {
      window.K = id => PATH_SKILLS['stitchknife_' + id];
      const P = PATHS.stitchknife.passive;
      window.tick = K('running_stitch').sews;
      window.pull = P.pow[pathRank(u.c) - 1];
      window.again = () => Object.assign(u, { hcd: {}, scd: 0 });
      // The Seam on monster g, with n stitches done.
      window.sewn = (g, n = 0, fresh = false) => {
        sew(u, g);
        Object.assign(u.seam, { n, fresh });
      };
    });
    await run((f, arg) => game.evaluate(f, arg));
  });
const BAR = ['seam_pick', 'running_stitch', 'cut_thread', 'baste', 'needle_check'],
  bar = (...change) => BAR.map((id, i) => 'stitchknife_' + (change[i] || id)),
  LONE = [[24, 0]],
  PAIR = [
    [24, 0],
    [0, 24],
  ];
/* global again, sewn */

module.exports = {
  'a Seam hurts six times, a second apart, past armor, and the last stitch does more, by rank':
    async () => {
      for (const lv of [15, 20])
        await fight({ at: LONE, lv, def: 30 }, async run => {
          const r = await run(() => {
            foes[0].def = 0;
            const first = lost(() => cast('running_stitch'))[0];
            foes[0].def = 1e4; // (armor like a wall)
            const each = [1, 2, 3, 4, 5, 6, 7].map(() => lost(() => go(1))[0]);
            return {
              first: first === K('running_stitch').pow,
              each,
              want: [...Array(5).fill(near(tick)), near(tick + pull), 0],
              over: !u.seam,
            };
          });
          eq(r.each, r.want);
          ok(r.first && r.over, 'the opener, and the end of it');
        });
    },

  'the first plain blow on it is a sure critical, once; no skill, tick or other Assassin takes it':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          cast('running_stitch');
          again();
          cast('baste');
          go(1);
          const kept = u.seam.fresh,
            other = { c: { ...u.c, name: 'Cara' } },
            not = [sureBlow(other, foes[0]), sureBlow({ ...u, seam: null }, foes[0])],
            one = lost(() => raidStrike(u, foes[0]))[0],
            two = lost(() => raidStrike(u, foes[0]))[0];
          return {
            ...{ kept, not, one: near(one / two), deep: RAID.crit.deep },
            ...{ two: two === near(K('seam_pick').sewn), open: !!u.seam },
          };
        });
        eq(r, {
          ...{ kept: true, not: [false, false], one: 2.2, deep: 2.2 },
          two: true,
          open: true,
        });
      }),

  'one Seam each: a new one takes the place of the old, and it ends with the monster or the Assassin':
    () =>
      fight({ at: PAIR }, async run => {
        const r = await run(() => {
          sewn(foes[0], 3);
          sewn(foes[1]);
          const moved = [!!seamOn(u, foes[0]), u.seam.n, u.seam.fresh, lost(() => go(1))[0]];
          foes[1].dead = true;
          go(0.1);
          const gone = u.seam;
          sewn(foes[0]);
          u.dead = true;
          go(0.1);
          return [moved, gone, u.seam];
        });
        eq(r, [[false, 0, false, 0], null, null]);
      }),

  'Cut Thread pays every stitch still to come, closes the Seam and loses the last pull; without one it is not used':
    () =>
      fight({ at: LONE }, async run => {
        const r = await run(() => {
          const row = u.c && raidAbilities(u).find(a => a.id === 'p:stitchknife_cut_thread'),
            none = [!!row.lacks(), cast('cut_thread') !== '', !u.hcd.stitchknife_cut_thread];
          sewn(foes[0], 2);
          const with2 = row.lacks(),
            hit = lost(() => cast('cut_thread'))[0];
          return {
            none,
            with2,
            hit: hit === near(K('cut_thread').pow + 4 * K('cut_thread').cuts),
            shut: !u.seam,
            after: lost(() => go(5))[0],
          };
        });
        eq(r, { none: [true, true, true], with2: '', hit: true, shut: true, after: 0 });
      }),

  'Baste and the Last Knot are harder the more stitches are done, and leave the Seam open': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        const at = (id, n) => {
          u.seam = null;
          if (n != null) sewn(foes[0], n);
          again();
          const hit = lost(() => cast(id))[0];
          return n == null || u.seam?.n === n ? hit : 'closed';
        };
        const [b, k] = [K('baste'), K('the_last_knot')];
        return [
          [at('baste'), at('baste', 2), at('baste', 3)],
          [b.pow, b.pow, b.after[0][1]].map(near),
          [at('the_last_knot'), at('the_last_knot', 2), at('the_last_knot', 5)],
          [k.pow, k.pow + 2 * k.each, k.pow + 5 * k.each].map(near),
        ];
      });
      eq(r[0], r[1]);
      eq(r[2], r[3]);
    }),

  'both masteries': async () => {
    await fight({ at: LONE, mastery: 'stitchknife_double_back' }, async run => {
      const r = await run(() => {
        const M = PATHS.stitchknife.masteries.stitchknife_double_back.after;
        return [
          [1, 2, 3, 4, 5].map(n => {
            sewn(foes[0], n);
            again();
            return lost(() => cast('baste'))[0];
          }),
          [K('baste').pow, M[0][1], M[0][1], M[1][1], M[1][1]].map(near),
        ];
      });
      eq(r[0], r[1]);
    });
    await fight({ at: LONE, mastery: 'stitchknife_short_ends' }, async run => {
      const r = await run(() => {
        const M = PATHS.stitchknife.masteries.stitchknife_short_ends,
          c = K('cut_thread');
        return [
          [3, 4, 5].map(n => {
            sewn(foes[0], n);
            again();
            return lost(() => cast('cut_thread'))[0];
          }),
          [c.pow + 3 * c.cuts, M.pow + 2 * c.cuts, M.pow + c.cuts].map(near),
        ];
      });
      eq(r[0], r[1]);
    });
  },

  'Waxed Cord gives back 3% below half health, from a sewn monster only, and never to anybody else':
    () =>
      fight({ at: PAIR, slots: bar('', '', '', 'waxed_cord') }, async run => {
        const r = await run(() => {
          const share = (hp, sew = true, told = foes[0]) => {
            u.seam = null;
            if (sew) sewn(foes[0], 1);
            again();
            u.order = { k: 'attack', g: told };
            u.hp = u.max * hp;
            R.units[1].hp = 1;
            cast('waxed_cord');
            const got = near((100 * (u.hp - u.max * hp)) / u.max);
            return R.units[1].hp === 1 ? got : 'the friend too';
          };
          return [share(0.499), share(0.5), share(0.3, false), share(0.3, true, foes[1])];
        });
        eq(r, [3, 0, 0, 0]);
      }),

  'Needle Check breaks a cast, Hem Cut is harder on the sewn one, Hook Knife cuts into armor there':
    () =>
      fight({ at: [...PAIR, [-24, 0]], slots: bar('hook_knife', '', 'hem_cut') }, async run => {
        const r = await run(() => {
          foes[0].cast = { k: 'chant', from: R.t - 2, end: R.t + 9 };
          const check = [
            lost(() => cast('needle_check'))[0] === near(K('needle_check').pow),
            !foes[0].cast,
          ];
          again();
          sewn(foes[1], 1);
          const hem = lost(() => cast('hem_cut', { x: u.x + 30, y: u.y + 30 }));
          foes.forEach(g => (g.def = u.atk * 0.4));
          const thread = [
            lost(() => raidStrike(u, foes[0]))[0],
            lost(() => raidStrike(u, foes[1]))[1],
          ];
          const p = K('hook_knife').pow;
          return [
            check,
            hem,
            [near(K('hem_cut').pow), near(K('hem_cut').sewn), 0],
            thread,
            [near(p - 0.4), near(p - 0.3)],
          ];
        });
        eq(r[0], [true, true]);
        eq(r[1], r[2]);
        eq(r[3], r[4], 'less 0.4 of their attack, and less 0.3');
      }),

  'by themselves they wait for the moment of each skill': () =>
    fight({ at: PAIR, slots: bar('', '', '', '', 'waxed_cord') }, async run => {
      const r = await run(() => {
        const used = (f, n = 2) => {
          again();
          Object.assign(u, { seam: null, hp: u.max, order: null });
          R.casts = {};
          foes.forEach((g, i) => Object.assign(g, { dead: i >= n, hp: g.max, cast: null }));
          f?.();
          for (let i = 0; i < 9; i++) {
            u.scd = 0;
            pathTurn(u, raidAggro());
          }
          return Object.keys(R.casts).map(k => k.replace('path:stitchknife_', ''));
        };
        const low = s => () => {
          sewn(foes[0], 1);
          foes[0].hp = foes[0].max * s;
        };
        return {
          start: used(),
          early: used(() => sewn(foes[0], 2)),
          third: used(() => sewn(foes[0], 3)),
          fifth: used(() => sewn(foes[0], 5)),
          fresh: used(() => (low(0.1)(), (u.seam.fresh = true))),
          dying: used(low(0.1)),
          hurt: used(() => (sewn(foes[0], 1), (u.hp = u.max * 0.4))),
          small: used(() => foes.forEach(g => (g.hp = u.atk))),
        };
      });
      eq(r, {
        ...{ start: ['running_stitch'], early: [], third: ['baste'] },
        fifth: ['the_last_knot', 'baste'],
        ...{
          fresh: [],
          dying: ['cut_thread', 'running_stitch'],
          hurt: ['waxed_cord'],
          small: ['baste'],
        },
      });
    }),

  'the Seam and its count are kept when a trip is put away': () =>
    fight({ at: LONE }, async run => {
      const r = await run(() => {
        cast('running_stitch');
        go(2.5);
        const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
          s = kept.units[0].seam;
        return [s.g === kept.gobs[R.gobs.indexOf(foes[0])], s.n, near(s.next), s.fresh];
      });
      eq(r, [true, 2, 0.5, true]);
    }),
};
