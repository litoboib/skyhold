// What makes one champion move a little differently from the next (js/manner.js).
const { withGame, ok, eq } = require('./lib');

module.exports = {
  'a champion’s manner comes from their name alone: always the same, and each their own': () =>
    withGame({ seed: 'manner' }, async game => {
      const r = await game.evaluate(() => {
        const names = Array.from({ length: 300 }, () => newName()),
          all = names.map(name => manner({ name }));
        return {
          four: all.every(m => m.length === 4),
          range: all.flat().every(v => v >= 0 && v <= 1),
          again: names.every((name, i) => manner({ name, star: 3 }).join() === all[i].join()),
          // How they spread: as many below the middle as above it, for each of the four numbers.
          low: [0, 1, 2, 3].map(i => all.filter(m => m[i] < 0.5).length / all.length),
          kinds: new Set(all.map(m => m.join())).size / new Set(names).size,
          // A range is [the least, how much more at most].
          of: [between([0.12, 0.25], 0), between([0.12, 0.25], 1), between([2, -1], 0.5)],
          known: manner({ name: 'Aria' }),
          odd: manner({ name: '' }).every(v => v >= 0 && v <= 1),
        };
      });
      eq([r.four, r.range, r.again, r.odd], [true, true, true, true], 'four numbers from 0 to 1');
      r.low.forEach(p => ok(p > 0.35 && p < 0.65, `spread over the whole range: ${r.low}`));
      ok(r.kinds > 0.98, `hardly two alike: ${r.kinds}`);
      eq(r.of, [0.12, 0.37, 1.5], 'a value of a range');
      // (So a champion walks and stands tomorrow as today, also after an update.)
      eq(
        r.known.map(v => +v.toFixed(3)),
        [0.88, 0.545, 0.514, 0.533],
        'Aria’s, also after every update',
      );
    }),
};
