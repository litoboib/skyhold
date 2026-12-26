// Writes down a fight on dungeon level 1 (the goblin town) from today's game, for the Godot battle view to
// show until its own rules are there (godot/assets/made/battle/fight.json, never committed):
//   node tools/godot-check/scenes/battle.js [pictures' folder]
// With a folder, it also saves how today's game draws a few of those moments, to compare.
//
// The file: first everything of the battle, then, 15 times a second, what has changed, and the signals ("fx",
// "loot") the rules sent since (writer.js says how).
const { fightPage, keep, run } = require('./writer.js'),
  [pictures] = process.argv.slice(2);
run(async () => {
  const page = await fightPage();
  const got = await page.evaluate(pictures => {
    const book = writeDown(),
      heard = [],
      frames = [],
      shots = [],
      EVERY = 4,
      STEP = 1 / 60;
    on('fx', (...a) => heard.push(a.map(book.flat)));
    on('loot', (...a) => heard.push(['loot', ...a.map(book.flat)]));
    // It is only for show: everyone lasts until its end, stays in the picture, and always has a skill to use.
    for (const u of R.units) u.hp = u.max *= 6;
    RAID.healerBack = 85;
    RAID.rangedBack = 70;
    for (let i = 0; i < 45 * 60; i++) {
      const L = R.lead || R.units[0];
      if (i % 20 === 0 && !L.dead) {
        const near = R.gobs.filter(g => !g.dead).sort((a, b) => rdist(a, L) - rdist(b, L))[0];
        // (and goes back for whoever stayed behind)
        const far = R.units.filter(u => !u.dead).sort((a, b) => rdist(b, L) - rdist(a, L))[0];
        if (rdist(far, L) > 140) L.order = { k: 'move', x: far.x, y: far.y };
        else if (near) L.order = { k: 'attack', g: near };
      }
      if (i % 150 === 60)
        for (const u of R.units) {
          u.hcd = {};
          u.scd = u.hgcd = 0;
          u.mp = u.mmax;
          const first = ['m:Fireball', 'c:sweep', i % 600 === 60 ? 'b:bubble' : 'h:mend'],
            known = raidAbilities(u).sort((a, b) => first.includes(b.id) - first.includes(a.id));
          for (const a of known) if (!raidCast(u, a.id)) break;
        }
      raidStep(STEP);
      if (i % EVERY) continue;
      const lists = [R.units, R.gobs, R.clones, R.fx, R.txt, R.laid, R.map.camps];
      frames.push([book.now([R, R.fog, ...lists.flat()]), heard.splice(0)]);
      if (!pictures) continue;
      const n = frames.length - 1,
        kept = [20, 90, 150, 220, 300, 420, 560].includes(n);
      photo(EVERY * STEP);
      // (the camera has come to rest)
      if (kept) shots.push([n, ...photo(0, true)]);
    }
    return {
      root: book.root,
      whole: book.whole,
      all: book.count(),
      frames,
      shots,
      every: EVERY * STEP,
    };
  }, !!pictures);
  keep('fight', got, pictures);
});
