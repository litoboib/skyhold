// The scenes that speed is measured in: scripts/perf.js times them, and tests/budget.test.js
// checks how many draw calls each one takes. Open the page with { seed: 'perf', calm: true }
// so every run builds the same town.
const { newGame, wait3d } = require('./lib');

// A town with a building on every plot and a full reserve.
async function town(page) {
  await newGame(page, 4);
  await page.evaluate(() => {
    const kinds = ['farm', 'smithy', 'apoth', 'watch', 'memorial', 'tower', 'forge', 'workshop'];
    S.plots = kinds.map((k, i) => ({ k, l: 1 + (i % 3), hp: 100 + 40 * (i % 3), w: [] }));
    for (let i = 0; i < 5; i++) summonOne();
    save();
  });
}

const SCENES = {
  'town in 3D': async page => {
    await town(page);
    await page.evaluate(() => {
      SET.town = 'walk';
      draw();
    });
    await wait3d(page);
  },
  'island map (2D)': async page => {
    await town(page);
    await page.evaluate(() => {
      SET.town = 'map';
      draw();
    });
  },
  'dungeon level 3 in 3D': async page => {
    await town(page);
    await page.evaluate(() => {
      UI.busy = false;
      startDungeon(3);
    });
    await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
  },
  'goblin town battle in 3D': async page => {
    await newGame(page, 4);
    await page.evaluate(() => {
      UI.busy = false;
      fight(1);
    });
    await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
  },
  'room in 3D': async page => {
    await town(page);
    await page.evaluate(() => enterRoom(1));
    await page.waitForFunction(() => I3 && T3 && T3.ready, null, { timeout: 60000 });
  },
};
module.exports = { SCENES };
