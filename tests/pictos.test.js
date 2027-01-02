// The look of the menus and the drawn pictures over their emoji (css/looks, js/pictos.js,
// docs/proposals/MENU_LOOKS.md): nothing moves, every word reads as before, and each picture has
// the tone that shows on what it lies on.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, eq, ok, ROOT } = require('./lib');
const { setup, START, MAIN, MORE } = require('../scripts/lookscreens.js');

// (The largest text on the two phones; the size of the owner's, unfolded.)
const SIZES = [
  [640, 360, 1.3],
  [844, 390, 1.3],
  [840, 640, 1.3],
];

// What is wrong with the pictures on the screen as it is now.
const wrong = page =>
  page.evaluate(() => {
    const out = new Set(),
      pics = [...document.querySelectorAll('pic-t')],
      name = e =>
        [e, e.parentElement, e.parentElement?.parentElement]
          .map(p => p && (p.id ? '#' + p.id : p.className ? '.' + p.className : p.tagName))
          .reverse()
          .join(' > ');
    // A picture for pale ground where the words are pale, or the other way round.
    for (const p of pics) {
      if (!p.checkVisibility() || p.closest('.hcr, .sr, .pob, .st, .fi, .sbi')) continue; // (words of no colour)
      const e = p.closest('pic-w')?.parentElement || p.parentElement,
        [r, g, b] = getComputedStyle(e)
          .color.match(/[\d.]+/g)
          .map(Number),
        pale = 0.3 * r + 0.59 * g + 0.11 * b > 128,
        lit = getComputedStyle(p).backgroundSize.startsWith('contain');
      if (pale !== lit) out.add(`${lit ? 'lit' : 'dark'}: ${name(e)}`);
    }
    // The same page with the emoji alone, before the game's own eye on it can wake.
    const all = [...document.querySelectorAll('body *:not(pic-t, pic-w)')],
      boxes = () =>
        all.map(e => {
          const r = e.getBoundingClientRect();
          return [r.x, r.y, r.width, r.height];
        }),
      words = document.body.textContent,
      now = boxes();
    for (const p of [...document.querySelectorAll('pic-w'), ...pics])
      p.replaceWith(...p.childNodes);
    document.body.normalize();
    const was = boxes();
    if (words !== document.body.textContent) out.add('other words');
    all.forEach((e, i) => {
      if (now[i].some((v, k) => Math.abs(v - was[i][k]) > 0.3))
        out.add(`moved: ${name(e)} ${was[i].map(Math.round)} to ${now[i].map(Math.round)}`);
    });
    return { n: pics.length, out: [...out] };
  });

module.exports = {
  'the menus wear iron and gold, and the emoji on them are drawn': () =>
    withPage(async page => {
      await newGame(page, 2);
      const seen = await page.evaluate(() => {
        const at = getComputedStyle(document.documentElement);
        return [at.getPropertyValue('--trim').trim(), at.getPropertyValue('--well-ring').trim()];
      });
      eq(seen, ['#d2a957', '#8d8a80'], 'the colours of css/looks');
      ok(await page.locator('pic-t').count(), 'drawn pictures');
    }),
  'every emoji the game writes has its drawing (js/pictomap.js; or it shows as the phone draws it)':
    async () => {
      if (process.env.TEST_DIST) return; // (asked of the source)
      const { PICTO_OF } = await import('../js/pictomap.js'),
        // (Signs in the colour of the words, such as ✕ and arrows, are no emoji.)
        emoji =
          /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu,
        without = {};
      for (const dir of ['js', 'css', '.'])
        for (const file of fs.readdirSync(path.join(ROOT, dir))) {
          if (!(dir === '.' ? file === 'index.html' : /\.(js|css)$/.test(file))) continue;
          if (/^(dev|assets3d)\.js$/.test(file)) continue; // (never on a player's screen; models)
          const words = fs
            .readFileSync(path.join(ROOT, dir, file), 'utf8')
            .replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|^\s*\/\/.*$|\s\/\/ .*$/gm, '');
          for (const [found] of words.matchAll(emoji))
            if (!PICTO_OF[found.replaceAll('\uFE0F', '')]) (without[found] ??= new Set()).add(file);
        }
      eq(
        Object.entries(without).map(([e, files]) => `${e} in ${[...files].join(', ')}`),
        [],
        'emoji without a drawing',
      );
    },
  'a heart is red, a drop of water blue and a star gold': () =>
    withPage(async page => {
      // What colour the middle of each picture is, on dark ground and on pale.
      const seen = await page.evaluate(() => {
        const cv = document.createElement('canvas'),
          g = cv.getContext('2d', { willReadFrequently: true });
        cv.width = cv.height = 40;
        g.font = '30px sans-serif';
        g.textAlign = 'center';
        return ['❤️', '💧', '⭐'].map(emoji =>
          ['#ffffff', '#000000']
            .map(ink => {
              g.clearRect(0, 0, 40, 40);
              g.fillStyle = ink;
              g.fillText(emoji, 20, 31);
              const [red, green, blue] = g.getImageData(20, 22, 1, 1).data;
              return blue > red ? 'blue' : red > 2.5 * green ? 'red' : 'gold';
            })
            .join(' '),
        );
      });
      eq(seen.join(', '), 'red red, blue blue, gold gold', 'pictures');
    }),
  'with the pictures drawn nothing moves, words stay, and each has the tone that shows': () =>
    withPage(
      {
        seed: 'pictos',
        calm: true,
        viewport: { width: 844, height: 390 },
        touch: true,
        init: () => localStorage.setItem('skyhold-settings', JSON.stringify({ t3d: false })),
      },
      async page => {
        await page.mouse.move(1, 1); // (over no button, which would light up)
        const bad = {};
        let seen = 0;
        for (const [name, [show, arg]] of Object.entries({ ...START, ...MAIN, ...MORE })) {
          if (name === Object.keys(MAIN)[0]) {
            // The opening is over: a town past it, with something of everything.
            await page.evaluate(() => (setS(fresh()), (UI.view = 'lobby'), draw()));
            await newGame(page, 0);
            await page.mouse.move(1, 1);
            await page.evaluate(setup);
          }
          await page.evaluate(show, arg).catch(e => {
            throw new Error(`${name}: ${e.message}`);
          });
          if (name === 'the crowd') await page.waitForSelector('#opening [data-op=line]');
          if (name === 'the street') await page.waitForFunction(() => R?.street);
          if (name === 'tax') await page.waitForSelector('#taxdlg[open]');
          for (const [width, height, ts] of SIZES) {
            await page.setViewportSize({ width, height });
            await page.evaluate(
              ts => document.documentElement.style.setProperty('--ts', String(ts)),
              ts,
            );
            const { n, out } = await wrong(page);
            seen += n;
            if (out.length) bad[`${name} ${width}x${height}`] = out;
          }
        }
        eq(bad, {}, 'pictures');
        ok(seen > 200, `only ${seen} pictures seen`);
      },
    ),
};
