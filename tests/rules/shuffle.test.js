// The one shuffle of the rules (shuffle in js/core.js): the same dice give the same order on any
// engine. (It is not an even mix, and the game is balanced on it: see there.)
const fs = require('fs'),
  path = require('path');
const { withGame, ok, eq } = require('./lib'),
  { rules } = require('../../scripts/layers.js');

module.exports = {
  'a shuffle keeps every piece, and leans to the first of a list as it always has': () =>
    withGame({ seed: 'shuffle' }, async game => {
      const r = await game.evaluate(() => {
        const ids = Object.keys(HEAL_SKILLS),
          first = {};
        let whole = true;
        withDice(7, () => {
          for (let i = 0; i < 40000; i++) {
            const got = shuffle(ids.slice());
            whole = whole && got.length === ids.length && ids.every(id => got.includes(id));
            for (const id of got.slice(0, 2)) first[id] = (first[id] || 0) + 1 / 400;
          }
        });
        return { first, whole, empty: shuffle([]), one: shuffle(['a']) };
      });
      ok(r.whole, 'every piece is still there, once');
      eq([r.empty, r.one], [[], ['a']], 'nothing and one piece');
      // Times in 100 that a spell is one of a healer's first two: measured in Chrome with the sort
      // this took the place of. (Luck alone strays about 0.25.)
      for (const [id, of100] of [
        ['mend', 31],
        ['balm', 30.8],
        ['cleanse', 12.5],
      ])
        ok(Math.abs(r.first[id] - of100) < 1.5, `${id}: ${r.first[id]} in 100, was ${of100}`);
    }),
  // (Taken from Chrome's own sort on a page just opened. Node's sort mixes another way.)
  'a shuffle gives the order Chrome’s sort gave for the same dice': () =>
    withGame({ seed: 'shuffle' }, async game => {
      const r = await game.evaluate(() =>
        [1, 2, 3, 4].map(seed =>
          withDice(seed, () => shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).join('')),
        ),
      );
      eq(r, ['786024153', '206875143', '462875301', '320741586'], 'four orders');
    }),
  'no rule shuffles by sorting with the dice: engines sort in different ways': async () => {
    const found = rules.filter(f =>
      /sort\(\(\)/.test(fs.readFileSync(path.join(__dirname, '../../js', f), 'utf8')),
    );
    eq(found, [], 'rules files that sort by chance');
  },
};
