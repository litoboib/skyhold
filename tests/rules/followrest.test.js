// How the party stands round its leader when nobody walks (js/follow.js): who stays, who strolls to
// their place and when, and who makes room. How they walk: follow.test.js.
/* global stand, secs, moved, L, H, A -- made in the game by `resting` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A tank (L) who leads, a healer (H) and an archer (A) on level 1, facing up, with nothing awake.
// stand([x, y], [x, y]): the healer and the archer stand there, seen from the leader, as if they had
// come to rest. secs(n) lets time go by; moved(u): how far they are from where they stood.
const stage = `(${party})(1, 1, [0, 1, 3]);
  S.formation = 'ranks';
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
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
  globalThis.moved = u => rdist(u, u.from);`;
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
        stand([30, 90], [30, 90]);
        secs(4);
        out.spot = rdist(H, A);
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
      ok(r.spot > 15, `apart by ${r.spot.toFixed(1)}`);
      eq(r.file.walls, 0, 'steps inside a wall');
      const [h, a] = r.file.back;
      ok(h > 15 && a > h + 15 && a < 130, `one behind another: ${h.toFixed(0)}, ${a.toFixed(0)}`);
    }),
};
