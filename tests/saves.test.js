// Saves: older saves are upgraded, unreadable ones are kept aside, and a save made by a newer
// version of the game is never overwritten. Real saves from older versions (tests/saves/) load.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, reloadWith, ok, eq, started } = require('./lib');

module.exports = {
  'a save from before versions loads and is upgraded': () =>
    withPage(async page => {
      await newGame(page);
      const before = await page.evaluate(() => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        delete s.v;
        s.res.gold = 100; // (the town's money in those days)
        return { raw: JSON.stringify(s), n: s.champs.length };
      });
      await reloadWith(page, before.raw);
      const r = await page.evaluate(() => [S.v === SAVE_V, S.champs.length, saveProblem]);
      eq(r, [true, before.n, null], 'upgraded save');
      ok(await page.locator('#lnote').isHidden(), 'no notice for a good save');
    }),
  'an unreadable save is kept aside, not overwritten': () =>
    withPage(async page => {
      await reloadWith(page, '{"champs": [broken');
      const r = await page.evaluate(() => [saveProblem, localStorage.getItem('skyhold-broken')]);
      eq(r, ['broken', '{"champs": [broken'], 'broken save kept');
      ok(await page.locator('#lnote').isVisible(), 'the player is told');
    }),
  'a save from a newer version is never overwritten': () =>
    withPage(async page => {
      await newGame(page);
      const raw = await page.evaluate(() => {
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.v = SAVE_V + 5;
        return JSON.stringify(s);
      });
      await reloadWith(page, raw);
      const after = await page.evaluate(() => {
        S.res.wood += 100;
        save();
        return [saveProblem, localStorage.getItem('skyhold')];
      });
      eq(after, ['newer', raw], 'newer save untouched');
      ok(await page.locator('#lnote').isVisible(), 'the player is told');
    }),
  'a damaged save comes back as it last loaded': () =>
    withPage(async page => {
      await newGame(page);
      // Open the game once with a good save (a hidden copy is kept), then damage it.
      const n = await page.evaluate(() => {
        save();
        return S.champs.length;
      });
      await page.reload();
      await started(page);
      await reloadWith(page, '{"champs": [dam');
      const r = await page.evaluate(() => [
        saveProblem,
        S.champs.length,
        localStorage.getItem('skyhold-broken'),
      ]);
      eq(r, ['restored', n, '{"champs": [dam'], 'restored save');
      ok(await page.locator('#lnote').isVisible(), 'the player is told');
    }),
};
// Real saves made by older versions of the game (tests/saves/, named by the date and commit
// that made them) still load: nobody is lost, nothing is given or taken (gold becomes
// crystals, five for every two), every screen opens. Each save is a case of its own.
const PARTY_MAX_NOW = 3; // PARTY_MAX in js/champions.js
const DIR = path.join(__dirname, 'saves'),
  OLD = fs.readdirSync(DIR).filter(f => f.endsWith('.json'));
for (const f of OLD)
  module.exports['a save made by an older version of the game still loads: ' + f] = async () => {
    const raw = fs.readFileSync(path.join(DIR, f), 'utf8'),
      old = JSON.parse(raw),
      names = s => [...s.champs, ...(s.bench || [])].map(c => c.name).sort(),
      // Starter clothes: base ids, as STARTER_CLOTHES (js/gear.js) lists them.
      clothes = new Set([
        'cloth_shirt',
        'cloth_pants',
        'basic_shoes',
        'basic_gloves',
        'basic_belt',
      ]),
      // Champions already dressed in the old save (saves made since starter clothes were).
      wore = [...old.champs, ...(old.bench || [])]
        .filter(c => Object.values(c.eq || {}).some(it => it && clothes.has(it.b)))
        .map(c => c.name);
    // The clock is set to when the save was made: hours that pass while away rightly bring
    // food and wages, and that is not what this checks.
    await withPage({ clock: old.hapT + 60000 }, async page => {
      await reloadWith(page, raw);
      const r = await page.evaluate(
        wore => ({
          v: S.v === SAVE_V,
          problem: saveProblem,
          names: allC()
            .map(c => c.name)
            .sort(),
          res: S.res,
          crystals: [S.manaCrystals, portal().held],
          unarmed: allC()
            .filter(c => !(c.eq && c.eq.main))
            .map(c => c.name),
          dressed: allC()
            .filter(c => !wore.includes(c.name))
            .filter(c =>
              Object.values(c.eq || {}).some(
                it => it && STARTER_CLOTHES.some(([, b]) => b === it.b),
              ),
            )
            .map(c => c.name),
          party: S.champs.length,
          known: allC()
            .filter(c => SKILLS[c.role])
            .map(c => [c.name, c.sskills, c.skill]),
        }),
        wore,
      );
      eq([r.v, r.problem], [true, null], f + ': upgraded to this version');
      eq(r.names, names(old), f + ': the same champions');
      // (An enhancer or a sabotager keeps the skills they had, one in the older saves, and is given no other.)
      const had = [...old.champs, ...(old.bench || [])].filter(c => c.skill || c.sskills);
      eq(
        r.known.sort(),
        had.map(c => [c.name, c.sskills || [c.skill], undefined]).sort(),
        f + ': their skill',
      );
      const { gold, ...goods } = old.res;
      for (const [k, n] of Object.entries(goods)) eq(r.res[k], n, f + ': ' + k + ' unchanged');
      if (gold !== undefined) {
        eq(r.crystals, [Math.floor(gold * 2.5), 0], f + ': two gold became five crystals');
        eq('gold' in r.res, false, f + ': no gold left');
      }
      eq(r.unarmed, [], f + ': everyone holds a weapon');
      eq(r.dressed, [], f + ': nobody is given starter clothes for free');
      ok(r.party <= PARTY_MAX_NOW, f + ": the party fits today's limit");
      // Every tab of the town draws from this save without an error.
      await page.click('#town');
      for (const tab of ['town', 'units', 'work', 'lodge', 'def', 'wild', 'store', 'synth'])
        await page.evaluate(tab => {
          UI.tab = tab;
          draw();
        }, tab);
      await page.waitForTimeout(100);
    }).catch(e => {
      throw new Error(f + ': ' + e.message);
    });
  };
