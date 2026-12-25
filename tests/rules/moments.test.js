// The small moments of the story that come once in a town from the opening: at which hours, for
// whom, and never again (js/bowl.js, js/doorstop.js). What is said, and that nothing else changes:
// opening.test.js.
/* global hour -- made in the game by `owed` below */
const { withGame, eq } = require('./lib');

// A town that is owed both. hour(h, m): it is that time of a summer's day, and
// stays so: the town's clock stands still.
const owed = fn => () =>
  withGame({ seed: 'moments' }, async game => {
    await game.found(4);
    await game.evaluate(() => {
      clockHeld(() => true);
      globalThis.hour = (h, m = 0) => setWorld(+new Date(2027, 5, 15, h, m));
      S.fallen = [];
      delete S.opening;
      bowlOwe();
      doorstopOwe();
    });
    await fn(game);
  });

module.exports = {
  'the innkeeper tells of the bowl from 6 in the evening until 5, the baker from 5 until noon':
    owed(async game => {
      const r = await game.evaluate(() => {
        die(S.bench[0], { L: 1, by: 'fight' });
        const bowl = [],
          loaf = [];
        for (let h = 0; h < 24; h++)
          for (const m of [0, 59]) {
            hour(h, m);
            if (bowlLines('Aria')) bowl.push(h);
            if (doorstopLines()) loaf.push(h);
          }
        const hours = l => [...new Set(l)].map(h => [h, l.filter(x => x === h).length]);
        return { bowl: hours(bowl), loaf: hours(loaf) };
      });
      const whole = hours => hours.map(h => [h, 2]); // (heard at both ends of the hour)
      eq(r.bowl, whole([0, 1, 2, 3, 4, 18, 19, 20, 21, 22, 23]), 'the bowl');
      eq(r.loaf, whole([5, 6, 7, 8, 9, 10, 11]), 'the loaf');
    }),

  'the bowl is for the first to fall since the town was owed it, whoever fell before or after':
    owed(async game => {
      const r = await game.evaluate(() => {
        // Two graves are there already when the opening ends.
        const [a, b, c, d] = S.bench.map(x => x.name),
          dies = n => die(allC().find(x => x.name === n), { L: 1, by: 'fight' }); // prettier-ignore
        dies(a);
        dies(b);
        bowlOwe();
        hour(20);
        const before = [bowlFor(), bowlLines('Aria')];
        dies(c);
        const first = bowlFor() === c;
        dies(d);
        return {
          before,
          first,
          still: bowlFor() === c,
          named: bowlLines('Aria')[0].includes(c),
          // The memorial's list is the one it counts in.
          graves: S.fallen.map(f => f.n).join() === [a, b, c, d].join(),
        };
      });
      eq(r, { before: ['', null], first: true, still: true, named: true, graves: true }, 'whose');
    }),

  'both wait through a closed game until they are heard, and once heard are never told again': owed(
    async game => {
      const r = await game.evaluate(() => {
        const again = () => {
            save();
            setS(load());
            finishLoad();
          },
          bowl = () => (hour(20), !!bowlLines('Aria')),
          loaf = () => (hour(8), !!doorstopLines()),
          out = {};
        die(S.bench[0], { L: 1, by: 'fight' });
        again();
        out.wait = [bowl(), loaf()];
        // Read by day, or at the wrong hour, nothing is used up.
        hour(14);
        bowlLines('Aria');
        doorstopLines();
        out.still = [bowl(), loaf()];
        // One of them heard does not take the other away.
        bowlTold();
        out.one = [bowl(), loaf()];
        doorstopTold();
        again();
        die(S.bench[0], { L: 1, by: 'fight' });
        out.both = [bowl(), loaf()];
        out.marks = ['bowl' in S, 'loaf' in S];
        // Told where nothing is owed: nothing happens, and nothing is saved.
        const was = localStorage.getItem('skyhold');
        S.res.wood += 1;
        bowlTold();
        doorstopTold();
        out.quiet = localStorage.getItem('skyhold') === was;
        return out;
      });
      eq(
        r,
        {
          wait: [true, true],
          still: [true, true],
          one: [false, true],
          both: [false, false],
          marks: [false, false],
          quiet: true,
        },
        'the bowl and the loaf',
      );
    },
  ),

  'a town that is not owed them hears neither, whoever dies and whatever the hour; nor does one in its opening':
    owed(async game => {
      const r = await game.evaluate(() => {
        die(S.bench[0], { L: 1, by: 'fight' });
        S.opening = { step: 'street' };
        hour(8);
        const opening = doorstopLines();
        delete S.opening;
        bowlOwe(false);
        doorstopOwe(false);
        die(S.bench[0], { L: 1, by: 'fight' });
        let heard = 0;
        for (let h = 0; h < 24; h++) {
          hour(h);
          heard += (bowlLines('Aria') ? 1 : 0) + (doorstopLines() ? 1 : 0);
        }
        return [opening, heard, bowlFor(), 'bowl' in S, 'loaf' in S];
      });
      eq(r, [null, 0, '', false, false], 'in the opening; heard; for whom; marks in the save');
    }),
};
