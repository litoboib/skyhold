// The owner's rule "no healing in combat" (CLAUDE.md) against champions nobody steers: who counts
// as in combat while they give ground, wait behind a fight or stand out of its reach, and how fast
// health and mana come back once they are out of it (RAID.calm, hpRest and manaRest; js/raidfight.js).
/* global T, H, A, foe, run, watch -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A tank (T), a healer (H) and a third champion (A) on level 1 with no monsters but those a case
// makes: foe(x, y, more) is a goblin that does no harm and cannot be killed, and is after the tank
// unless a case says otherwise. Nobody casts or knows a skill that brings health back, nobody
// wears anything that does and every bag is empty, so whatever comes back is the rest's. Everyone
// is at half health with no mana. run(secs) steps the battle; watch(u) then says the most health
// and mana u got back in one step and whether they ever counted as out of combat.
const stage = third => `(${party})(1, 1, [0, 1, ${third}]);
  S.champs.forEach(c => Object.assign(c, { tskills: [], dskills: [], inv: [] }));
  S.formation = 'ranks';
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  [globalThis.T, globalThis.H, globalThis.A] = R.units;
  R.units.forEach(u =>
    Object.assign(u, { scd: 1e6, ccd: 1e6, kcd: 1e6, bcd: 1e6, wcd: 1e6, rcd: 1e6, mp: 0, hp: u.max / 2, calm: 0 }));
  const one = R.gobs.find(g => !g.boss && !g.rng);
  R.gobs = [];
  R.map.chests = [{ x: 20, y: 20 }];
  globalThis.foe = (x, y, more) => {
    const g = { ...one, k: 'goblin', x, y, hx: x, hy: y, spawnAt: 0, aggro: true, hp: 1e6, max: 1e6 };
    Object.assign(g, { atk: 0, def: 0, spd: 0, cd: 1e6, agi: -1e3, tgt: T, threat: new Map([[T, 5]]) }, more);
    R.gobs.push(g);
    return g;
  };
  const seen = new Map();
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) {
      const was = R.units.map(u => [u.hp, u.mp, u.x, u.y]);
      raidStep(0.05);
      R.units.forEach((u, j) => {
        const s = seen.get(u) || { hp: 0, mp: 0, rested: false, walked: 0 };
        s.hp = Math.max(s.hp, u.hp - was[j][0]);
        s.mp = Math.max(s.mp, u.mp - was[j][1]);
        s.rested ||= u.calm >= RAID.calm;
        s.walked += Math.hypot(u.x - was[j][2], u.y - was[j][3]);
        seen.set(u, s);
      });
    }
  };
  globalThis.watch = u => seen.get(u);`;
const fight = (seed, third, fn) => () =>
  withGame({ seed }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage(third)} }`);
    await fn(game);
  });
// (The third champion: 2 an Assassin, 3 an Archer.)

module.exports = {
  'a shooter who gives ground from a monster that is after them gets nothing back by walking away':
    fight('flee', 3, async game => {
      const r = await game.evaluate(() => {
        // A goblin right beside the archer, after them and slower than they run: it follows for
        // as long as this lasts and never comes to blows.
        const g = foe(A.x + 20, A.y, { tgt: A, threat: new Map([[A, 50]]), spd: 8 });
        // (Nobody strikes or shoots: only being hunted keeps the archer in combat.)
        R.units.forEach(u => (u.cd = 1e6));
        // For a while they are out of its reach (then it has them at their leash's end).
        let far = 0,
          out = 0;
        for (let i = 0; i < 30 * 4; i++) {
          run(0.25);
          far = Math.max(far, rdist(A, g));
          if (rdist(A, g) > 22 + RAID.calmReach) out += 0.25;
        }
        return { ...watch(A), far, out, after: g.tgt === A };
      });
      ok(r.walked > 100 && r.after, `they gave ground, still hunted: ${JSON.stringify(r)}`);
      ok(r.out > 8, `and were out of its reach for ${r.out} seconds`);
      eq([r.hp, r.mp, r.rested], [0, 0, false], 'health and mana back, and out of combat');
    }),

  'a monster after them from out of its reach keeps a champion in combat all the same': fight(
    'hunted',
    3,
    async game => {
      const r = await game.evaluate(() => {
        // It cannot walk (spd 0) and stands far beyond its own reach and theirs.
        const g = foe(A.x, A.y - 600, { tgt: A, threat: new Map([[A, 50]]) });
        R.units.forEach(u => (u.cd = 1e6));
        run(RAID.calm + 6);
        return { ...watch(A), far: rdist(A, g) };
      });
      ok(r.far > 400, 'far out of reach: ' + r.far);
      eq([r.hp, r.mp, r.rested], [0, 0, false], 'health and mana back, and out of combat');
    },
  ),

  'one who stands within an awake monster’s reach is in combat, though it is after someone else':
    fight('reach', 2, async game => {
      const r = await game.evaluate(() => {
        // The goblin is after the tank, who stands away from it; the assassin stands beside it
        // and strikes nothing (told to hold, their blow far from ready).
        const g = foe(A.x + 30, A.y);
        Object.assign(T, {
          x: g.x + 300,
          y: g.y,
          cd: 1e6,
          order: { k: 'hold', x: g.x + 300, y: g.y },
        });
        Object.assign(A, { cd: 1e6, order: { k: 'hold', x: A.x, y: A.y } });
        Object.assign(H, { cd: 1e6 });
        run(RAID.calm + 6);
        return { ...watch(A), near: rdist(A, g) < 22 + RAID.calmReach, on: g.tgt === T };
      });
      eq([r.near, r.on], [true, true], 'beside it, and it is after the tank');
      eq([r.hp, r.mp, r.rested], [0, 0, false], 'health and mana back, and out of combat');
    }),

  'out of combat, health and mana come back at RAID.hpRest and RAID.manaRest, and no faster': fight(
    'rest',
    3,
    async game => {
      const r = await game.evaluate(() => {
        // Nothing awake anywhere. Until RAID.calm seconds have gone by nothing comes back; then
        // just so much each second, sitting down (the Rest button) or not.
        const at = () => R.units.map(u => [u.hp, u.mp]),
          gain = (a, b) => R.units.map((u, i) => [(b[i][0] - a[i][0]) / u.max, b[i][1] - a[i][1]]);
        const t0 = at();
        run(RAID.calm - 0.5);
        const t1 = at();
        run(1); // (over the line)
        const t2 = at();
        run(5);
        const t3 = at();
        raidRest();
        const sat = R.rest;
        run(5);
        const t4 = at();
        return {
          beh: R.units.map(u => u.beh),
          sat,
          before: gain(t0, t1),
          standing: gain(t2, t3),
          sitting: gain(t3, t4),
          want: R.units.map(u => [RAID.hpRest * 5, RAID.manaRest[u.beh] * 5]),
        };
      });
      const flat = l => l.flat().map(v => Math.round(v * 1000) / 1000);
      eq(r.beh, ['tank', 'healer', 'ranged'], 'who they are');
      eq(flat(r.before), [0, 0, 0, 0, 0, 0], 'nothing before RAID.calm seconds are up');
      eq(flat(r.standing), flat(r.want), 'in 5 seconds standing: share of health, mana');
      eq(r.sat, true, 'they sat down');
      eq(flat(r.sitting), flat(r.want), 'in 5 seconds sitting: the same');
    },
  ),

  // What the rule does NOT say, kept here so that a change shows: it counts each champion by
  // themselves. One whom no monster is after, out of every monster's reach and striking nothing,
  // is out of combat after RAID.calm seconds even while the others fight on.
  'one who waits out of a fight’s reach, hunted by nothing, counts by themselves': fight(
    'apart',
    2,
    async game => {
      const r = await game.evaluate(() => {
        // The fight is far up the road; the assassin is told to hold where they stand.
        const g = foe(T.x, T.y - 430);
        Object.assign(T, { y: T.y - 400, cd: 0 });
        Object.assign(H, { y: H.y - 400, cd: 1e6 });
        Object.assign(A, { cd: 1e6, order: { k: 'hold', x: A.x, y: A.y } });
        run(RAID.calm + 6);
        return {
          ...watch(A),
          pace: RAID.hpRest * 0.05 * A.max,
          far: rdist(A, g),
          fought: g.hp < g.max,
          tank: watch(T),
        };
      });
      ok(r.fought && r.far > 250, 'the tank fights, the assassin waits far behind: ' + r.far);
      eq([r.tank.hp, r.tank.rested], [0, false], 'the tank, in the fight, gets nothing');
      eq(r.rested, true, 'the one apart is out of combat');
      ok(Math.abs(r.hp - r.pace) < 1e-6, `and rests at the usual pace, no faster: ${r.hp} a step`);
    },
  ),
};
