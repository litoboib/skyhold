// How champions nobody steers stand and move in a fight (js/fightstand.js), and what the tank reads
// from the aggro bars (js/aggro.js), on the goblin town's own ground (level 1).
/* global T, H, A, foe, run -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A tank (T), a healer (H) and a third champion (A) on level 1 with no monsters but those a case
// makes: foe(x, y, more) is a goblin that stands still, does no harm and cannot be killed. Nobody
// casts. run(secs, each) steps the battle, calling each() after every step.
const stage = third => `(${party})(1, 1, [0, 1, ${third}]);
  S.formation = 'ranks';
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  [globalThis.T, globalThis.H, globalThis.A] = R.units;
  R.units.forEach(u => Object.assign(u, { scd: 1e6, ccd: 1e6, kcd: 1e6, bcd: 1e6, wcd: 1e6, mp: 0 }));
  const one = R.gobs.find(g => !g.boss && !g.rng);
  R.gobs = [];
  R.map.chests = [{ x: 20, y: 20 }];
  globalThis.foe = (x, y, more) => {
    const g = { ...one, k: 'goblin', x, y, hx: x, hy: y, spawnAt: 0, aggro: true, hp: 1e6, max: 1e6 };
    Object.assign(g, { atk: 0, def: 0, spd: 0, cd: 1e6, agi: -1e3, tgt: T, threat: new Map([[T, 5]]) }, more);
    R.gobs.push(g);
    return g;
  };
  globalThis.run = (secs, each) => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) {
      raidStep(0.05);
      each?.();
    }
  };`;
const fight = (seed, third, fn) => () =>
  withGame({ seed }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage(third)} }`);
    await fn(game);
  });

module.exports = {
  'two who fight one monster hand to hand stand apart round it, and both strike': fight(
    'ring',
    2,
    async game => {
      const r = await game.evaluate(() => {
        R.auto = true;
        const g = foe(450, 1700);
        // Both come from the same side, shoulder to shoulder.
        Object.assign(T, { x: 444, y: 1790, cd: 0 });
        Object.assign(A, { x: 456, y: 1790, cd: 0 });
        Object.assign(H, { x: 450, y: 1900 });
        let close = Infinity;
        run(4, () => (close = Math.min(close, rdist(T, A))));
        const still = [T.x, T.y, A.x, A.y];
        run(2);
        return {
          apart: rdist(T, A),
          close,
          reach: [rdist(T, g), rdist(A, g)],
          hurt: g.hp < g.max,
          still: [T.x, T.y, A.x, A.y].every((v, i) => Math.abs(v - still[i]) < 0.01),
        };
      });
      ok(r.apart >= 18, `the two stand ${r.apart.toFixed(1)} apart`);
      ok(r.close > 11, `and never inside one another (${r.close.toFixed(1)})`);
      ok(r.reach[0] <= 27 && r.reach[1] <= 25, `both in reach: ${r.reach.map(Math.round)}`);
      eq([r.hurt, r.still], [true, true], 'they strike, and once in place they stay');
    },
  ),

  'a shooter with a monster beside them gives ground until well clear, then stands and shoots':
    fight('kite', 3, async game => {
      const r = await game.evaluate(() => {
        R.auto = true;
        const g = foe(450, 1700, { tgt: A, threat: new Map([[A, 5]]) });
        Object.assign(T, { x: 450, y: 1740, cd: 1e6 });
        Object.assign(H, { x: 300, y: 1900 });
        Object.assign(A, { x: 480, y: 1720, cd: 0.5 });
        const from = rdist(A, g);
        let turns = 0,
          was = null;
        const watch = () => {
          if (
            was !== null &&
            Math.abs(Math.atan2(Math.sin(A.face - was), Math.cos(A.face - was))) > 1.5
          )
            turns++;
          was = A.face;
        };
        run(0.3, watch);
        const soon = rdist(A, g);
        run(3, watch);
        const far = rdist(A, g),
          at = [A.x, A.y];
        run(2, watch);
        return {
          from,
          soon,
          far,
          turns,
          stays: rdist(A, { x: at[0], y: at[1] }),
          hurt: g.hp < g.max,
        };
      });
      ok(r.from < 40 && r.soon > r.from + 5, `they move at once: ${r.from.toFixed(0)} to ${r.soon.toFixed(0)}`); // prettier-ignore
      ok(r.far >= 88, `until well clear (RAID.kiteAt and RAID.stand.clear): ${r.far.toFixed(0)}`);
      ok(r.stays < 1, `then they stand (${r.stays.toFixed(1)})`);
      ok(r.turns <= 2, `without turning to and fro (${r.turns})`);
      eq(r.hurt, true, 'and shoot');
    }),

  'pressed from two sides, a shooter goes out between them, not into either': fight(
    'between',
    3,
    async game => {
      const r = await game.evaluate(() => {
        R.auto = true;
        const mine = { tgt: A, threat: new Map([[A, 5]]) },
          a = foe(410, 1700, mine),
          b = foe(490, 1700, mine);
        Object.assign(T, { x: 450, y: 1500, cd: 1e6 });
        Object.assign(H, { x: 300, y: 1900 });
        Object.assign(A, { x: 450, y: 1710, cd: 1e6 });
        let least = Infinity;
        run(3, () => (least = Math.min(least, rdist(A, a), rdist(A, b))));
        return { least, far: Math.min(rdist(A, a), rdist(A, b)) };
      });
      ok(r.least > 38, `never closer to either than they began (${r.least.toFixed(0)})`);
      ok(r.far >= 88, `and clear of both: ${r.far.toFixed(0)}`);
    },
  ),

  'holding their ground, nobody is pulled to and fro at the end of their leash': fight(
    'leash',
    3,
    async game => {
      const r = await game.evaluate(() => {
        // The player leads the tank, who stands; a goblin waits just beyond the others' leash.
        Object.assign(T, { x: 450, y: 1800, home: { x: 450, y: 1800 }, cd: 1e6 });
        R.lead = T;
        R.dir = { x: 0, y: -1 };
        Object.assign(H, { x: 472, y: 1856 });
        Object.assign(A, { x: 428, y: 1856, cd: 1e6, beh: 'melee' });
        foe(428, 1856 - DELVE.leash - 60, { tgt: A, threat: new Map([[A, 5]]) });
        let turns = 0,
          was = null;
        run(6, () => {
          if (
            was !== null &&
            Math.abs(Math.atan2(Math.sin(A.face - was), Math.cos(A.face - was))) > 1.5
          )
            turns++;
          was = A.face;
        });
        const at = [A.x, A.y];
        run(1);
        return { turns, moved: rdist(A, { x: at[0], y: at[1] }), out: 1856 - A.y };
      });
      eq(r.turns, 0, 'times they turned right about');
      ok(r.moved < 0.5, `they stand at the end of it (${r.moved.toFixed(1)})`);
      ok(r.out > 90, `as far out as it lets them: ${r.out.toFixed(0)}`);
    },
  ),

  // (Among the goblin town's own houses, which are solid: against each side of each of them in
  // turn. Before, they stood still in about half of these, some 10 seconds in.)
  'told to hold, a shooter pressed at the end of their leash against a house gets away round it':
    () =>
      withGame({ seed: 'nook' }, async game => {
        await game.found(2);
        const r = await game.evaluate(`() => {
          (${party})(1, 1, [0, 1, 3]);
          S.formation = 'ranks';
          startDungeon(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          const [T, H, A] = R.units,
            one = R.gobs.find(g => !g.boss && !g.rng);
          R.units.forEach(u => Object.assign(u, { scd: 1e6, ccd: 1e6, kcd: 1e6, bcd: 1e6, wcd: 1e6, mp: 0, cd: 1e6 }));
          R.map.chests = [{ x: 20, y: 20 }];
          const out = { scenes: 0, held: 0, caught: 0, stood: 0, past: 0 };
          for (const h of R.map.houses.slice(0, 14))
            for (const [sx, sy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              // The archer with their back to the wall, as far from their spot as their leash
              // lets them; the player's tank stands; a slow goblin that can neither hurt nor be
              // hurt comes at the archer from their spot.
              const far = { x: h.x + sx * (h.w / 2 + 22), y: h.y + sy * (h.w / 2 + 22) },
                spot = { x: far.x + sx * (DELVE.leash - 2), y: far.y + sy * (DELVE.leash - 2) };
              if (!dWalk(far.x, far.y, true) || !dWalk(spot.x, spot.y, true)) continue;
              R.lead = T;
              R.dest = null;
              R.dir = { x: -sx, y: -sy };
              Object.assign(T, { x: spot.x + 22 * sy - sx * 56, y: spot.y + 22 * sx - sy * 56 });
              T.home = { x: T.x, y: T.y };
              Object.assign(H, { x: T.x + sx * 56 + 44 * sy, y: T.y + sy * 56 + 44 * sx });
              Object.assign(A, { x: far.x, y: far.y, pressed: false, round: false, moving: false });
              const g = { ...one, k: 'goblin', x: spot.x - sx * 20, y: spot.y - sy * 20, spawnAt: 0, aggro: true, hp: 1e6, max: 1e6 };
              Object.assign(g, { hx: g.x, hy: g.y, atk: 0, def: 0, spd: 45, cd: 1e6, agi: -1e3, rng: 0, pack: 0, threat: new Map([[A, 5]]) });
              R.gobs = [g];
              let caught = 0,
                was = { x: A.x, y: A.y };
              for (let i = 0; i < 600; i++) {
                g.tgt = A;
                raidStep(0.05);
                if (rdist(A, g) < 30) caught += 0.05;
                if (rdist(A, g) < RAID.kiteAt && rdist(A, was) < 0.3) out.stood += 0.05;
                if (!dWalk(A.x, A.y, true)) out.past++;
                was = { x: A.x, y: A.y };
              }
              out.scenes++;
              out.caught += caught;
              if (caught > 5) out.held++;
            }
          return out;
        }`);
        ok(r.scenes >= 30, `houses with room to try it: ${r.scenes}`);
        eq(r.past, 0, 'steps taken inside a house');
        // (A monster that stops the only way out of a corner does hold them: a few scenes of 44; 31 before.)
        ok(r.held <= r.scenes / 5, `scenes where the goblin kept them over 5 s: ${r.held} of ${r.scenes}`); // prettier-ignore
        ok(r.caught < r.scenes * 3, `seconds of 30 it had them in reach, on average: ${(r.caught / r.scenes).toFixed(1)}`); // prettier-ignore
        ok(r.stood < r.scenes * 3, `seconds of 30 they stood with it beside them, on average: ${(r.stood / r.scenes).toFixed(1)}`); // prettier-ignore
      }),

  'everyone takes a moment of their own to notice a fight, the same every time': fight(
    'notice',
    2,
    async game => {
      const r = await game.evaluate(() => {
        R.auto = true;
        const once = () => {
          R.gobs = [];
          R.t += 5; // (a new fight, not the last one going on)
          Object.assign(T, { x: 430, y: 1900, cd: 1e6 });
          Object.assign(A, { x: 470, y: 1900, cd: 1e6 });
          Object.assign(H, { x: 450, y: 1960 });
          foe(450, 1700);
          const off = [0, 0];
          for (let i = 1; i <= 20; i++) {
            raidStep(0.05);
            if (!off[0] && T.y < 1900) off[0] = i;
            if (!off[1] && A.y < 1900) off[1] = i;
          }
          return off;
        };
        return [once(), once(), RAID.stand.react];
      });
      const [a, b, [least, more]] = r;
      // (To a step: the clock is a sum of steps, and a moment that falls on one may round either way.)
      a.forEach((n, i) => ok(Math.abs(n - b[i]) <= 1, `the same the second time: ${a} and ${b}`));
      ok(a[0] !== a[1], `each their own: ${a}`);
      for (const n of a)
        ok(n * 0.05 > least && n * 0.05 <= least + more + 0.1, `set off after ${n} steps`);
    },
  ),

  'the tank reads the aggro bars: whom it lost to whom, what is slipping, and what it holds': fight(
    'bars',
    3,
    async game => {
      const r = await game.evaluate(() => {
        Object.assign(T, { x: 450, y: 1800 });
        Object.assign(H, { x: 450, y: 1900 });
        Object.assign(A, { x: 520, y: 1900 });
        const held = foe(450, 1770, { threat: new Map([[T, 100], [A, 20]]) }), // prettier-ignore
          slips = foe(420, 1770, { threat: new Map([[T, 100], [A, 90]]) }), // prettier-ignore
          onArcher = foe(520, 1860, { tgt: A, threat: new Map([[T, 10], [A, 50]]) }), // prettier-ignore
          onHealer = foe(450, 1860, { tgt: H, threat: new Map([[H, 50]]) }),
          name = g => ['held', 'slips', 'onArcher', 'onHealer'][R.gobs.indexOf(g)],
          pick = (list, led) => {
            T.fights = null;
            const f = tankFoe(T, list, led);
            return f && [name(f.g), f.lost];
          },
          bar = g => {
            const b = aggroBar(g);
            return [b.on?.beh, b.next?.beh || null, +b.fill.toFixed(2)];
          };
        const out = {
          bars: [held, slips, onArcher, onHealer].map(bar),
          all: pick([held, slips, onArcher, onHealer], null),
          noHealer: pick([held, slips, onArcher], null),
          slipping: pick([held, slips], null),
          firm: pick([held], null),
        };
        // The healer comes first, but not by much: the champion the player leads, a little nearer
        // to being hit, comes before them.
        Object.assign(onHealer, { x: 380, y: 1840 });
        Object.assign(H, { x: 380, y: 1900 });
        out.led = [pick([onArcher, onHealer], null), pick([onArcher, onHealer], A)];
        // It keeps to the one it is on, unless another needs it clearly more.
        T.fights = onArcher;
        out.kept = name(tankFoe(T, [onArcher, onHealer], null).g);
        // And in the fight itself it goes for the one on the healer.
        Object.assign(onHealer, { x: 450, y: 1860 });
        Object.assign(H, { x: 450, y: 1900 });
        R.auto = true;
        T.cd = 1e6;
        run(2);
        out.went = [name(T.fights), T.state, rdist(T, onHealer) < 30];
        return out;
      });
      eq(
        r.bars,
        [
          ['tank', 'ranged', 0.2],
          ['tank', 'ranged', 0.9],
          ['ranged', 'tank', 0.2],
          ['healer', null, 0],
        ],
        'each bar: whom it is after, who is next, how full their bar is',
      );
      eq(r.all, ['onHealer', true], 'first the one on the healer');
      eq(r.noHealer, ['onArcher', true], 'then one lost to anyone else');
      eq(r.slipping, ['slips', false], 'then one that is about to turn away');
      eq(r.firm, null, 'and nothing to do about one it holds firmly');
      eq(r.led, [['onHealer', true], ['onArcher', true]], 'the champion the player leads counts for more than another'); // prettier-ignore
      eq(r.kept, 'onArcher', 'it does not change its mind for a little');
      eq(r.went, ['onHealer', 'peel', true], 'in the fight: to the healer’s rescue');
    },
  ),
};
