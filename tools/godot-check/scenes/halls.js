// ONLY FOR LOOKING. Opens a deeper level's stone halls, the town's defense, or level 1's goblin town, in today's game and draws them with
// everyone standing still: nobody fights, no moment of the battle passes and nothing is measured, so that Godot's
// halls can be put beside today's. (Tests, balance and soak runs stay on level 1. The owner allowed this looking on
// 26 December 2026.) Writes godot/assets/made/trial/<place>.json, never committed:
//   node tools/godot-check/scenes/halls.js <pictures' folder> <halls's level, defense or goblins>
const { fightPage, keep, run } = require('./writer.js'),
  [pictures, what] = process.argv.slice(2),
  place = what === 'defense' ? what : what === 'goblins' ? 1 : +what;
if (!place)
  throw new Error('Say which folder the pictures go to, and a level, defense or goblins.');
run(async () => {
  const page = await fightPage(false, place);
  if (place === 1) await page.waitForFunction(() => Object.keys(PACKS).every(n => T3.rigs[n]));
  const got = await page.evaluate(async () => {
    const m = R.map,
      deep = !!m.rooms,
      hall = m.camps?.at(-1),
      homes = goblinHomes(m.houses || []),
      spots = deep
        ? [
            { x: m.start.x, y: m.start.y },
            ...[1, 2, 3]
              .map(i => m.rooms[Math.min(i * 2, m.rooms.length - 1)])
              .map(r => ({
                x: r.x + r.w / 2,
                y: r.y + r.h / 2,
              })),
            ...m.doors.slice(0, 1).map(d => ({ x: d.x + (d.vert ? 50 : 0), y: d.y + 50 })),
          ]
        : R.mode !== 'defense'
          ? [
              // (One of each kind of thing that stands there, seen from the south, and the town hall.)
              ...['ruin', 'tent', 'yard', 'heap'].flatMap(kind => m.houses.filter((h, i) => homes[i].kind === kind).slice(0, 2)).map(h => ({ x: h.x, y: h.y + h.h / 2 + 45 })), // prettier-ignore
              { x: hall.x, y: hall.y - 40 },
            ]
          : [m.hold, { x: m.gate.x, y: m.gate.y - 40 }, { x: m.portal.x, y: m.portal.y + 130 }],
      book = writeDown(),
      shots = [],
      frames = [];
    R.over = false;
    R.gobs = [];
    if (hall) R.fog.t = 0;
    for (const [n, s] of spots.entries()) {
      R.units.forEach((u, i) => Object.assign(u, { x: s.x + (i - 1) * 24, y: s.y + (i % 2) * 14 }));
      if (R.fog) {
        // (the first as they see it, the others with all in sight)
        if (n || hall) {
          R.fog.seen.fill(1);
          R.fog.vis.fill(1);
        }
        R.fog.t = n + 1;
      }
      if (n === spots.length - 1 && deep) m.doors.forEach(d => (d.open = true));
      for (let i = 0; i < 14; i++) photo(0.05);
      await new Promise(done => setTimeout(done, 400));
      frames.push([
        book.now(
          [R, m, R.fog, ...R.units, ...(m.doors || []), ...(m.chests || [])].filter(Boolean),
        ),
        [],
      ]);
      shots.push([n, ...photo(0, true)]);
    }
    return { root: book.root, whole: book.whole, all: book.count(), frames, shots, every: 4 };
  });
  keep(+what ? 'halls' + place : what, got, pictures);
});
