// The armour rule (the owner, 1 January 2027): armor is taken off a monster's blow on a champion, but
// 40% of the blow always gets through. The numbers wanted are written out here, not read from the tables.
const { withGame, eq } = require('./lib');

// What blows of these strengths take off the tank, with this armor, in the goblin town or the street.
const blows = (game, def, list, more = {}) =>
  game.evaluate(
    ([def, list, more]) => {
      RUN.busy = false;
      startDungeon(1);
      const u = R.units[0],
        g = { k: 'goblin', x: u.x + 20, y: u.y };
      if (more.street) R.street = {};
      const out = list.map(d => {
        Object.assign(u, { hp: 1e5, max: 1e5, def, saved: 1, wall: more.wall || 0 });
        raidHurtUnit(u, d, g, more.kind);
        return 1e5 - u.hp;
      });
      raidForget();
      return out;
    },
    [def, list, more],
  );
const town = run =>
  withGame({ seed: 'armor' }, async game => {
    await game.found(2);
    await game.evaluate(() => {
      const c = { name: 'Aria', role: 'tank', star: 1, tier: 1, v: 1 };
      addCls(c);
      ensureInv(c);
      S.champs = [c];
      S.started = true;
    });
    await run(game);
  });

module.exports = {
  'armor never stops more than 60% of a blow, takes itself off a great one, and a blow does 1 at least':
    () =>
      town(async game => {
        // Against 26 armor: far below it, at it, just under where the two sums meet, and above.
        eq(await blows(game, 26, [1, 2, 12, 26, 40, 50, 100]), [1, 1, 5, 10, 16, 24, 74]);
        eq(await blows(game, 0, [1, 12, 100]), [1, 12, 100], 'no armor');
      }),

  'what lessens a blow does so first: 40% of what is left gets through': () =>
    town(async game => {
      eq(await blows(game, 26, [20, 100], { wall: 3 }), [4, 24], 'Shield Wall halves it');
    }),

  'the opening street keeps its blows, and wounds that armor never lessened stay as they were':
    () =>
      town(async game => {
        eq(await blows(game, 26, [12, 29, 100], { street: true }), [1, 3, 74]);
        eq(await blows(game, 26, [12], { kind: 'ail' }), [12]);
      }),

  'a monster’s armor still stops all it can: the rule is for champions only': () =>
    town(async game => {
      eq(
        await game.evaluate(() => {
          RUN.busy = false;
          startDungeon(1);
          const u = R.units[0],
            g = R.gobs.find(o => !o.boss);
          Object.assign(g, {
            def: 1e6,
            hp: 1e6,
            max: 1e6,
            x: u.x + 20,
            y: u.y,
            spawnAt: 0,
            agi: 0,
          });
          raidStrike(u, g);
          const lost = 1e6 - g.hp;
          raidForget();
          return lost;
        }),
        1,
      );
    }),

  'goblins hit 15% harder than before 2027, and 10% more since there is no mana': () =>
    town(async game => {
      eq(
        await game.evaluate(() => {
          RUN.busy = false;
          startDungeon(1);
          const g = R.gobs.find(o => o.k === 'goblin' && !o.captain),
            r = +(g.atk / (MONSTER.goblin.atk || 1)).toFixed(3);
          raidForget();
          return r;
        }),
        5.472, // 3.2 x 1.35 x 1.15
      );
    }),
};
