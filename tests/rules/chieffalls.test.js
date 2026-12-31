// The goblin town is won as soon as its warchief is slain, whatever goblins are left (the owner,
// 30 December 2026): the player may go home then, or fight on.
/* global kill, chief, troll, steps -- made in the game by town() */
const { withGame, eq, ok } = require('./lib'),
  { party } = require('../party');

const town = (auto, fn) => () =>
  withGame({ seed: 'chief' }, async game => {
    await game.found(3);
    await game.evaluate(`() => {
      (${party})(1, 1, [0, 1, 2]);
      S.formation = 'ranks';
      startDungeon(1);
      R.auto = ${auto};
      if (R.raf) cancelAnimationFrame(R.raf);
      R.units.forEach(u => (u.hp = u.max = 1e6));
      // Nobody meets anybody, unless a case sees to it.
      R.gobs.forEach(g => (g.spawnAt = 1e9));
      globalThis.kill = g => raidHurtGob(g, 1e9, R.units[0], 'crit');
      globalThis.chief = R.gobs.find(g => g.boss && !g.mini);
      globalThis.troll = R.gobs.find(g => g.mini);
      globalThis.steps = n => { for (let i = 0; i < n && !R.over; i++) raidStep(0.05); };
    }`);
    await fn(game);
  });

module.exports = {
  'the warchief slain, the party may go home with the win, whatever goblins are left': town(
    false,
    async game => {
      const r = await game.evaluate(() => {
        const out = {},
          before = S.unlocked;
        kill(troll);
        steps(5);
        out.troll = !!R.won;
        kill(chief);
        steps(1);
        out.said = R.msg;
        steps(100);
        out.chief = [!!R.won, !!R.over, R.gobs.some(g => !g.dead)];
        raidFinish(true);
        out.end = [R.over, S.last, S.unlocked - before];
        out.words = R.result;
        out.none = t('raid.freed', { level: 1, n: R.gobs.length, loot: '' }).slice(0, 60);
        return out;
      });
      eq(r.troll, false, 'the troll is not the warchief');
      ok(/warchief is slain/.test(r.said), 'told: ' + r.said);
      eq(r.chief, [true, false, true], 'won, not over by itself, goblins left');
      eq(r.end, [true, 'win', 1]);
      ok(/2 of \d+ goblins fell/.test(r.words), r.words);
      ok(!r.words.startsWith(r.none), 'not told that all were driven out');
    },
  ),
  'every other goblin slain, the town is not won while the warchief lives': town(
    false,
    async game => {
      const r = await game.evaluate(() => {
        R.gobs.filter(g => g !== chief).forEach(kill);
        steps(100);
        const early = [!!R.won, !!R.over];
        kill(chief);
        steps(5);
        raidFinish(true);
        return [early, !!R.won, /All \d+ goblins/.test(R.result)];
      });
      eq(r, [[false, false], true, true]);
    },
  ),
  'a battle that plays itself fights on to the last goblin': town(true, async game => {
    const r = await game.evaluate(() => {
      kill(chief);
      steps(100);
      const on = !R.over;
      R.gobs.filter(g => !g.dead).forEach(kill);
      steps(100);
      return [on, R.over, S.last];
    });
    eq(r, [true, true, 'win']);
  }),
};
