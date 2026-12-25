// What becomes of a fallen champion's gear (gearFound and gearHome in js/burial.js), with the dice
// known beforehand, and what the end of a battle says of it (js/combat.js). That it is one time in
// four, over many: losses.test.js.
/* global fallen, first -- made in the game by `setting` below */
const { withGame, eq, ok } = require('./lib');

// fallen(): someone who wore a famous sword and a coat, and carried a ring, three of a kind of
// flask and two potions. first(seed): the first number (0 to 1) those dice give.
const setting = () => {
  globalThis.fallen = (name = 'Lost') => ({
    name,
    eq: {
      main: { k: 'weapon1h', p: 5, n: 'Sword', saga: { victories: 6, bearers: [name] } },
      chest: { k: 'chest', p: 4, n: 'Coat' },
      ring: null,
    },
    inv: [{ k: 'ring', p: 3, n: 'Ring' }, null, { k: 'firebomb', q: 3 }, { k: 'potionS', q: 2 }],
  });
  globalThis.first = seed => seededRng(seed)();
  S.stash = [];
  S.res.potionS = 0;
};
const burial = fn => () =>
  withGame({ seed: 'burial' }, async game => {
    await game.found(1);
    await game.evaluate(setting);
    await fn(game);
  });

module.exports = {
  'far away the first number of the dice decides: below a quarter something is found, else nothing':
    burial(async game => {
      const r = await game.evaluate(() => {
        const wrong = [],
          near = [1, 0]; // (how close to a quarter it was tried, from below and from above)
        for (let seed = 1; seed <= 3000; seed++) {
          S.stash = [];
          const c = fallen(),
            n = withDice(seed, () => gearFound(c)).length,
            p = first(seed);
          if (n > 0 !== p < 0.25 || n > 5) wrong.push([seed, p, n]);
          if (p < 0.25) near[1] = Math.max(near[1], p);
          else near[0] = Math.min(near[0], p);
        }
        // Whoever had nothing on them leaves nothing, and no dice are rolled for it.
        const second = act => withDice(9, () => (rand(), act(), rand())),
          bare = [];
        const same =
          second(() => bare.push(gearFound({ name: 'Bare', eq: { main: null }, inv: [null] }))) ===
          second(() => 0);
        return { wrong: wrong.slice(0, 3), near, bare, same };
      });
      eq(r.wrong, [], 'seeds where it was otherwise');
      ok(r.near[1] > 0.249 && r.near[0] < 0.251, `tried close to it on both sides: ${r.near}`);
      eq([r.bare, r.same], [[[]], true], 'nothing worn, nothing found, no dice');
    }),

  'what is found is theirs, whole and in its place, and a famous weapon remembers whose it was':
    burial(async game => {
      const r = await game.evaluate(() => {
        const wrong = [],
          swords = [0, 0];
        for (let seed = 1; seed <= 400; seed++) {
          if (first(seed) >= 0.25) continue;
          S.stash = [];
          S.res.potionS = 0;
          const c = fallen(),
            sword = c.eq.main,
            all = worn(c),
            got = withDice(seed, () => gearFound(c)),
            has = k => got.some(it => it.k === k);
          // Potions go to the town's store, as many as there were; all else to the stash.
          const store = S.res.potionS === (has('potionS') ? 2 : 0),
            stash = got.filter(it => it.k !== 'potionS'),
            same = S.stash.length === stash.length && stash.every(it => S.stash.includes(it)),
            // The heir is written on the sword only if it is found.
            saga = sword.saga.heir === (has('weapon1h') ? 'Lost' : undefined);
          if (!store || !same || !saga || got.some(it => !all.includes(it))) wrong.push(seed);
          swords[has('weapon1h') ? 1 : 0]++;
        }
        return { wrong, swords };
      });
      eq(r.wrong, [], 'seeds where something was otherwise');
      ok(Math.min(...r.swords) > 10, `with the sword and without it: ${r.swords}`);
    }),

  'who falls at home leaves all of it there, always, and no dice are rolled': burial(async game => {
    const r = await game.evaluate(() => {
      S.stash = [{ k: 'firebomb', q: 1 }];
      S.res.potionS = 4;
      const c = fallen('Home'),
        second = act => withDice(9, () => (rand(), act(), rand())),
        same = second(() => gearHome(c)) === second(() => 0);
      return {
        same,
        stash: S.stash.map(it => it.n || it.k + ' ' + it.q),
        store: S.res.potionS,
        heir: c.eq.main.saga.heir,
      };
    });
    eq(r.same, true, 'no dice');
    eq(
      r.stash,
      ['firebomb 4', 'Sword', 'Coat', 'Ring'],
      'everything, flasks with those there were',
    );
    eq([r.store, r.heir], [6, 'Home'], 'the potions in the store; whose the sword was');
  }),

  'the end of a battle says how much was found, and that is what the stash gained': burial(
    async game => {
      const r = await game.evaluate(() => {
        const wrong = [],
          seen = { all: 0, some: 0, none: 0, bare: 0 };
        for (let i = 1; i <= 240; i++) {
          const name = 'Fallen' + i,
            c = { ...fallen(name), role: 'damage', star: 1, tier: 1, v: 1 };
          addCls(c);
          // (Two pieces, so that all of it is found often enough; or nothing at all.)
          const bare = i % 8 === 0;
          c.eq = bare ? {} : { main: c.eq.main, chest: c.eq.chest };
          c.inv = [];
          S.bench.push(c);
          S.stash = [];
          const says = withDice(i, () => runResult(i % 2 === 0, [{ ...c, hp: 0 }], 1)),
            n = S.stash.length,
            want = bare
              ? ''
              : n === 0
                ? t('raid.gearLost')
                : t('raid.recovered', {
                    items:
                      n === 2
                        ? t('raid.allGear', { name })
                        : t('raid.someItems', { got: 1, name, n: 2 }),
                  });
          if (!says.startsWith(t('raid.fallen', { names: name, gear: want }).trim()))
            wrong.push(says);
          if (allC().some(x => x.name === name) || S.fallen.at(-1).n !== name) wrong.push(name);
          seen[bare ? 'bare' : ['none', 'some', 'all'][n]]++;
        }
        return { wrong: wrong.slice(0, 3), seen };
      });
      eq(r.wrong, [], 'said otherwise than it was');
      ok(Math.min(...Object.values(r.seen)) > 5, 'each of them seen: ' + JSON.stringify(r.seen));
    },
  ),
};
