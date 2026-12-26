// Writes what each screen of godot/ui is given to show, taken from today's game as it plays
// (samples.json beside this). Until the rules are in Godot these are what the screens are tried
// with; afterwards they stay as the list of what a screen must be able to show.
//   node tools/godot-check/ui/samples.js
//   node tools/godot-check/ui/samples.js --town <file>   and the save each was shown from (for same.js)
const fs = require('fs'),
  path = require('path');
const { open, newGame, closeBrowser } = require('../../../tests/lib');
const { setup, START } = require('../../../scripts/lookscreens.js');
const LIST = ['opening', 'first', 'champions', 'town', 'map', 'battle', 'last'].map(n =>
  require('./samples/' + n + '.js'),
);

(async () => {
  const page = await open({
    seed: 'pictos',
    calm: true,
    viewport: { width: 844, height: 390 },
    touch: true,
    init: () => localStorage.setItem('skyhold-settings', JSON.stringify({ t3d: false })),
  });
  // What the samples share, on the page.
  await page.evaluate(() => {
    window.words = (/** @type {string} */ html) => {
      const box = document.createElement('div');
      box.innerHTML = html;
      return (box.textContent || '').replace(/\s+/g, ' ').trim();
    };
    window.plain = v => JSON.parse(JSON.stringify(v ?? null));
    window.who = c =>
      plain({
        name: c.name,
        role: c.role,
        cls: c.cls,
        hero: c.hero,
        col: c.col,
        crest: c.crest,
        look: c.look,
        star: c.star,
        lv: c.lv || 1,
        el: c.el,
      });
  });
  await page.evaluate(require('./samples/onpage.js'));
  await page.evaluate(
    `window.starts = {${Object.entries(START)
      .map(([k, [f]]) => JSON.stringify(k) + ':' + f)
      .join(',')}}`,
  );
  const out = [],
    towns = [],
    file = process.argv[2] === '--town' ? process.argv[3] : '';
  for (const [i, list] of LIST.entries()) {
    if (i === 1) {
      // The opening is over: a town past it, with something of everything.
      await page.evaluate(() => (setS(fresh()), (UI.view = 'lobby'), draw()));
      await newGame(page, 0);
      await page.evaluate(setup);
    }
    for (const [name, { page: to, bare, over, state }] of Object.entries(list)) {
      try {
        const got = await page.evaluate(state);
        if (file)
          towns.push({
            name,
            ...(await page.evaluate(() => ({
              S: plain(S),
              ui: plain(UI),
              now: worldNow(),
              real: Date.now(),
              zone: -new Date(worldNow()).getTimezoneOffset() * 60000,
            }))),
          });
        out.push({
          name,
          page: to,
          bare,
          ...(over ? { state: got[0], over: [over, got[1]] } : { state: got }),
        });
      } catch (e) {
        console.log(name, e.message.split('\n').slice(0, 2).join(' '));
      }
    }
  }
  await page.done();
  await closeBrowser();
  if (file) fs.writeFileSync(file, JSON.stringify(towns.map((x, i) => ({ ...out[i], ...x }))));
  else fs.writeFileSync(path.join(__dirname, 'samples.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(out.length + ' samples');
  process.exit(0);
})();
