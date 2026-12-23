// The scenes that speed is measured in (dungeon scenes stay on level 1, the owner's rule): scripts/perf.js times them, and tests/budget.test.js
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
  'town map': async page => {
    await town(page);
    await page.evaluate(() => {
      SET.town = 'map';
      draw();
    });
  },
  'goblin town battle in 3D': async page => {
    await newGame(page, 4);
    await page.evaluate(() => {
      UI.busy = false;
      fight(1);
    });
    await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
  },
  // A trip into the Mist, a pack of wolves beside the party.
  'Mist trip in 3D': async page => {
    await newGame(page, 4);
    await page.evaluate(() => {
      UI.busy = false;
      S.res.food = S.res.wood = 60;
      S.manaCrystals = 1000;
      fight(1, { kits: 2, lantern: true });
      R.speed = 0;
      const [u] = R.units;
      R.gobs.slice(0, 6).forEach((g, i) => {
        Object.assign(g, { k: 'rime_wolf', x: u.x - 100 + i * 40, y: u.y - 110, spawnAt: 0 });
      });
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
