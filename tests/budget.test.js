// Speed and size limits. Each limit leaves room to grow; going past one means something got much
// bigger or slower, so look at what changed before raising it. GitHub's machines are slower than
// a computer at home, so time limits there are twice as long (CI is set there).
const { execFileSync } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const { open, newGame, wait3d, ok, ROOT } = require('./lib');

const KB = 1024,
  SLOW = process.env.CI ? 2 : 1,
  LIMIT = {
    // The whole game in one file (dist/skyhold.html).
    file: 2800 * KB,
    // three.js, cut down to the parts the game uses (scripts/vendor3d.js).
    three: 650 * KB,
    // The packed 3D art (js/assets3d.js).
    art: 1100 * KB,
    // From opening the page until the lobby can be used.
    ready: 1500 * SLOW,
    // From walking into town until the 3D town is drawn.
    town3d: 4000 * SLOW,
  };
const size = f => fs.statSync(path.join(ROOT, f)).size,
  kb = n => Math.round(n / KB) + ' KB';

module.exports = {
  'the game files stay within their sizes': () => {
    execFileSync('node', [path.join(ROOT, 'scripts/build.js')], { stdio: 'ignore' });
    for (const [k, f] of [
      ['file', 'dist/skyhold.html'],
      ['three', 'vendor/three.min.js'],
      ['art', 'js/assets3d.js'],
    ])
      ok(size(f) <= LIMIT[k], `${f} is ${kb(size(f))}, over its limit of ${kb(LIMIT[k])}`);
  },
  'the game starts and shows the 3D town in time': async () => {
    const page = await open();
    try {
      const ready = await page.evaluate(
        () => performance.getEntriesByType('navigation')[0].loadEventEnd,
      );
      ok(
        ready <= LIMIT.ready,
        `the page took ${Math.round(ready)} ms to be ready, limit ${LIMIT.ready}`,
      );
      await newGame(page);
      const t0 = Date.now();
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await wait3d(page);
      const took = Date.now() - t0;
      ok(took <= LIMIT.town3d, `the 3D town took ${took} ms, limit ${LIMIT.town3d}`);
    } finally {
      await page.done();
    }
  },
};
