// The same battle on every phone, and guards who make up their minds.
const { withGame, eq, ok } = require('./lib');

module.exports = {
  'bodies are pushed apart no faster on a smooth phone than on a slow one': () =>
    withGame({ seed: 'fair' }, async game => {
      await game.found(3);
      const [slow, smooth] = await game.evaluate(() => {
        startDungeon(1);
        R.auto = true;
        const [a, b] = R.units,
          at = { x: a.x, y: a.y };
        R.units[2].dead = true;
        return [1, 3].map(parts => {
          Object.assign(a, at, { spd: 0, cd: 99 });
          Object.assign(b, { x: at.x + 6, y: at.y, spd: 0, cd: 99 });
          // One twentieth of a second, in one picture or in three.
          for (let i = 0; i < parts; i++) raidStep(0.05 / parts);
          return Math.hypot(b.x - a.x, b.y - a.y);
        });
      });
      ok(slow > 17.9, 'clear of each other in one step: ' + slow);
      ok(smooth > 12 && smooth < 17, 'the same push in three small steps: ' + smooth);
    }),

  'a guard at the edge of its ground wakes or sleeps, and does not go back and forth': () =>
    withGame({ seed: 'fair' }, async game => {
      await game.found(3);
      const got = await game.evaluate(() => {
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const g = R.gobs.find(
          g => !g.boss && R.map.w - g.hx > 400 && g.hx > 100 && foeActivity(g) === 'Guarding',
        );
        R.gobs.forEach(o => o !== g && (o.dead = true));
        // It guards a chest on this side, so it stands well out from its post.
        R.map.chests[g.camp] = { x: g.hx + 220, y: g.hy, camp: g.camp, open: false };
        // The party stands still, this far from the guard's post, for a minute.
        return [215, 224, 228, 232, 150].map(far => {
          Object.assign(g, { x: g.hx + 114, y: g.hy, aggro: false, returning: false, tgt: null });
          g.threat.clear();
          let woke = 0,
            was = false;
          for (let i = 0; i < 1200; i++) {
            R.units.forEach((u, k) => {
              Object.assign(u, { x: g.hx + far + k, y: g.hy, hp: u.max, spd: 0, cd: 9, mana: 0 });
            });
            g.hp = g.max;
            R.map.chests[g.camp].open = false; // (the party would open it)
            raidStep(0.05);
            if (g.aggro && !was) woke++;
            was = g.aggro;
          }
          return woke;
        });
      });
      ok(
        got.slice(0, 4).every(n => n <= 1),
        'times it woke at the edge: ' + got,
      );
      eq(got[4], 1, 'and well inside its ground it wakes, and stays awake');
    }),
};
