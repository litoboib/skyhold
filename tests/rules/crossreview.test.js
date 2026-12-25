// Faults found by reading the new skills and goblins against each other: a case for each, so that
// it does not come back. What the skills are meant to do is in the test files of their own.
/* global as, put, use, run -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with one champion of a class and the first four monsters, which do nothing,
// where a case puts them: put(g, dx, dy) from the champion. use(id): as if the player tapped it.
const stage = `(${party})(1, 1, [4]);
  globalThis.as = cls => {
    const c = S.champs[0];
    Object.assign(c, { cls, dskills: Object.keys(DPS_SKILLS), lv: 100 });
    if (cls !== 'Mage') delete c.el;
    startDungeon(1);
    R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    const u = R.units[0];
    Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 }, cd: 99, scd: 0, mp: 1e4 });
    R.lead = u;
    R.gobs = R.gobs.filter(g => !g.boss).slice(0, 4);
    R.gobs.forEach((g, i) => {
      Object.assign(g, { x: 60, y: 60 + i * 30, hp: 1e6, max: 1e6, atk: 0, def: 0 });
      Object.assign(g, { spawnAt: 0, aggro: true, tgt: u, rng: 0, cd: 1e6, windup: null, agi: -1e3 });
    });
    return u;
  };
  globalThis.put = (g, dx, dy, more) => Object.assign(g, { x: 450 + dx, y: 1800 + dy }, more);
  globalThis.use = (u, id) => classSkill(u, DPS_SKILLS[id], R.gobs.filter(g => !g.dead), true);
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) raidStep(0.05);
  };`;
const inBattle = (seed, fn) =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'a monster of the Mist whose place is taken again is no longer one of the risen': () =>
    withGame({ seed: 'refill' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        Object.assign(S.res, { food: 60, wood: 60 });
        fight(1, {});
        const g = R.gobs.find(g => !g.boss && !g.elite);
        g.dead = true;
        const raised = raiseDead(R.units[0], g);
        for (const u of R.units)
          Object.assign(u, { x: g.hx, y: g.hy > R.map.h / 2 ? 30 : R.map.h - 30 });
        Object.assign(g, { downAt: -1e9 });
        R.t = 1;
        R.mist.refill = 1;
        mistMeals(R, 0);
        return [raised, g.dead, !!g.risen];
      });
      eq(r, [true, false, false], 'raised; standing again; not hidden as one who got up');
    }),
  'champions of the same class do not all trade a skill for the same one': () =>
    withGame({ seed: 'dice' }, async game => {
      const r = await game.evaluate(() => {
        const names = 'Aldric Berwyn Cassia Dorian Elowen Fenris Garine Hadrian Isolde Jorah';
        const s = {
          champs: names
            .split(' ')
            .map(name => ({ name, role: 'damage', cls: 'Archer', dskills: ['bleed', 'whirl'] })),
        };
        relearn(s);
        return s.champs.map(c => c.dskills.join());
      });
      ok(new Set(r).size > 4, 'by chance: ' + r.join(' '));
    }),
  'a dash during Shoulder Charge goes where the player dashes, not on into the monster': () =>
    inBattle('charge', async game => {
      const r = await game.evaluate(() => {
        const u = as('Brawler'),
          [a] = R.gobs;
        put(a, 180, 0, { pin: 9 });
        use(u, 'charge');
        run(0.1);
        const from = u.x;
        u.dash = { x: from - 60, y: 1800, end: R.t + 0.23 };
        run(0.4);
        return [from > 460, u.x < from - 30, a.hp === a.max, !u.rush];
      });
      eq(r, [true, true, true, true], 'under way; back out of it; no blow; the charge is over');
    }),
  'a mage told to stand somewhere stays where Blink took them': () =>
    inBattle('blink', async game => {
      const r = await game.evaluate(() => {
        const u = as('Mage'),
          far = () => Math.hypot(u.x - 450, u.y - 1800) > 60;
        put(R.gobs[0], 30, 0, { pin: 9 });
        u.order = { k: 'hold', x: 450, y: 1800 };
        use(u, 'blink');
        const jumped = far();
        run(1.5);
        return [jumped, far()];
      });
      eq(r, [true, true], 'jumped; did not walk back to the monster');
    }),
  'Raise works when the three who fight for the necromancer were left far behind': () =>
    inBattle('raise', async game => {
      const r = await game.evaluate(() => {
        const u = as('Necromancer'),
          fallen = R.gobs;
        for (const g of fallen) put(g, 20, 0, { dead: true });
        const three = fallen.slice(0, 3).map(g => raiseDead(u, g)),
          full = use(u, 'raise');
        R.clones[1].y -= 1500;
        const now = use(u, 'raise');
        return [three, full, now, R.clones.filter(k => !k.dead).length];
      });
      eq(r, [[true, true, true], false, true, 3], 'three near: no; one far off makes room: yes');
    }),
};
