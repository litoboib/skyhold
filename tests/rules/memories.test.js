// What champions remember (js/relationships.js). What they say of it is in tests/memories.test.js.
const { withGame, eq } = require('./lib');
const town = { seed: 'remember' };
const start = () => {
  SET.town = 'map';
  SET.t3d = false;
  S.heroAsked = true;
  summon();
};
module.exports = {
  'available reserves ask to join after three trips and remember their return': () =>
    withGame(town, async game => {
      await game.evaluate(start);
      const r = await game.evaluate(() => {
        const [waiting, guard] = S.champs.splice(1); // a party of 3: one stays to go out
        S.bench.push(waiting, guard);
        S.def.guards.push({ n: guard.name, pat: true });
        const finish = () =>
          runResult(
            true,
            S.champs.map(c => ({ ...c, hp: 20 })),
            1,
          );
        finish();
        finish();
        finish();
        const before = [waiting.memories[0].kind, guard.missedRuns || 0];
        S.bench.shift();
        S.champs.push(waiting);
        finish();
        return [...before, waiting.missedRuns || 0, waiting.memories.map(m => m.kind)];
      });
      eq(r, ['wait', 0, 0, ['win']], 'bench and return');
    }),
};

module.exports['a real interception records the rescuer only for the protected champion'] = () =>
  withGame(town, async game => {
    await game.evaluate(start);
    const result = await game.evaluate(() => {
      fight(1);
      if (R.raf) cancelAnimationFrame(R.raf);
      const [friend, protectedUnit] = R.units;
      relAdd(friend.name, protectedUnit.name, 80);
      Object.assign(friend, { x: protectedUnit.x + 20, y: protectedUnit.y }); // close enough to leap
      Object.assign(protectedUnit, { hp: 1, def: 0, sh: 0, bub: 0 });
      // An interception is a chance: blow by blow until one lands (each failed blow is undone).
      for (let i = 0; i < 200 && !R.saves.length; i++) {
        Object.assign(protectedUnit, { hp: 1, dead: false, def: 0, sh: 0, bub: 0 });
        raidHurtUnit(protectedUnit, 2, R.gobs[0]);
      }
      return [
        R.LS,
        R.saves.length,
        protectedUnit.hp,
        protectedUnit.c.memories?.[0]?.who === friend.name,
        friend.c.memories?.length || 0,
      ];
    });
    eq(result, [1, 1, 1, true, 0], 'rescue memory');
  });
