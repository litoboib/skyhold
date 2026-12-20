// Starting a game: the hero, the first summons and their starting weapons.
const { withPage, newGame, ok, eq } = require('./lib');

module.exports = {
  'the start screen loads': () =>
    withPage(async page => {
      ok(await page.isVisible('text=Town'), 'no Town button');
    }),
  "the lobby's menu bar opens Champions, Party, Inventory and Recruit": () =>
    withPage(async page => {
      await newGame(page);
      const open = async (/** @type {string} */ go) => {
        await page.evaluate(() => {
          UI.view = 'lobby';
          draw();
        });
        await page.click(`.lnav [data-go="${go}"]`);
      };
      await open('units');
      ok(await page.isVisible('#units'), 'Champions opens the champions screen');
      eq(
        await page.locator('#units .ccard').count(),
        await page.evaluate(() => allUnits().length),
        'a card for every champion',
      );
      // Once the 3D art has loaded, each card shows the champion's figure.
      await page.waitForSelector('#units .ccard img.fig', { timeout: 30000 });
      const who = await page.evaluate(() => allUnits()[1].c.name);
      await page.click('#units .ccard[data-u="1"]');
      ok(
        (await page.isVisible('#units .chero .cfig')) &&
          (await page.textContent('#units .cname')).includes(who),
        'a card opens that champion: figure on the left, name and status on the right',
      );
      await page.waitForSelector('#units .cfig canvas', { timeout: 10000 });
      await page.click('#units [data-ugrid]');
      ok(await page.isVisible('#units .cgrid'), 'back goes to the cards');
      await open('party');
      ok(await page.isVisible('#partyv .ccard'), 'Party shows champion cards');
      const name = await page.evaluate(() => allUnits()[2].c.name);
      await page.click('#partyv [data-pu="2"]');
      ok(
        (await page.isVisible('#units')) &&
          (await page.textContent('#units .dt h2')).includes(name),
        'a party card opens that champion',
      );
      await page.evaluate(() => {
        // A ring: anyone may wear one (a random drop could be a weapon their class cannot use).
        S.stash = [{ k: 'ring', p: 3, n: 'Plain Ring' }];
        save();
      });
      await open('inv');
      ok(await page.isVisible('#stashv .doll .dfig'), 'Inventory shows the paper doll');
      eq(await page.locator('#stashv .doll [data-q]').count(), 14, 'every slot around the figure');
      // Pick the third champion, open the stash, give them the piece, then equip it.
      await page.click('#stashv [data-dp="2"]');
      await page.click('#stashv [data-db="stash"]');
      const piece = await page.evaluate(() => S.stash[0].n);
      await page.click('#stashv [data-h="0"]');
      ok(
        (await page.textContent('#stashv')).includes(piece),
        'Inventory shows a piece when tapped',
      );
      await page.click('#stashv #gv');
      await page.click('#stashv [data-db="bag"]');
      const at = await page.evaluate(
        n => allUnits()[2].c.inv.findIndex(x => x && x.n === n),
        piece,
      );
      ok(at >= 0, 'the piece went into their bag');
      await page.click(`#stashv [data-v="${at}"]`);
      await page.click('#stashv #eq');
      ok(
        await page.evaluate(
          n => Object.values(allUnits()[2].c.eq).some(x => x && x.n === n),
          piece,
        ),
        'and they wear it',
      );
      await open('recruit');
      const before = await page.evaluate(() => (S.bench || []).length);
      await page.click('#recruitv [data-act="summon1"]');
      eq(await page.evaluate(() => (S.bench || []).length), before + 1, 'Recruit summons');
    }),
  'founding a town makes a hero and a party': () =>
    withPage(async page => {
      await newGame(page, 0);
      const r = await page.evaluate(() => [
        S.champs.length,
        S.champs[0].hero,
        S.walker === S.champs[0].name,
      ]);
      eq(r, [3, true, true], 'hero and party'); // PARTY_MAX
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
  'every new champion is summoned wearing basic clothes': () =>
    withPage(async page => {
      await newGame(page, 10);
      const r = await page.evaluate(() => {
        const rec = newRecruit(),
          bad = [...allC(), rec]
            .filter(c => !STARTER_CLOTHES.every(([slot, b]) => c.eq[slot] && c.eq[slot].b === b))
            .map(c => c.name);
        // What the five pieces give together.
        const sum = { hp: 0, def: 0, atk: 0 };
        for (const [slot] of STARTER_CLOTHES)
          for (const [s, v] of Object.entries(itemStats(rec.eq[slot]))) sum[s] += v;
        return { bad, sum, drops: Array.from({ length: 400 }, () => newItem(5).b) };
      });
      eq(r.bad, [], 'everyone wears the starter clothes');
      eq(r.sum, { hp: 5, def: 1, atk: 0 }, 'very little defense');
      ok(!r.drops.some(b => /^(cloth_shirt|cloth_pants|basic_)/.test(b || '')), 'they never drop');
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
          startDungeon(1);
          return JSON.stringify([
            allC().map(c => [c.name, c.role, c.cls, c.star, c.col]),
            R.gobs.map(o => [o.k, Math.round(o.x), Math.round(o.y)]),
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
