// A watcher for goblins in a fight, sent as text into the game (evaluate()): what each of them does
// step by step, so that a test or a report can ask whether any stood still, chased someone it never
// reached, or never used its trick. It changes nothing in the fight.
//   const W = watch();          before the fight
//   W.step(0.05);               instead of raidStep(0.05)
//   W.report();                 what was seen, in plain numbers
/* global R, raidStep, rdist, dClear, inSnare */
const watch = () => {
  const STILL = 0.3, // level units a step: less is standing
    notes = new Map(), // goblin → what it is in the middle of
    kinds = {},
    tricks = { snare: 0, snap: 0, chant: 0, sung: 0, fuse: 0, burst: 0, line: 0, block: 0 },
    seen = { call: 0, circle: 0, bossCircle: 0, woke: 0 },
    worst = { still: 0, stillBy: '', unanswered: 0, unansweredBy: '', chase: 0, chaseBy: '' };
  let secs = 0;
  const kind = g => (g.boss ? 'boss ' : '') + (g.k || 'goblin'),
    row = g =>
      (kinds[kind(g)] ||= {
        awake: 0,
        walking: 0,
        reached: 0,
        turned: 0,
        fell: 0,
        blows: 0,
        still: 0,
      }),
    live = g => g.aggro && !g.dead && R.t >= g.spawnAt && !g.breach,
    // In the middle of something that keeps it where it is, or held there.
    busy = g =>
      !!(g.cast || g.windup || g.fuse || g.aim || g.lay) ||
      g.daze > 0 ||
      g.snared > 0 ||
      g.pin > 0 ||
      R.t < (g.lurk || 0) ||
      (typeof inSnare === 'function' && inSnare(g));
  // Whether someone other than the one it is after stands in its way (its own pack round a cornered
  // champion, most often): then it has no way to them, and waits its turn.
  const blocked = (g, t) =>
    R.units
      .concat(R.clones, R.gobs)
      .some(
        o =>
          o !== g &&
          o !== t &&
          !o.dead &&
          (o.c || o.clone || live(o)) &&
          rdist(o, g) < (g.boss || o.boss ? 34 : 26) &&
          rdist(o, t) < rdist(g, t),
      );
  // A chase is over: its time goes to "reached" if it ended in a blow; else to "turned" (it went
  // after someone else, or the one it was after fell) or "fell" (it was slain on the way).
  const close = (g, n, how) => {
    if (n.chase > 0) row(g)[how] += n.chase;
    if (how !== 'reached' && n.chase > worst.chase)
      Object.assign(worst, { chase: n.chase, chaseBy: kind(g) });
    Object.assign(n, { chase: 0, hurtAt: null });
  };
  const step = dt => {
    const before = R.gobs.map(g => ({
      ...{ g, was: live(g), x: g.x, y: g.y, hp: g.hp, cd: g.cd, tgt: g.tgt, aggro: g.aggro },
      ...{ cast: g.cast, fuse: g.fuse, aim: g.aim, windup: g.windup, fury: g.fury || 0 },
    }));
    const snares = R.snares?.length || 0,
      held = R.units.map(u => u.held || 0),
      said = R.txt.length;
    raidStep(dt);
    secs += dt;
    let woke = 0;
    for (const b of before) {
      const g = b.g;
      if (!b.aggro && g.aggro) woke++;
      if (!b.cast && g.cast) tricks.chant++;
      if (b.cast && !g.cast && (g.fury || 0) > b.fury) tricks.sung++;
      if (!b.fuse && g.fuse) tricks.fuse++;
      if (b.fuse && b.windup && !g.windup) tricks.burst++;
      if (!b.aim && g.aim) tricks.line++;
      if (!b.windup && g.windup && !g.fuse) seen[g.boss ? 'bossCircle' : 'circle']++;
      const n = notes.get(g) || notes.set(g, { chase: 0, still: 0, hurtAt: null }).get(g);
      if (!b.was || !live(g)) {
        if (b.was) close(g, n, 'fell'); // (or it got through the gate)
        n.still = 0;
        continue;
      }
      const k = row(g),
        t = g.tgt,
        struck = g.cd > b.cd + 0.01 && !b.windup,
        moved = Math.hypot(g.x - b.x, g.y - b.y) > STILL * (dt / 0.05);
      k.awake += dt;
      if (struck) k.blows++;
      if (struck || (b.windup && !g.windup)) close(g, n, 'reached');
      else if (b.tgt && t !== b.tgt) close(g, n, 'turned');
      // (A big one strikes from further off: there it only waits for its next blow.)
      const far = t && !t.dead && rdist(g, t) > Math.max((g.rng || 22) + 12, reachOf(g));
      if (far && !busy(g)) {
        if (moved) {
          k.walking += dt;
          n.chase += dt;
          n.still = 0;
        } else {
          n.still += dt;
          k.still += dt;
          if (blocked(g, t)) n.still = 0;
          else if (n.still > worst.still && dClear(g, t))
            Object.assign(worst, { still: n.still, stillBy: kind(g) });
        }
        // Struck by someone while it walks after another, and no blow of its own since.
        if (g.hp < b.hp) n.hurtAt ??= R.t;
        if (n.hurtAt != null && R.t - n.hurtAt > worst.unanswered)
          Object.assign(worst, { unanswered: R.t - n.hurtAt, unansweredBy: kind(g) });
      } else n.still = 0;
    }
    if (woke) seen.woke += woke;
    if (woke > 1) seen.call++;
    if ((R.snares?.length || 0) > snares) tricks.snare++;
    R.units.forEach((u, i) => (u.held || 0) > held[i] && tricks.snap++);
    for (const f of R.txt.slice(said)) if (f.col === '#b9d4ea') tricks.block++;
  };
  const report = () => {
    for (const g of R.gobs) {
      const n = notes.get(g);
      if (n) close(g, n, 'fell');
    }
    return { secs, kinds, tricks, seen, worst };
  };
  return { step, report };
};

module.exports = { watch };
