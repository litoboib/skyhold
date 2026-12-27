// Writes down the fight with the Granary Troll, the mini boss of dungeon level 1 (the goblin town), from today's game,
// for the Godot battle view to show (godot/assets/made/trial/troll.json, never committed):
//   node tools/godot-check/scenes/troll.js [pictures' folder]
// With a folder, it also saves how today's game draws each of his moves, to compare.
const { fightPage, keep, run } = require('./writer.js'),
  [pictures] = process.argv.slice(2);
run(async () => {
  const page = await fightPage();
  await page.waitForFunction(() => Object.keys(PACKS).every(n => T3.rigs[n]));
  const got = await page.evaluate(pictures => {
    const EVERY = 4,
      STEP = 1 / 60,
      troll = R.gobs.find(g => g.mini);
    // (Before the record begins: they stand near him, and everyone lasts. A goblin and an archer stand by, the rest are gone.)
    const near = ['goblin', 'goblin-archer'].map(
      pack =>
        R.gobs
          .filter(g => MONSTER[g.k]?.look?.pack === pack)
          .sort((a, b) => rdist(a, troll) - rdist(b, troll))[0],
    );
    R.gobs = [troll, ...near];
    near.forEach((g, i) => Object.assign(g, { x: troll.x + (i ? 45 : -45), y: troll.y + 25 }));
    for (const g of near) g.hp = g.max *= 40;
    R.units.forEach((u, i) => {
      Object.assign(u, { x: troll.x - 30 + i * 30, y: troll.y + [90, 130, 170][i] });
      u.hp = u.max *= 12;
    });
    troll.hp = troll.max *= 12;
    const book = writeDown(),
      heard = [],
      frames = [],
      shots = [],
      seen = {};
    on('fx', (...a) => heard.push(a.map(book.flat)));
    on('loot', (...a) => heard.push(['loot', ...a.map(book.flat)]));
    for (let i = 0; i < 50 * 60 && !R.over; i++) {
      if (i === 14 * 60) troll.hp = Math.min(troll.hp, troll.max * 0.45); // (he charges below half)
      if (i === 40 * 60) troll.hp = Math.min(troll.hp, 1);
      const L = R.lead || R.units[0];
      if (i % 20 === 0 && !L.dead && !troll.dead) L.order = { k: 'attack', g: troll };
      raidStep(STEP);
      if (i % EVERY) continue;
      const lists = [R.units, R.gobs, R.clones, R.fx, R.txt, R.laid, R.map.camps];
      frames.push([book.now([R, R.fog, ...lists.flat()]), heard.splice(0)]);
      if (!pictures) continue;
      photo(EVERY * STEP);
      // One picture of each thing he does, a while after it begins.
      const does = troll.dead
        ? 'dead'
        : troll.windup
          ? troll.act
          : troll.charge
            ? 'run'
            : troll.aim
              ? 'aim'
              : troll.daze > 0
                ? 'daze ' + troll.act
                : '';
      if (!does) continue;
      seen[does] = (seen[does] || 0) + 1;
      if (
        seen[does] === { sack: 17, dead: 30, run: 4 }[does] ||
        (seen[does] === 12 && !['sack', 'dead', 'run'].includes(does))
      )
        shots.push([frames.length - 1, ...photo(0, true), does]);
    }
    return {
      did: shots.map(s => [s[0], s.pop()]),
      root: book.root,
      whole: book.whole,
      all: book.count(),
      frames,
      shots,
      every: EVERY * STEP,
    };
  }, !!pictures);
  console.log(JSON.stringify(got.did));
  delete got.did;
  keep('troll', got, pictures);
});
