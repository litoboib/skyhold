// Writes down a few seconds in each room of today's game, for Godot's rooms to show until the rules are there
// (godot/assets/made/trial/visits.json, never committed):
//   node tools/godot-check/scenes/rooms.js [pictures' folder]
// With a folder it also saves how today's game draws the first moment of each (room-<which>.png), by day, and some
// by night, with a piece chosen or while building.
const fs = require('fs'),
  path = require('path'),
  { run, writer } = require('./writer.js'),
  lib = require('../../../tests/lib.js'),
  [folder] = process.argv.slice(2);
run(async () => {
  const page = await lib.open({
    viewport: { width: 844, height: 390 },
    touch: true,
    seed: 11,
  });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  await page.waitForFunction(() => Object.keys(T3.rigs).length > 3);
  await page.evaluate(writer);
  const got = await page.evaluate(async pictures => {
    SET.gfx = 'medium';
    gfxApply();
    // The game's own clock, one step at a time.
    let next = null,
      clock = 1000;
    window.requestAnimationFrame = f => ((next = f), 1);
    const STEP = 50,
      step = () => next((clock += STEP)),
      visits = [],
      shots = [],
      like = S.champs[0],
      who = [
        ['Aldric', 'tank', ''],
        ['Brenna', 'healer', ''],
        ['Dara', 'damage', 'Mage'],
        ['Edda', 'enhancer', ''],
      ];
    S.champs = who.map(([name, role, cls]) => ({
      ...structuredClone(like),
      name,
      role,
      cls,
      hero: name === 'Aldric',
      star: 3,
      lv: 12,
    }));
    S.bench = [];
    const names = S.champs.map(c => c.name),
      at = S.plots.length;
    // One of each kind of furniture, for the player's own pieces.
    const spots = [
      [0, 300],
      [40, 300],
      [80, 300],
      [120, 300],
      [240, 300],
      [280, 360],
      [240, 260],
      [0, 340],
      [320, 300],
    ];
    S.decor = {
      lodge: Object.keys(FURNITURE).map((f, i) => ({ f, x: spots[i][0], y: spots[i][1] })),
    };
    const picture = async name => {
      T3.ready = true;
      step();
      await new Promise(done => setTimeout(done, visits.length > 1 ? 150 : 1500));
      for (let i = 0; i < 2; i++) {
        I3.look = null;
        step();
      }
      const both = document.createElement('canvas');
      both.width = 844;
      both.height = 390;
      const x = both.getContext('2d'),
        info = T3.ren.info.render;
      x.drawImage(T3.ren.domElement, 0, 0, 844, 390);
      x.drawImage(byId('icv'), 0, 0, 844, 390);
      shots.push([name, both.toDataURL(), info.calls, info.triangles]);
      T3.ready = false;
    };
    // (The first room is seen twice: its very first picture comes out black.) Last, the lodge while building.
    for (const name of ['forge', ...Object.keys(ROOMS), 'lodge-build']) {
      const k = name.split('-')[0];
      const own = k === 'lodge' || k === 'guard';
      if (!own) S.plots[at] = { k, lv: 1, w: names.slice(1) };
      if (k === 'guard') S.def = { ...S.def, guards: names.slice(1).map(n => ({ n })) };
      T3.ready = false;
      enterRoom(own ? k : at);
      if (name !== k) buildToggle();
      const { bot, right } = inFree(844),
        book = writeDown(IN),
        frames = [];
      visits.push({
        k,
        name,
        free: [56, bot, right],
        root: book.root,
        whole: book.whole,
        frames,
        phase: wxNow().phase,
      });
      for (let i = 0; i < 100; i++) {
        if (i === 40 && name === k) {
          const other = IN.men.find(m => m !== IN.you);
          if (other) inTap(other.x, other.y);
        }
        if (i) step();
        frames.push([book.now([IN, ...IN.men]), []]);
        if (pictures && i === 0) await picture(name);
      }
      visits.at(-1).all = book.count();
      inClose();
      S.plots.length = at;
    }
    visits.shift();
    shots.shift();
    return { visits, shots, every: STEP / 1000 };
  }, !!folder);
  for (const [name, url, calls, tris] of got.shots) {
    fs.writeFileSync(
      path.join(folder, `room-${name}.png`),
      Buffer.from(url.split(',')[1], 'base64'),
    );
    console.log(`${name}: ${calls} draws, ${(tris / 1000).toFixed(1)} thousand triangles`);
  }
  delete got.shots;
  const to = path.join(__dirname, '../../../godot/assets/made/trial/visits.json');
  fs.writeFileSync(to, JSON.stringify(got));
  console.log((fs.statSync(to).size / 1e6).toFixed(1) + ' MB', got.visits.length, 'rooms');
});
