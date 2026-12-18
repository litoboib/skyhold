// Starting a game: the hero, the first summons and their starting weapons.
const { withPage, newGame, ok, eq } = require('./lib');

module.exports = {
  'the start screen loads': () =>
    withPage(async page => {
      ok(await page.isVisible('text=Town'), 'no Town button');
    }),
  'founding a town makes a hero and a party': () =>
    withPage(async page => {
      await newGame(page, 0);
      const r = await page.evaluate(() => [
        S.champs.length,
        S.champs[0].hero,
        S.walker === S.champs[0].name,
      ]);
      eq(r, [5, true, true], 'hero and party');
    }),
  'every champion starts with a worn weapon for their class': () =>
    withPage(async page => {
      await newGame(page, 10);
      const bad = await page.evaluate(() => {
        const rec = newRecruit();
        return [...allC(), rec]
          .filter(
            c =>
              !(
                c.eq.main &&
                /^Worn /.test(c.eq.main.n) &&
                c.eq.main.p === STARTER_P &&
                canUse(c, c.eq.main.k)
              ),
          )
          .map(c => c.name + ' ' + (c.cls || c.role));
      });
      ok(!bad.length, 'no proper starting weapon: ' + bad.join(', '));
    }),
  'older champions with empty hands get one weapon, once': () =>
    withPage(async page => {
      const r = await page.evaluate(() => {
        const old = {
          name: 'O',
          role: 'damage',
          cls: 'Archer',
          star: 1,
          tier: 1,
          v: 1,
          inv: Array(10).fill(null),
          eq: {},
        };
        const armed = {
          name: 'A',
          role: 'tank',
          star: 1,
          tier: 1,
          v: 1,
          inv: Array(10).fill(null),
          eq: { main: { k: 'weapon2h', p: 9, n: 'G' } },
        };
        ensureInv(old);
        ensureInv(armed);
        delete old.eq.main;
        ensureInv(old);
        return [armed.eq.main.n, !!old.sw, old.eq.main];
      });
      eq(r, ['G', true, null], 'kept own weapon, no second starter');
    }),
  // The same seed gives the same summons, hero colour and dungeon map (tests/lib.js open({ seed })).
  'a seed makes the game repeat': async () => {
    const run = seed =>
      withPage({ seed }, async page => {
        await newGame(page);
        run.out = await page.evaluate(() => {
          startDungeon(2);
          return JSON.stringify([
            allC().map(c => [c.name, c.role, c.cls, c.star, c.col]),
            R.map.rooms.map(r => [r.x, r.y, r.w, r.h]),
          ]);
        });
      }).then(() => run.out);
    const a = await run('skyhold'),
      b = await run('skyhold'),
      c = await run('another');
    eq(a, b, 'same seed, same game');
    ok(a !== c, 'another seed gives another game');
  },
};
