// Writes down a minute of people going about Stonebridge, from today's game, for the Godot town to show
// until its own rules are there (godot/assets/made/trial/folk.json, never committed):
//   node tools/godot-check/scenes/townfolk.js
// Each entry: who they are, and five times a second where they stand and what they do.
const fs = require('fs'),
  path = require('path'),
  ROOT = path.join(__dirname, '../../..'),
  lib = require(path.join(ROOT, 'tests/lib.js'));
(async () => {
  const page = await lib.open({ viewport: { width: 844, height: 390 }, touch: true, seed: 11 });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  const got = await page.evaluate(() => {
    cancelAnimationFrame(TW.raf);
    const roles = [
        'tank',
        'healer',
        'damage',
        'damage',
        'enhancer',
        'sabotager',
        'damage',
        'healer',
        'damage',
        'tank',
      ],
      classes = ['', '', 'Mage', 'Archer', '', '', 'Necromancer', '', 'Brawler', ''],
      gear = {
        tank: {
          main: { b: 'sword' },
          off: { k: 'shield' },
          chest: { b: 'chain_shirt', wt: 'heavy' },
        },
        healer: { main: { b: 'mace' } },
        Mage: { main: { b: 'staff' } },
        Archer: { main: { b: 'longbow' } },
        enhancer: { main: { b: 'wand' } },
        sabotager: { main: { b: 'dagger' }, off: { b: 'dagger' } },
        Necromancer: { main: { b: 'staff' } },
        Brawler: { main: { b: 'knuckles' } },
      },
      names = 'Aldric Brenna Corvin Dara Edda Fenn Gorm Hilde Ivor Jorun'.split(' '),
      you = TW.you;
    setWorld(Date.UTC(2026, 5, 12, 10));
    TW.phase = 'day';
    TW.men = [you];
    names.forEach((name, i) => {
      const at = [
          [3, 9],
          [-5, 8],
          [7, 5],
          [-8, -4],
          [1, -8],
          [10, -3],
          [-3, 14],
          [12, 9],
          [-11, 7],
          [5, 15],
        ][i],
        c = {
          name,
          role: roles[i],
          cls: classes[i],
          star: 1,
          eq: gear[classes[i]] || gear[roles[i]],
          inv: [],
        };
      TW.men.push({ c, x: at[0], z: at[1], r: 'wander', work: null, path: [], wait: 0.3 * i });
    });
    const people = TW.men
        .slice(1)
        .map(m => ({ id: m.c.name, c: { ...m.c, model: rigOf(m.c) || null }, steps: [] })),
      steps = 60 * 30;
    for (let i = 0; i < steps; i++) {
      folkStep(1 / 30);
      if (i % 6 === 0)
        TW.men
          .slice(1)
          .forEach((m, k) =>
            people[k].steps.push([
              +m.x.toFixed(2),
              +m.z.toFixed(2),
              +!!m.mv,
              m.pose || '',
              m.face || 0,
              m.duty || '',
            ]),
          );
    }
    return { every: 0.2, people };
  });
  const to = path.join(ROOT, 'godot/assets/made/trial/folk.json');
  fs.writeFileSync(to, JSON.stringify(got));
  console.log(
    got.people
      .map(
        p =>
          `${p.id} ${p.c.model || 'usual'} ${p.steps.filter(s => s[2]).length}/${p.steps.length} walking`,
      )
      .join('\n'),
  );
  console.log((fs.statSync(to).size / 1e3).toFixed(0) + ' KB');
  await lib.closeBrowser();
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
