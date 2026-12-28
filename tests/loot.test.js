// Crystals on the ground: to be seen where a monster fell, gathered by whoever walks by.
const { withPage, newGame, frames, eq, ok } = require('./lib');

const crystals = Object.fromEntries(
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
        await page.waitForFunction(() => window.words.includes('75 crystals'));
        // Not part of the save.
        ok(
          !(await page.evaluate(() => JSON.stringify(packTrip(R)).includes('"loot"'))),
          'not saved',
        );
        // Nobody near: they lie there. Someone comes: they gather them, and nothing is paid twice.
        await page.evaluate(() => (R.t += 3));
        await frames(page, 5);
        eq(await page.evaluate(() => R.loot.length), 1, 'still there');
        await page.evaluate(() => Object.assign(R.lead, { x: R.loot[0].x + 20, y: R.loot[0].y }));
        await page.waitForFunction(() => R.loot[0]?.by === R.lead);
        await page.evaluate(() => (R.t += 1));
        await page.waitForFunction(() => !R.loot.length);
        eq(
          await page.evaluate(() => [R.mist.crystals, R.txt.some(t => t.s === '+75 ◆')]),
          [75, true],
          'gathered once',
        );
      }),
  ]),
);
module.exports = {
  ...crystals,
  '3D: crystals or a shielded champion far behind never paint the whole screen': () =>
    withPage({ viewport: { width: 844, height: 390 }, seed: 'loot' }, async page => {
      await newGame(page, 4);
      const most = await page.evaluate(async () => {
        startDungeon(1);
        await new Promise(r => {
          const wait = () => (window.D3?.figs.size ? r(0) : requestAnimationFrame(wait));
          wait();
        });
        R.speed = 0;
        R.gobs = [];
        R.units.forEach(u => Object.assign(u, { x: 450, y: 1200 }));
        await new Promise(r => setTimeout(r, 1500)); // (the camera follows)
        const L = R.lead,
          back = R.units.find(u => u !== L),
          g = ctx2d(byId('rcv')),
          ring = g.ellipse,
          arc = g.arc,
          /** @type {number[]} */ wide = [];
        R.fog?.vis.fill(1);
        R.fog?.seen.fill(1);
        g.ellipse = function (x, y, rx, ...rest) {
          wide.push(rx);
          return ring.call(this, x, y, rx, ...rest);
        };
        g.arc = function (x, y, r, ...rest) {
          wide.push(r);
          return arc.call(this, x, y, r, ...rest);
        };
        back.bubT = 9;
        const heap = away => {
          wide.length = 0;
          R.loot = [{ x: L.x, y: L.y + away, at: R.t - 0.5, by: null, gone: 0, n: 75 }];
          back.y = L.y;
          d3Overlay(844, 390);
          return Math.max(0, ...wide);
        };
        const bubble = away => {
          wide.length = 0;
          R.loot = [];
          back.y = L.y + away;
          d3Overlay(844, 390);
          return Math.max(0, ...wide);
        };
        const most = one => {
          let far = 0;
          for (let away = 100; away < 900; away += 2) far = Math.max(far, one(away));
          return far;
        };
        return { near: heap(0), heap: most(heap), bubble: most(bubble) };
      });
      ok(most.near > 5, 'one beside the leader is drawn');
      ok(most.heap < 100, `no heap grows without end: ${most.heap}`);
      ok(most.bubble < 100, `no bubble grows without end: ${most.bubble}`);
    }),
  'a goblin knight’s shield is named where he fell until a champion comes near': () =>
    withPage({ viewport: { width: 844, height: 390 }, seed: 'loot' }, async page => {
      await newGame(page, 4);
      await page.evaluate(() => {
        MONSTER.goblin_knight.loot[0].p = 1;
        startDungeon(1);
        R.speed = 0;
        window.words = [];
        const g = ctx2d(byId('rcv')),
          write = g.fillText;
        g.fillText = function (s, ...at) {
          window.words.push(s);
          return write.call(this, s, ...at);
        };
        const m = R.gobs.find(g => !g.boss),
          L = R.lead;
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        R.units.forEach(u => Object.assign(u, { x: L.x, y: L.y }));
        Object.assign(m, { k: 'goblin_knight', x: L.x + 90, y: L.y - 60, hp: 1, spawnAt: 0 });
        raidStep(0.01);
        raidHurtGob(m, 50, L, '');
        window.name = gradeName(R.gear[0]);
      });
      await page.waitForFunction(() => window.words.includes(window.name));
      await page.evaluate(() => {
        R.t += 3;
        Object.assign(R.lead, { x: R.loot[0].x + 20, y: R.loot[0].y });
      });
      await page.waitForFunction(() => R.loot[0]?.by === R.lead);
      eq(await page.evaluate(() => R.gear.length), 1, 'the party’s once, however it is picked up');
    }),
};
