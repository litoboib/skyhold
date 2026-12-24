// Crystals on the ground: to be seen where a monster fell, gathered by whoever walks by.
const { withPage, newGame, eq, ok } = require('./lib');

module.exports = Object.fromEntries(
  [true, false].map(flat => [
    `${flat ? 'the flat view' : '3D'}: a monster's crystals lie where it fell until a champion comes near`,
    () =>
      withPage({ viewport: { width: 844, height: 390 }, seed: 'loot' }, async page => {
        await newGame(page, 4);
        await page.evaluate(flat => {
          if (flat) SET.t3d = false;
          S.res.food = 60;
          startDungeon(1, { fed: 7 });
          R.speed = 0;
          // What is written on the battle's canvas.
          window.words = [];
          const g = ctx2d(byId('rcv')),
            write = g.fillText;
          g.fillText = function (s, ...at) {
            if (at.every(Number.isFinite)) window.words.push(s);
            return write.call(this, s, ...at);
          };
          const m = R.gobs.find(g => !g.boss),
            L = R.lead;
          R.gobs.forEach(g => g !== m && (g.spawnAt = Infinity));
          Object.assign(m, { x: L.x - 90, y: L.y - 60, crystals: 75, hp: 1 });
          // (The others stand with the leader: whoever is nearest would gather them.)
          R.units.forEach(u => Object.assign(u, { x: L.x, y: L.y }));
          raidStep(0.01);
          const had = R.mist.crystals;
          raidHurtGob(m, 50, L, '');
          window.gain = R.mist.crystals - had;
        }, flat);
        eq(
          await page.evaluate(() => [window.gain, R.loot.length]),
          [75, 1],
          'counted, and on view',
        );
        await page.waitForFunction(() => window.words.includes('75 crystals'), null, {
          timeout: 30000,
        });
        // Not part of the save.
        ok(
          !(await page.evaluate(() => JSON.stringify(packTrip(R)).includes('"loot"'))),
          'not saved',
        );
        // Nobody near: they lie there. Someone comes: they gather them, and nothing is paid twice.
        await page.evaluate(() => (R.t += 3));
        await page.waitForTimeout(200);
        eq(await page.evaluate(() => R.loot.length), 1, 'still there');
        await page.evaluate(() => Object.assign(R.lead, { x: R.loot[0].x + 20, y: R.loot[0].y }));
        await page.waitForFunction(() => R.loot[0]?.by === R.lead, null, { timeout: 30000 });
        await page.evaluate(() => (R.t += 1));
        await page.waitForFunction(() => !R.loot.length, null, { timeout: 30000 });
        eq(
          await page.evaluate(() => [R.mist.crystals, R.txt.some(t => t.s === '+75 ◆')]),
          [75, true],
          'gathered once',
        );
      }),
  ]),
);
