// How champions nobody steers stand and move in a fight (js/fightstand.js), on the goblin town's own
// ground (level 1).
/* global T, H, A, foe, run -- made in the game by fightstage.js */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party'),
  { fight } = require('./fightstage');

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

  'who stands in a friend’s face on one monster moves round it, striking on; on another monster, not':
    fight('face', 2, async game => {
      const r = await game.evaluate(() => {
        const both = other => {
          R.gobs = [];
          R.lead = null;
          Object.assign(H, { x: 450, y: 1900 });
          Object.assign(T, { x: 450, y: 1722, cd: 0, fights: null });
          Object.assign(A, { x: 456, y: 1721, cd: 0, fights: null });
          const one = foe(450, 1700, { tgt: T }),
            two = other ? foe(480, 1721, { tgt: A, threat: new Map([[A, 1e6]]) }) : one;
          run(0.6); // (by now both have noticed)
          const hp = two.hp;
          run(3);
          return { apart: rdist(T, A), strikes: two.hp < hp, one: A.fights === T.fights };
        };
        return { same: both(false), other: both(true) };
      });
      eq([r.same.one, r.same.strikes], [true, true], 'both on it, and striking');
      eq([r.other.one, r.other.strikes], [false, true], 'each on their own, and striking');
      // (The two bodies alone make room of 18.)
      ok(r.same.apart > 19.5, `round it: ${r.same.apart.toFixed(1)} apart`);
      ok(r.other.apart < 18.5, `where they are: ${r.other.apart.toFixed(1)} apart`);
    }),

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

  'they run from a monster right beside them, and only walk back from one a little further off':
    fight('runs', 3, async game => {
      const r = await game.evaluate(() => {
        R.lead = T;
        Object.assign(T, { x: 450, y: 1500, cd: 1e6 });
        Object.assign(H, { x: 472, y: 1556 });
        Object.assign(A, { x: 450, y: 1700, cd: 1e6 });
        const g = foe(450, 1660, { tgt: A, threat: new Map([[A, 1e6]]) }),
          near = [],
          clear = [];
        let last = { x: A.x, y: A.y },
          was = rdist(A, g);
        run(4, () => {
          const v = rdist(A, last) / 0.05 / A.spd;
          // (Before they notice the fight they still walk after the leader.)
          if (A.state === 'kite') (was < RAID.kiteAt ? near : clear).push(+v.toFixed(3));
          last = { x: A.x, y: A.y };
          was = rdist(A, g);
        });
        return { near: [...new Set(near)], clear: [...new Set(clear)], most: RAID.stand.run };
      });
      eq([r.near, r.clear], [[r.most], [1]], 'of their usual speed');
      ok(r.most > 1, 'running is faster');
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

  'only archers left: a follower goes after the one that shoots at the party, off their leash, and comes back; with a goblin still up they hold':
    fight('hunt', 2, async game => {
      const r = await game.evaluate(() => {
        // The player leads the tank, who stands; an archer shoots at him from beyond every reach.
        const scene = more => {
          R.gobs = [];
          R.lead = T;
          R.dest = null;
          R.dir = { x: 0, y: -1 };
          Object.assign(T, { x: 450, y: 1400, home: null, cd: 1e6 });
          Object.assign(H, { x: 480, y: 1456, cd: 1e6 });
          Object.assign(A, { x: 420, y: 1456, cd: 0, hunt: null });
          const g = foe(450, 1252, { rng: 150, hp: 60, max: 60, threat: new Map([[T, 1e6]]) });
          more?.();
          let out = 0,
            lead = 0;
          run(12, () => {
            out = Math.max(out, rdist(A, A.tether || A));
            lead = Math.max(lead, rdist(T, { x: 450, y: 1400 }));
          });
          return { dead: !!g.dead, out, lead, back: rdist(A, A.tether || A) };
        };
        return {
          alone: scene(),
          goblin: scene(() => foe(700, 1400, { threat: new Map([[T, 1e6]]) })),
          asleep: scene(() => foe(450, 1130, { aggro: false, tgt: null, threat: new Map() })),
          most: DELVE.leash,
        };
      });
      ok(r.alone.dead, 'the archer is dead');
      ok(r.alone.lead <= r.most, `the leader stays the player’s: ${r.alone.lead.toFixed(0)}`);
      ok(r.alone.back < 60, `the follower is back: ${r.alone.back.toFixed(0)}`);
      for (const k of ['goblin', 'asleep']) {
        eq(r[k].dead, false, k + ': the archer is let be');
        ok(r[k].out <= r.most, `${k}: they hold (${r[k].out.toFixed(0)})`);
      }
    }),

  'the leader walks off: a follower who was after an archer drops it, comes along and does not go back':
    fight('leave', 2, async game => {
      const r = await game.evaluate(() => {
        R.lead = T;
        R.dir = { x: 0, y: -1 };
        Object.assign(T, { x: 450, y: 900, home: null, cd: 1e6 });
        Object.assign(H, { x: 480, y: 956, cd: 1e6 });
        Object.assign(A, { x: 420, y: 956, cd: 1e6 });
        const g = foe(450, 752, { rng: 150, threat: new Map([[T, 1e6]]) });
        run(2);
        const hunted = A.hunt === g;
        delveTap(450, 1500);
        run(0.1);
        const dropped = !A.hunt;
        run(12);
        const gap = rdist(A, T);
        run(4);
        return { hunted, dropped, gap, stays: rdist(A, T), walked: T.y - 900 };
      });
      eq([r.hunted, r.dropped], [true, true], 'after the archer, then not');
      ok(r.walked > 400 && r.gap < 130 && r.stays < 130, `with the leader: ${JSON.stringify(r)}`);
    }),

  // (Among the goblin town's own houses, which are solid: against each side of each of them in
  // turn. Before, they stood still in about half of these, some 10 seconds in.)
  'the leader walked about in a fight, the shooter and the healer fight on from behind the tank':
    fight('walked', 3, async game => {
      const r = await game.evaluate(() => {
        // The player leads the tank away from a goblin that comes after him: the way the party
        // looks is now away from it, and "behind him" in the party's shape would be at the goblin.
        Object.assign(T, { x: 450, y: 1400, home: null, cd: 1e6 });
        R.lead = T;
        R.dir = { x: 0, y: -1 };
        Object.assign(H, { x: 480, y: 1460 });
        Object.assign(A, { x: 420, y: 1460, cd: 0 });
        const g = foe(450, 1370, { spd: 80, threat: new Map([[T, 1e6]]) });
        let i = 0,
          all = 0,
          front = 0,
          close = 0;
        run(5, () => {
          delveTap(T.x, T.y + 40, 'step');
          if (i++ < 20) return;
          for (const u of [H, A]) {
            all++;
            if (rdist(u, g) < rdist(T, g)) front++;
            if (rdist(u, g) < RAID.kiteAt) close++;
          }
        });
        return { front: front / all, close: close / all, shot: g.hp < 1e6 };
      });
      ok(r.front < 0.05 && r.close < 0.2, `in front ${r.front}, too close ${r.close}`);
      ok(r.shot, 'and they shoot on');
    }),
  'behind the tank, nobody takes a place that would wake a sleeping monster': fight(
    'asleep',
    3,
    async game => {
      const r = await game.evaluate(() => {
        Object.assign(T, { x: 450, y: 1400 });
        R.lead = T;
        R.dest = { x: 450, y: 1440 };
        const g = foe(450, 1370),
          spots = () => [H, A].map(u => behind(u, u, [g], R.units));
        const free = spots(),
          s = foe(450, 1590, { aggro: false, tgt: null });
        return {
          free: free.map(p => rdist(p, s)),
          kept: spots().map(p => rdist(p, s)),
          at: RAID.aggroR,
        };
      });
      ok(Math.min(...r.free) < r.at, 'one of them would have woken it: ' + r.free);
      ok(Math.min(...r.kept) > r.at, 'and does not: ' + r.kept);
    },
  ),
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
        // (Two whose moments are far apart; it goes by the name, and the dice name champions:
        // two that are a step apart or less could not be told from one another here.)
        T.name = 'Tessa';
        A.name = 'Garel';
        const once = () => {
          R.gobs = [];
          R.t += 5; // (a new fight, not the last one going on)
          Object.assign(T, { x: 430, y: 1900, cd: 1e6 });
          Object.assign(A, { x: 470, y: 1900, cd: 1e6 });
          Object.assign(H, { x: 450, y: 1950 });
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

  'the champion the player leads never hesitates, and a fight begins anew after a second and a half':
    fight('led', 2, async game => {
      const r = await game.evaluate(() => {
        // The tank and the assassin, each with a goblin two steps out of reach. The player leads
        // one of them, who stands: how many steps go by before each sets off?
        const off = (lead, pause) => {
          R.gobs = [];
          R.lead = lead;
          R.t += pause;
          Object.assign(T, { x: 350, y: 1900, cd: 1e6, home: null, post: null });
          Object.assign(A, { x: 550, y: 1900, cd: 1e6, home: null, post: null });
          Object.assign(H, { x: 450, y: 2100 });
          // (Nobody is called back to their place in the formation: it is about their first step.)
          for (const u of R.units) u.stance = 'engage';
          foe(350, 1840);
          foe(550, 1840, { tgt: A, threat: new Map([[A, 5]]) });
          const n = [0, 0];
          for (let i = 1; i <= 20; i++) {
            raidStep(0.05);
            [T, A].forEach((u, k) => (n[k] ||= u.y < 1900 ? i : 0));
          }
          return n;
        };
        return { tank: off(T, 5), other: off(A, 5), soon: off(A, 1), later: off(A, 1.7) };
      });
      eq([r.tank[0], r.other[1]], [1, 1], 'the led one goes at once');
      ok(r.tank[1] > 2 && r.other[0] > 2, `the other takes a moment: ${r.tank} and ${r.other}`);
      eq(r.soon, [1, 1], 'a second later the fight is still the same one');
      ok(r.later[0] > 2, `after a second and a half it is a new one: ${r.later}`);
    }),

  'a shooter who holds their ground gives way no further than their leash, and shoots on': fight(
    'pressed',
    3,
    async game => {
      const r = await game.evaluate(() => {
        // The player leads the tank, who stands. A goblin follows the archer wherever they go:
        // straight at them, or coming round from a side as some do (wing).
        const pressed = wing => {
          const home = { x: 450, y: 1800 };
          R.gobs = [];
          Object.assign(T, { ...home, home, cd: 1e6 });
          R.lead = T;
          R.dir = { x: 0, y: -1 };
          Object.assign(H, { x: 472, y: 1856 });
          Object.assign(A, { x: 428, y: 1856, cd: 0, pressed: false, moving: false });
          const g = foe(428, 1800, { tgt: A, threat: new Map([[A, 1e6]]), spd: 40, wing });
          let out = 0,
            near = Infinity,
            aside = 0,
            turns = 0,
            was = null;
          run(1);
          run(14, () => {
            out = Math.max(out, rdist(A, A.tether));
            near = Math.min(near, rdist(A, g));
            const by = was === null ? 0 : A.face - was;
            const turn = Math.abs(Math.atan2(Math.sin(by), Math.cos(by)));
            if (turn > 2) turns++;
            else if (turn > 1.5) aside++;
            was = A.face;
          });
          const hp = g.hp;
          run(3);
          return { out, near, aside, turns, shoots: g.hp < hp };
        };
        return { straight: pressed(0), left: pressed(-1), right: pressed(1), most: DELVE.leash };
      });
      for (const from of ['straight', 'left', 'right']) {
        const x = r[from];
        ok(x.out > r.most - 12 && x.out <= r.most, `${from}: ${x.out.toFixed(1)} of ${r.most}`);
        eq(
          [x.turns, x.shoots],
          [0, true],
          from + ': without turning right about; and they shoot on',
        );
        // (Where the leash ends they turn aside, once, to go round; not to and fro.)
        ok(x.aside <= 1, `${from}: turned aside ${x.aside} times`);
      }
      // (At the end of it they go round, along the edge, away from one that comes from a side.)
      for (const x of [r.left, r.right])
        ok(x.near > 55, `and it never gets near them (${x.near.toFixed(0)})`);
    },
  ),

  'a shooter with no way out stays on the floor, and a wall on one side has them go round': fight(
    'corner',
    3,
    async game => {
      const r = await game.evaluate(() => {
        // A hall with the floor open where open(column, row) says so, around the archer.
        const hall = open => {
          const cols = Math.ceil(R.map.w / DCELL),
            rows = Math.ceil(R.map.h / DCELL),
            grid = new Uint8Array(cols * rows);
          for (let r = 0; r < rows; r++)
            for (let c = 0; c < cols; c++) grid[r * cols + c] = open(c, r) ? 1 : 0;
          const dcell = new Int16Array(cols * rows).fill(-1);
          Object.assign(R.map, { cols, rows, grid, dcell, doors: [] });
          R.gobs = [];
          R.auto = true;
          Object.assign(A, { x: 435, y: 1755, cd: 0, pressed: false });
          Object.assign(H, { x: 435, y: 1905 });
          Object.assign(T, { x: 435, y: 1935, cd: 1e6 });
          const g = foe(435, 1785, { tgt: A, threat: new Map([[A, 5]]) });
          let walls = 0;
          run(4, () => (walls += dWalk(A.x, A.y, true) ? 0 : 1));
          return { walls, far: rdist(A, g), hurt: g.hp < g.max };
        };
        return {
          // The end of a passage one square wide, with the goblin in its mouth.
          end: hall((c, r) => r > 60 || (c === 14 && r >= 57)),
          // A hall whose far wall is just behind them.
          wall: hall((c, r) => c > 5 && c < 24 && r >= 57),
        };
      });
      eq([r.end.walls, r.wall.walls], [0, 0], 'steps spent inside a wall');
      ok(
        r.end.far < 75,
        `at the end of a passage there is nowhere to go (${r.end.far.toFixed(0)})`,
      );
      ok(r.wall.far >= 80, `along a wall they get well clear (${r.wall.far.toFixed(0)})`);
      eq([r.end.hurt, r.wall.hurt], [true, true], 'they shoot either way');
    },
  ),

  'a shooter keeps their spot until the fight has moved on, and walks through no monster to follow it':
    fight('spot', 3, async game => {
      const r = await game.evaluate(() => {
        const far = foe(450, 1300),
          // From where the archer stands, the party's shape would have them this far to the right.
          walk = (off, { stay = false, between = false } = {}) => {
            Object.assign(A, { x: 450, y: 1700, moving: false, pressed: false, notice: 0 });
            const foes = [far];
            if (between) foes.push(foe(450 + 100, 1700));
            const spot = { x: 450 + off, y: 1700 },
              says = new Set();
            for (let i = 0; i < 200; i++) {
              const near = raidNearestGob(A, foes);
              R.t += 0.05;
              says.add(standBack(A, spot, near, rdist(A, near), foes, { x: 0, y: 1 }, stay, 0.05));
            }
            return [Math.round(A.x - 450), [...says].join()];
          };
        R.auto = true;
        const { slack, near } = RAID.stand;
        return {
          little: walk(slack - 1),
          much: walk(slack + 15),
          near: slack + 15 - near,
          fine: walk(slack + 15, { stay: true }),
          between: walk(200, { between: true }),
        };
      });
      eq(r.little, [0, 'back'], 'a little off is no reason to move');
      ok(r.much[0] >= r.near && r.much[0] <= r.near + 5, `else they walk to near it: ${r.much}`);
      eq(r.fine, [0, 'back'], 'nor when they are fine where they are');
      ok(
        r.between[0] <= 100 - 88 && r.between[1] === 'back',
        `with a monster in the way they wait: ${r.between}`,
      );
    }),
};
