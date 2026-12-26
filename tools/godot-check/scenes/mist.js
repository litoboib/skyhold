// Writes down parts of a trip into the Mist from today's game, for the Godot battle view to show until its own
// rules are there (godot/assets/made/battle/mist.json, never committed):
//   node tools/godot-check/scenes/mist.js [pictures' folder]
// The party walks and fights in the woods, sleeps there, then does the same on the ice. With a folder, it also saves
// how today's game draws a few of those moments, to compare. The file is as battle.js makes it.
const { fightPage, keep, run } = require('./writer.js'),
  [pictures] = process.argv.slice(2);
run(async () => {
  const page = await fightPage({ region: 'woods', fed: 1, kits: 2 });
  const got = await page.evaluate(async pictures => {
    const book = writeDown(),
      heard = [],
      frames = [],
      shots = [],
      EVERY = 4,
      STEP = 1 / 60,
      m = R.mist;
    on('fx', (...a) => heard.push(a.map(book.flat)));
    on('loot', (...a) => heard.push(['loot', ...a.map(book.flat)]));
    // No ambush tonight, and everyone strong enough to see the end.
    for (const u of R.units) u.hp = u.max *= 20;
    m.kits = 2;
    /** Puts the party down below the first heap of supplies of one side. */
    const drop = frost => {
      const at = R.map.chests
        .filter(c => c.x >= R.map.divide === frost)
        .sort((a, b) => b.y - a.y)[0];
      R.units.forEach((u, i) => Object.assign(u, { x: at.x - 30 + i * 30, y: at.y + 170 }));
    };
    const play = async (seconds, each) => {
      for (let i = 0; i < seconds * 60; i++) {
        m.hunt = m.rollAt = 1e9;
        if (i % 20 === 0) each?.();
        raidStep(STEP);
        if (i % EVERY) continue;
        const lists = [R.units, R.gobs, R.clones, R.fx, R.txt, R.laid, R.map.camps, R.map.chests];
        frames.push([book.now([R, R.fog, m, ...lists.flat()]), heard.splice(0)]);
        if (!pictures) continue;
        const n = frames.length - 1,
          kept = i === EVERY * 30 || i === EVERY * 75;
        photo(EVERY * STEP);
        if (!kept) continue;
        // (what is drawn for the first time loads its skin; the camera comes to rest)
        await new Promise(done => setTimeout(done, 300));
        shots.push([n, ...photo(0, true)]);
      }
    };
    for (const frost of [false, true]) {
      drop(frost);
      await play(12, () => {
        const L = R.lead || R.units[0],
          near = R.gobs.filter(g => !g.dead).sort((a, b) => rdist(a, L) - rdist(b, L))[0];
        if (rdist(near, L) < 420) L.order = { k: 'attack', g: near };
      });
      // Everyone near is beaten: the camp goes up.
      for (const g of R.gobs) g.aggro = false;
      for (const g of R.gobs)
        if (rdist(g, R.lead || R.units[0]) < 700) Object.assign(g, { dead: true, hp: 0 });
      for (const u of R.units) Object.assign(u, { order: null, cast: null, dash: null, ails: [] });
      m.sleepUntil = 0;
      m.camp = null;
      raidCamp();
      if (!m.sleepUntil) throw new Error('They do not sleep: ' + R.msg);
      await play(6);
      // (morning)
      m.sleepUntil = 0;
      m.camp = null;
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
  keep('mist', got, pictures);
});
