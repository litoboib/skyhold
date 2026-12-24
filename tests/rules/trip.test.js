// Whole stretches of a trip into the Mist by the rules alone (js/trip.js, js/tripmind.js).
const { withGame, eq, ok } = require('./lib');

module.exports = {
  'back in town, or with the game opened again, nobody on the trip waits for the player': () =>
    withGame({ seed: 'manual' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const hands = () => trip().units.map(u => [u.manual, u.order]),
          // The party still leads itself (Auto) while the player sees to its champions.
          take = () => {
            for (const u of trip().units)
              Object.assign(u, { manual: true, order: { k: 'attack', g: trip().gobs[0] } });
          };
        const auto = trip().mist.auto;
        take();
        tripLeave();
        const left = hands();
        take();
        save();
        recoverMist();
        return [auto, left, hands()];
      });
      const free = Array(r[1].length).fill([false, null]);
      eq(r, [true, free, free], 'on their own again');
    }),

  'a trip read back from the save at every turn goes just as it would have': async () => {
    const play = async reload => {
      let out;
      await withGame({ seed: 'again' }, async game => {
        await game.found(4);
        out = await game.evaluate(reload => {
          const now = Date.now();
          Date.now = () => now;
          S.res.food = S.res.wood = 60;
          startDungeon(1, { fed: 7, kits: 2 });
          tripLeave();
          const seen = [];
          // 50 seconds of play at a time: fights, gathering, rest and the first night in camp.
          for (let i = 0; i < 40 && trip(); i++) {
            if (reload) {
              save();
              S.mistRun = JSON.parse(localStorage.getItem('skyhold')).mistRun;
              recoverMist();
            }
            S.wt += 50000 * CLOCK.speed;
            do tripTick();
            while (trip()?.mist.owed > 0.1);
            const r = trip();
            if (!r) break;
            const m = r.mist;
            seen.push([
              [r.t, r.killed, m.crystals, m.wood, m.stone, m.gear.length, m.rations, m.kits],
              [m.fatigue, m.doing, !!m.sleepUntil],
              r.units.map(u => [u.name, u.hp, u.mp, u.x, u.y]),
            ]);
          }
          return seen;
        }, reload);
      });
      return out;
    };
    const [a, b] = await Promise.all([play(false), play(true)]);
    ok(
      a.length === 40 && a.at(-1)[0][1] > 5 && a.some(x => x[1][2]),
      'they fought and slept: ' + JSON.stringify(a.at(-1)),
    );
    const at = a.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b[i]));
    eq([at, b[at]], [-1, undefined], 'the first difference');
  },
};
