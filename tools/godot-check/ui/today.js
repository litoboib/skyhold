// Pictures of today's game, screen by screen, to lay beside the ones in Godot (godot/ui).
//   node tools/godot-check/ui/today.js <folder> 844x390 [text size]
// The screens are those of scripts/lookscreens.js. With each picture goes what is written on it
// (<screen>.txt), so that a sentence missing in Godot is found by a search, not by eye.
const fs = require('fs'),
  path = require('path');
const { open, newGame, closeBrowser } = require('../../../tests/lib');
const { setup, START, MAIN, MORE } = require('../../../scripts/lookscreens.js');
const [out, size = '844x390', ts = '1'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
(async () => {
  const dir = path.join(out, `${size}-${ts}`);
  fs.mkdirSync(dir, { recursive: true });
  const page = await open({
    seed: 'pictos',
    calm: true,
    scale: 1,
    viewport: { width, height },
    touch: true,
    init: () => localStorage.setItem('skyhold-settings', JSON.stringify({ t3d: false })),
  });
  await page.evaluate(ts => document.documentElement.style.setProperty('--ts', ts), ts);
  const shot = async name => {
    const file = path.join(dir, name.replace(/\W+/g, '-').toLowerCase());
    await page.screenshot({ path: file + '.png' });
    fs.writeFileSync(file + '.txt', await page.evaluate(() => document.body.innerText));
  };
  await shot('lobby-first');
  for (const [name, [show, arg]] of Object.entries({ ...START, ...MAIN, ...MORE })) {
    if (name === Object.keys(MAIN)[0]) {
      await page.evaluate(() => (setS(fresh()), (UI.view = 'lobby'), draw()));
      await newGame(page, 0);
      await page.evaluate(setup);
      await page.evaluate(() => ((UI.view = 'lobby'), draw()));
      await shot('lobby');
    }
    try {
      await page.evaluate(show, arg);
      if (name === 'the crowd') await page.waitForSelector('#opening [data-op=line]');
      if (name === 'the street') await page.waitForFunction(() => R?.street);
      if (name === 'tax') await page.waitForSelector('#taxdlg[open]');
      await page.waitForTimeout(150);
      await shot(name);
    } catch (e) {
      console.log(size, name, e.message.split('\n')[0]);
    }
  }
  await page.done();
  await closeBrowser();
  console.log(size, 'done');
  process.exit(0);
})();
