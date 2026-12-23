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
      // Nobody buys a champion: the screen shows the portal filling and what it waits for.
      const look = () => page.textContent('#recruitv');
      ok((await look()).includes('0 of 5250 crystals'), 'the portal holds nothing yet');
      eq(await page.locator('#recruitv [data-act]').count(), 0, 'no button calls a champion');
      await page.evaluate(() => {
        townGain(2000);
        draw();
      });
      ok((await look()).includes('Waiting for 4250 more crystals'), 'half of 2,000 filled it');
      const [before, after] = await page.evaluate(() => {
        const n = allC().length;
        townGain(10000);
        draw();
        const full = document.getElementById('recruitv').textContent;
        S.lodge.lv = 2; // (its five beds were all taken)
        setWorld(worldNow() + 36e5);
        hapTick();
        draw();
        return [[n, full.includes('no free bed')], [allC().length]];
      });
      eq([before, after], [[7, true], [8]], 'full, it waits for a bed; then someone comes');
      ok((await look()).includes('750 of 6000 crystals'), 'and the portal fills for the next one');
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
