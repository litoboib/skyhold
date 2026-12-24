// What two towns played for a month and more by touch turned up in the rules' own words and turns
// (the pages are in tests/townmonth.test.js).
const { withGame, eq } = require('./lib');
const town = seed => ({ seed });

module.exports = {
  'in a small town everyone falls ill in turn, not the same champion every time': () =>
    withGame(town('month-ill'), async game => {
      await game.found(2);
      const ill = await game.evaluate(() => {
        S.bench = [];
        const at = new Date(worldNow());
        at.setHours(8, 0, 0, 0);
        const n = {};
        for (let d = 0; d < 54; d++) {
          const time = at.getTime() + d * 864e5;
          for (const c of allC()) if (c.life) c.life.illUntil = 0;
          socialHour(time);
          for (const c of allC()) if (c.life?.illUntil > time) n[c.name] = (n[c.name] || 0) + 1;
        }
        return [allC().length, Object.values(n)];
      });
      eq(ill, [3, [3, 3, 3]], 'chills each had in 54 days');
    }),

  'two weapons in town never earn the same name while there is another': () =>
    withGame(town('month-saga'), async game => {
      await game.found(2);
      const titles = await game.evaluate(() => {
        S.bench = [];
        // (Names of the same length: the name was chosen by it alone.)
        ['Aveline', 'Bertram', 'Corwyna'].forEach((n, i) => (allC()[i].name = n));
        for (let i = 0; i < 5; i++)
          runResult(
            true,
            allC().map(c => ({ ...c, hp: 9 })),
            1,
          );
        return allC().map(c => c.eq.main.saga.title);
      });
      eq(new Set(titles).size, 3, 'different names: ' + titles);
    }),

  'a widowed champion grieves for their spouse, and a break nobody died in says so': () =>
    withGame(town('month-words'), async game => {
      await game.found(2);
      const said = await game.evaluate(() => {
        const [a, b, c] = allC();
        relAdd(a.name, b.name, 100);
        relAdd(a.name, c.name, 100);
        S.life = {};
        Object.assign(resident(a), { partner: b.name, married: true });
        Object.assign(resident(b), { partner: a.name, married: true });
        const grief = griefFor(a.name, 1).flat().join(' ');
        S.pop = 1; // (the last resident is never killed)
        return [
          grief.includes('their spouse ' + a.name),
          grief.includes('their best friend ' + a.name),
          breakDamage(1).split('.')[0],
        ];
      });
      eq(said, [true, true, 'No residents were killed'], 'the words');
    }),
};
