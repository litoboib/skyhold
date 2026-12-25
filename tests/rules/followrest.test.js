// How the party stands round its leader when nobody walks (js/follow.js): who stays, who strolls to
// their place and when, who makes room; and, as the leader sets off, who makes way and who hurries.
// How they walk: follow.test.js.
/* global stand, secs, moved, goUp, L, H, A, FOE -- made in the game by `resting` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A tank (L) who leads, a healer (H) and an archer (A) on level 1, facing up, with nothing awake.
// stand([x, y], [x, y]): the healer and the archer stand there, seen from the leader, as if they had
// come to rest. secs(n) lets time go by; in goUp(n, each) the leader walks on upwards all the while.
// moved(u): how far they are from where they stood.
const stage = `(${party})(1, 1, [0, 1, 3]);
  S.formation = 'ranks';
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  globalThis.FOE = R.gobs.find(g => !g.boss && !g.rng);
  R.gobs = [];
  R.map.chests = [{ x: 20, y: 20 }];
  [globalThis.L, globalThis.H, globalThis.A] = R.units;
  R.lead = L;
  R.dir = { x: 0, y: -1 };
  globalThis.stand = (...at) => {
    Object.assign(L, { x: 450, y: 1200, home: null });
    [H, A].forEach((u, i) => {
      const [x, y] = at[i];
      Object.assign(u, { x: L.x + x, y: L.y + y, go: 0, react: 0, amble: '', drop: false });
      Object.assign(u, { side: undefined, restAt: undefined, from: { x: L.x + x, y: L.y + y } });
    });
    R.trail = null;
  };
  globalThis.secs = n => {
    for (let i = 0; i < Math.round(n * 60); i++) raidStep(1 / 60);
  };
  globalThis.moved = u => rdist(u, u.from);
  globalThis.goUp = (n, each) => {
    for (let i = 0; i < Math.round(n * 60); i++) {
      delveTap(L.x, L.y - 300);
      raidStep(1 / 60);
      each?.();
    }
  };`;
const resting = fn => () =>
  withGame({ seed: 'rest' }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'standing in their place, or a good way out of it, nobody moves': resting(async game => {
    const r = await game.evaluate(() => {
      const place = u => [u.slot.side - L.slot.side, u.slot.depth - L.slot.depth],
        by = (dx, dy) => {
          stand(...[H, A].map(u => [place(u)[0] + dx * Math.sign(place(u)[0] || 1), place(u)[1] + dy])); // prettier-ignore
          secs(6);
          return [moved(H), moved(A)];
        };
      return { at: by(0, 0), out: by(30, 20), behind: by(0, 50), places: [place(H), place(A)] };
    });
    ok(r.places.every(([, back]) => back > 20), 'both belong behind the tank: ' + r.places.join(' / ')); // prettier-ignore
    eq([r.at, r.out, r.behind], Array(3).fill([0, 0]), 'steps taken');
  }),

  'someone far off strolls to their place, not at once, to their own side, and stays there':
    resting(async game => {
      const r = await game.evaluate(() => {
        const home = u => ({ s: u.slot.side - L.slot.side, b: u.slot.depth - L.slot.depth }),
          h = home(H),
          // The healer far behind, on the side they stand on; the archer in their place.
          far = side => {
            stand([side * 60, h.b + 150], [home(A).s, home(A).b]);
            let off = 0,
              fast = 0,
              last = { x: H.x, y: H.y };
            for (let i = 1; i <= 60 * 10; i++) {
              raidStep(1 / 60);
              if (!off && moved(H) > 0.02) off = i / 60;
              fast = Math.max(fast, rdist(H, last) * 60);
              last = { x: H.x, y: H.y };
            }
            const at = [H.x - L.x, H.y - L.y];
            secs(3);
            return {
              off,
              fast: fast / H.spd,
              side: Math.sign(at[0]) === side,
              out: Math.hypot(Math.abs(at[0]) - Math.abs(h.s), at[1] - h.b),
              still: H.x - L.x === at[0] && H.y - L.y === at[1],
              archer: moved(A),
              gap: rdist(H, A),
              own: side === Math.sign(h.s),
              leader: rdist(L, { x: 450, y: 1200 }),
            };
          };
        return [far(1), far(-1), RAID.follow.rest];
      });
      const rest = r.pop();
      for (const x of r) {
        ok(
          x.off > rest.react[0] && x.off < rest.react[0] + rest.react[1] + 0.1,
          `they set off after ${x.off.toFixed(2)} seconds`,
        );
        ok(x.fast <= rest.pace + 0.02, `at a stroll: ${x.fast.toFixed(2)} of their speed`);
        eq(x.side, true, 'to the side they were on');
        ok(x.out < 12, `to their own place (${x.out.toFixed(1)} from it)`);
        eq([x.still, x.leader], [true, 0], 'and stay; the leader does not move for it');
        // (On the archer's own side the archer, who comes later in the party, makes room for them.)
        if (x.own) eq(x.archer, 0, 'nor does the archer');
        else ok(x.archer < 30 && x.gap > 18, `the archer makes room: ${x.archer.toFixed(0)}`);
      }
    }),

  'whoever stands in front though they belong behind goes round behind, and touches nobody':
    resting(async game => {
      const r = await game.evaluate(() => {
        stand([24, -50], [-24, L.slot.depth ? A.slot.depth - L.slot.depth : 60]);
        let close = Infinity;
        for (let i = 0; i < 60 * 10; i++) {
          raidStep(1 / 60);
          close = Math.min(close, rdist(H, L), rdist(H, A));
        }
        return { back: H.y - L.y, close, archer: moved(A) };
      });
      ok(r.back > 15, `behind the leader now (${r.back.toFixed(0)})`);
      ok(r.close > 14, `without walking into anyone (${r.close.toFixed(1)})`);
      eq(r.archer, 0, 'the archer had no reason to move');
    }),

  'of two too close together the later in the party makes room, a step and no more; never the leader':
    resting(async game => {
      const r = await game.evaluate(() => {
        const F = RAID.follow,
          out = {};
        // The archer in the healer's face, both behind the leader.
        stand([20, 60], [28, 66]);
        secs(0.2);
        out.soon = moved(A);
        secs(3);
        out.pair = { healer: moved(H), archer: moved(A), gap: rdist(H, A) };
        // The healer in the leader's.
        stand([4, 12], [-40, 60]);
        secs(3);
        out.lead = { leader: rdist(L, { x: 450, y: 1200 }), healer: moved(H), gap: rdist(H, L) };
        out.enough = F.space * 0.7;
        out.space = F.space;
        return out;
      });
      eq(r.soon, 0, 'not in the first instant');
      eq([r.pair.healer, r.lead.leader], [0, 0], 'who stays');
      ok(r.pair.gap >= r.enough && r.pair.gap < r.space + 8, `room between the two: ${r.pair.gap.toFixed(1)}`); // prettier-ignore
      ok(r.pair.archer > 0 && r.pair.archer < 30, `a step: ${r.pair.archer.toFixed(1)}`);
      ok(r.lead.gap >= r.enough && r.lead.healer > 0, `and room for the leader: ${r.lead.gap.toFixed(1)}`); // prettier-ignore
    }),

  'they stand exactly on one spot, or in a passage one wide: still they part, and stay on the floor':
    resting(async game => {
      const r = await game.evaluate(() => {
        const out = {};
        // (Somewhere, and on the later one's own place.)
        out.spot = [
          [30, 90],
          [-22, 56],
        ].map(at => {
          stand(at, at);
          secs(4);
          return [rdist(H, A), moved(H)];
        });
        // A passage one square wide, going down behind the leader: there is no room at their side.
        const cols = Math.ceil(R.map.w / DCELL),
          rows = Math.ceil(R.map.h / DCELL),
          grid = new Uint8Array(cols * rows);
        for (let r = 0; r < rows; r++) grid[r * cols + 15] = 1;
        const dcell = new Int16Array(cols * rows).fill(-1);
        Object.assign(R.map, { cols, rows, grid, dcell, doors: [] });
        stand([12, 240], [12, 330]);
        L.x = 465;
        let walls = 0;
        for (let i = 0; i < 60 * 12; i++) {
          raidStep(1 / 60);
          if ([H, A].some(u => !dWalk(u.x, u.y, true))) walls++;
        }
        out.file = { walls, back: [H.y - L.y, A.y - L.y], apart: rdist(H, A) };
        return out;
      });
      for (const [gap, stays] of r.spot) {
        ok(gap > 18, `apart by ${gap.toFixed(1)}`);
        eq(stays, 0, 'the earlier one stays');
      }
      eq(r.file.walls, 0, 'steps inside a wall');
      const [h, a] = r.file.back;
      ok(h > 15 && a > h + 15 && a < 130, `one behind another: ${h.toFixed(0)}, ${a.toFixed(0)}`);
    }),

  'in the way of a leader who sets off they step aside, to the side they are nearer, and fall in behind':
    resting(async game => {
      const r = await game.evaluate(() =>
        [8, -8].map(side => {
          stand([side, -45], [-24, 56]);
          let close = Infinity,
            by = 0,
            out = 0;
          goUp(5, () => {
            close = Math.min(close, rdist(H, L));
            // (As the leader goes by them.)
            if (H.y - L.y < 0) [by, out] = [H.x - L.x, moved(H)];
          });
          return { by: by * Math.sign(side), out, close, back: H.y - L.y, led: 1200 - L.y };
        }),
      );
      for (const x of r) {
        ok(x.by > 10, `to their own side: ${x.by.toFixed(0)}`);
        ok(x.out > 0 && x.out < 30, `a step and no more: ${x.out.toFixed(0)}`);
        ok(x.close > 14, `not walked into (${x.close.toFixed(1)})`);
        ok(x.back > 30, `behind the leader in the end (${x.back.toFixed(0)})`);
      }
      eq(r[0].led, r[1].led, 'the leader is not held up by either');
    }),

  'in front of the leader but not in the way they stand until the leader has gone by, then follow':
    resting(async game => {
      const r = await game.evaluate(() => {
        stand([60, -80], [-24, 56]);
        let before = 0;
        goUp(5, () => H.y - L.y < 0 && (before = moved(H)));
        return { before, back: H.y - L.y, side: H.x - L.x };
      });
      eq(r.before, 0, 'steps taken in front');
      ok(r.back > 30 && r.side > 5, `then behind, on their side: ${r.side.toFixed(0)}, ${r.back.toFixed(0)}`); // prettier-ignore
    }),

  'left behind they hurry, up to 3 in 10 faster than they walk, and catch up; in their place they do not':
    resting(async game => {
      const r = await game.evaluate(() => {
        const go = depth => {
          stand([22, depth], [-22, 56]);
          let top = 0,
            late = 0,
            t = 0,
            last = { x: H.x, y: H.y };
          goUp(5, () => {
            const v = rdist(H, last) * 60;
            top = Math.max(top, v);
            if ((t += 1 / 60) > 4) late = Math.max(late, v);
            last = { x: H.x, y: H.y };
          });
          return { top: top / H.spd, late: late / R.pace, gap: rdist(H, L) };
        };
        return { far: go(300), near: go(56), more: RAID.follow.hurry.more };
      });
      eq(r.more, 0.3, 'how much faster');
      ok(r.far.top > 1.28 && r.far.top <= 1.3 + 1e-6, `far behind: ${r.far.top.toFixed(3)}`);
      ok(r.far.gap < 200, `and closer after five seconds: ${r.far.gap.toFixed(0)}`);
      ok(r.far.late > 1.1, `still at it then: ${r.far.late.toFixed(3)} of the leader’s speed`);
      // (Everyone sets off a moment after the leader, and makes that up first.)
      ok(Math.abs(r.near.late - 1) < 0.12, `in their place: ${r.near.late.toFixed(3)} of it`);
    }),

  'of two on one side the one who stands nearer the leader walks ahead, the other behind them, till each has their own side':
    resting(async game => {
      const r = await game.evaluate(() =>
        [true, false].map(first => {
          const [near, far] = [[20, 50], [24, 80]]; // prettier-ignore
          stand(...(first ? [near, far] : [far, near]));
          const [a, b] = first ? [H, A] : [A, H];
          let least = Infinity;
          goUp(2.4, () => (least = Math.min(least, b.y - a.y)));
          const soon = [a.x - L.x > 0, b.x - L.x > 0];
          goUp(5);
          return { least, soon, own: [Math.sign(H.x - L.x), Math.sign(A.x - L.x)] };
        }),
      );
      for (const x of r) {
        ok(x.least > 12, `the nearer one stays ahead, by ${x.least.toFixed(0)} at the least`);
        eq(x.soon, [true, true], 'at first both on the side they stood on');
        eq(x.own, [1, -1], 'after a while straight ahead each on their own');
      }
    }),

  'a stroll that a fight broke off is taken up again after it, however far they are by then':
    resting(async game => {
      const r = await game.evaluate(() =>
        [H, A].map(u => {
          const place = [
            [22, 56],
            [-22, 56],
          ];
          const at = place.map(p => [...p]);
          at[u === H ? 0 : 1][1] += 110;
          stand(...at);
          // Nearly there; then a goblin wakes, and the fight takes them far off.
          for (let i = 0; i < 600 && !(u.go && rdist(u, L) < 100); i++) raidStep(1 / 60);
          const going = u.go > 0;
          const g = { ...FOE, x: u.x, y: u.y + 30, aggro: true, hp: 1e6, max: 1e6, atk: 0, spd: 0, cd: 1e6 }; // prettier-ignore
          R.gobs.push({ ...g, hx: g.x, hy: g.y, spawnAt: 0, tgt: u, threat: new Map([[u, 5]]) });
          secs(1);
          R.gobs.length = 0;
          Object.assign(u, { x: L.x + 20, y: L.y + 260 });
          secs(12);
          return { going, back: rdist(u, L), stands: u.state };
        }),
      );
      for (const x of r) {
        eq([x.going, x.stands], [true, 'idle'], 'on their way before the fight, still in the end');
        ok(x.back < 90, `back with the party: ${x.back.toFixed(0)} from the leader`);
      }
    }),

  'while the leader walks back to their post they stroll on after their place, and do not give up':
    resting(async game => {
      const r = await game.evaluate(() => {
        stand([22, 170], [-22, 56]);
        // (As after a fight: nobody leads the way, but the leader goes back up to where they stood.)
        L.home = { x: 450, y: 700 };
        let off = false,
          halts = 0,
          left = 0;
        for (let i = 0; i < 60 * 20 && L.y - 700 > 5; i++) {
          raidStep(1 / 60);
          off ||= H.state === 'march';
          if (off && rdist(H, L) > 100) H.state === 'march' ? left++ : halts++;
        }
        const led = L.y;
        secs(8);
        return { off, led, halts, left, back: rdist(H, L), stands: H.state };
      });
      ok(
        r.off && r.led < 710 && r.left > 60,
        `the leader got there, and they came after: ${r.left}`,
      );
      eq(r.halts, 0, 'steps they stood still, far behind');
      ok(r.back < 90 && r.stands === 'idle', `in the end with the leader (${r.back.toFixed(0)})`);
    }),

  'who cannot get to their place stops trying and stands, until the leader or they themselves are elsewhere':
    resting(async game => {
      const r = await game.evaluate(() => {
        // How many of the next two seconds' steps someone spends walking.
        const walks = u => {
            let n = 0;
            for (let i = 0; i < 120; i++) {
              raidStep(1 / 60);
              if (u.state === 'march') n++;
            }
            return n;
          },
          out = {};
        // At the edge of the land, with the archer's place beyond it.
        stand([22, 56], [0, 250]);
        for (const u of [L, H, A]) u.x -= 428;
        A.from = { x: A.x, y: A.y };
        secs(12);
        out.edge = [walks(A), A.y - L.y, A.x];
        // Pushed far away by something, they come back; and they follow a leader who walks on.
        A.y += 200;
        secs(12);
        out.again = [walks(A), A.y - L.y];
        const y = A.y;
        goUp(3);
        out.on = [y - A.y > 100, A.y - L.y < 110];
        // In a passage one square wide the healer leads, and the tank, whose place is in front,
        // stands behind: there is no way past.
        const cols = Math.ceil(R.map.w / DCELL),
          rows = Math.ceil(R.map.h / DCELL),
          grid = new Uint8Array(cols * rows);
        for (let r = 0; r < rows; r++) grid[r * cols + 15] = 1;
        const dcell = new Int16Array(cols * rows).fill(-1);
        Object.assign(R.map, { cols, rows, grid, dcell, doors: [] });
        stand([12, 0], [12, 90]);
        R.lead = H;
        Object.assign(H, { x: 465, y: 1200, home: null });
        Object.assign(L, { x: 465, y: 1222, go: 0, react: 0, amble: '', drop: false });
        Object.assign(L, { side: undefined, restAt: undefined });
        secs(12);
        out.passage = [walks(L), walks(A), rdist(L, H) > 14];
        return out;
      });
      eq(r.edge[0], 0, 'at the edge of the land: steps still walked after 12 seconds');
      ok(r.edge[1] < 80 && r.edge[2] >= 20, `as near as they could: ${r.edge.join(' ')}`);
      ok(r.again[0] === 0 && r.again[1] < 80, `back again, and still: ${r.again.join(' ')}`);
      eq(r.on, [true, true], 'and after the leader as ever');
      eq(r.passage, [0, 0, true], 'in a narrow passage');
    }),
};
