// Writes down the fight with a boss of dungeon level 1 (the goblin town), from today's game, for the Godot battle view
// to show (godot/assets/made/trial/<who>.json, never committed):
//   node tools/godot-check/scenes/bosses.js troll|warchief [pictures' folder]
// With a folder, it also saves how today's game draws each of his moves, to compare.
const { fightPage, keep, run } = require('./writer.js'),
  [who, pictures] = process.argv.slice(2),
  // Who stands by him (the rest are gone), and what is done to his health: [at second, no more than this share].
  FIGHTS = {
    troll: { by: ['goblin', 'goblin-archer'], falls: [[14, 0.45], [40, 0]] }, // prettier-ignore
    warchief: {
      by: ['goblin-knight', 'goblin-shaman', 'goblin-powder'],
      falls: [[12, 0.65], [22, 0.32], [40, 0]], // prettier-ignore
    },
  };
if (!FIGHTS[who]) throw new Error('Say who: troll or warchief');
run(async () => {
  const page = await fightPage();
  await page.waitForFunction(() => Object.keys(PACKS).every(n => T3.rigs[n]));
  const got = await page.evaluate(
    ({ who, by, falls, pictures }) => {
      const EVERY = 4,
        STEP = 1 / 60,
        boss = R.gobs.find(g => (who === 'troll' ? g.mini : g.boss && !g.mini));
      // (Before the record begins: they stand near him, and everyone lasts.)
      const near = by.map(
        pack =>
          R.gobs
            .filter(g => MONSTER[g.k]?.look?.pack === pack)
            .sort((a, b) => rdist(a, boss) - rdist(b, boss))[0],
      );
      R.gobs = [boss, ...near];
      near.forEach((g, i) => Object.assign(g, { x: boss.x - 45 + i * 90, y: boss.y + 25 }));
      for (const g of near) g.hp = g.max *= 40;
      R.units.forEach((u, i) => {
        Object.assign(u, { x: boss.x - 30 + i * 30, y: boss.y + [90, 130, 170][i] });
        u.hp = u.max *= 12;
      });
      boss.hp = boss.max *= 12;
      const book = writeDown(),
        heard = [],
        frames = [],
        shots = [],
        seen = {};
      on('fx', (...a) => heard.push(a.map(book.flat)));
      on('loot', (...a) => heard.push(['loot', ...a.map(book.flat)]));
      for (let i = 0; i < 50 * 60 && !R.over; i++) {
        for (const [at, share] of falls)
          if (i === at * 60) boss.hp = Math.min(boss.hp, Math.max(1, boss.max * share));
        const L = R.lead || R.units[0];
        if (i % 20 === 0 && !L.dead && !boss.dead) L.order = { k: 'attack', g: boss };
        raidStep(STEP);
        if (i % EVERY) continue;
        const lists = [R.units, R.gobs, R.clones, R.fx, R.txt, R.laid, R.map.camps];
        frames.push([book.now([R, R.fog, ...lists.flat()]), heard.splice(0)]);
        if (!pictures) continue;
        photo(EVERY * STEP);
        // One picture of each thing he does, a while after it begins.
        const does = boss.dead
          ? 'dead'
          : who === 'warchief' && near.some(g => g.fuse && g.windup)
            ? 'keg'
            : who === 'warchief' && near.some(g => g.cast)
              ? 'chant'
              : boss.cast
                ? 'horn'
                : boss.windup
                  ? boss.act || (boss.windup.half == null ? 'chop' : 'sweep')
                  : boss.charge
                    ? 'run'
                    : boss.aim
                      ? 'aim'
                      : boss.daze > 0
                        ? 'daze ' + boss.act
                        : '';
        if (!does) continue;
        seen[does] = (seen[does] || 0) + 1;
        if (
          seen[does] === { sack: 17, dead: 30, run: 4, horn: 7 }[does] ||
          (seen[does] === 12 && !['sack', 'dead', 'run', 'horn'].includes(does))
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
    },
    { who, ...FIGHTS[who], pictures: !!pictures },
  );
  console.log(JSON.stringify(got.did));
  delete got.did;
  keep(who, got, pictures);
});
