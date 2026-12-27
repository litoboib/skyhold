// The goblin town's goblins grow with the party's stars (goblinGrowth in js/raid.js): one-star
// parties meet them as they always were, and the Mist's do not grow.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

module.exports = {
  'the goblins grow with the average of the party’s stars, not for one-star parties': () =>
    withGame({ seed: 'growth' }, async game => {
      const r = await game.evaluate(() => {
        const of = (...stars) => {
          const g = goblinGrowth(stars.map(star => ({ star })));
          return [+g.hp.toFixed(3), +g.atk.toFixed(3)];
        };
        const { hp, atk } = RAID.gobGrow;
        return {
          same: [of(1, 1, 1), of(1), of(2, 1, 1), of()],
          opening: of(OPENING.star, OPENING.others, OPENING.others),
          at: [2, 3, 4, 5].map(s => of(s, s, s)),
          table: [1, 2, 3, 4].map(i => [hp[i], atk[i]]),
          past: of(9, 9, 9),
          // One star more at a time, for one champion after another.
          climb: [
            [1, 1, 1],
            [2, 1, 1],
            [2, 2, 1],
            [2, 2, 2],
            [3, 2, 2],
            [3, 3, 2],
            [3, 3, 3],
          ].map(s => of(...s)[1]),
        };
      });
      eq(r.same, Array(4).fill([1, 1]), 'as they were');
      eq(r.at, r.table, 'by the table');
      eq(r.opening, r.table[0], 'the opening’s party counts as two stars');
      eq(r.past, r.table[3], 'no further than the table');
      ok(
        r.climb.every((a, i) => !i || a >= r.climb[i - 1]),
        'more stars never make them weaker: ' + r.climb,
      );
    }),

  'the troll, the warchief and those he calls grow too, and the goblins in the Mist do not': () =>
    withGame({ seed: 'growth' }, async game => {
      const r = await game.evaluate(`() => {
        const at = star => {
          (${party})(1, star);
          startDungeon(1);
          const M = mon(1), of = f => R.gobs.find(f);
          const one = g => [g.max, g.atk].map(x => x);
          return { goblin: one(of(g => g.k === 'goblin')), troll: one(of(g => g.k === 'granary_troll')), chief: one(of(g => g.boss)), M };
        };
        const a = at(1), b = at(3),
          { hp, atk } = RAID.gobGrow,
          grew = k => [b[k][0] / a[k][0] / hp[2], b[k][1] / a[k][1] / atk[2]];
        RUN.busy = false;
        const mist = star => {
          (${party})(1, star);
          S.res.food = S.res.wood = 500;
          S.manaCrystals = 5000;
          startDungeon(1, true);
          // (Each kind's health and attack: which kinds live there is thrown anew.)
          const kinds = Object.fromEntries(R.gobs.map(g => [g.k + !!g.boss, [g.max, g.atk]]));
          return R.mist && kinds;
        };
        return { grew: ['goblin', 'troll', 'chief'].flatMap(grew), mist: [mist(1), mist(3)] };
      }`);
      ok(
        r.grew.every(x => Math.abs(x - 1) < 0.05),
        'by the table: ' + r.grew.map(x => x.toFixed(2)),
      );
      const [a, b] = r.mist,
        both = Object.keys(a || {}).filter(k => k in (b || {}));
      ok(both.length > 2, 'two trips into the Mist, with some of the same monsters: ' + both);
      for (const k of both) eq(b[k], a[k], 'as strong in the Mist: ' + k);
    }),

  'on a new town’s first journey the goblins are as they were, and grow from the next one on': () =>
    withGame({ seed: 'growth' }, async game => {
      const r = await game.evaluate(`() => {
        const at = step => {
          (${party})(1, 1);
          S.champs[0].star = OPENING.star;
          S.opening = step && { step };
          startDungeon(1);
          const g = R.gobs.find(g => g.k === 'goblin');
          RUN.busy = false;
          return [g.max, g.atk];
        };
        const plain = (() => { (${party})(1, 1); S.opening = undefined; startDungeon(1); const g = R.gobs.find(g => g.k === 'goblin'); RUN.busy = false; return [g.max, g.atk]; })();
        return { plain, first: at('fight'), next: at('after'), later: at(undefined) };
      }`);
      eq(r.first, r.plain, 'the first journey');
      ok(r.next[1] > r.plain[1] * 1.3 && r.later[1] === r.next[1], 'the ones after: ' + r.next);
    }),
};
