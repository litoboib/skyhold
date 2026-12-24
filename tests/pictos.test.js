// The drawn pictures tried out for the menus' emoji (js/pictos.js, docs/proposals/MENU_LOOKS.md):
// only when the address asks, never in the built game; and with them on, nothing moves, every word
// reads as before, and each picture has the tone that shows on what it lies on.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, eq, ok, ROOT } = require('./lib');
const { setup, MAIN, MORE } = require('../scripts/lookscreens.js');

const LOOKS = ['', 'iron', 'leather', 'ember'],
  // (The largest text on the two phones; the size of the owner's, unfolded.)
  SIZES = [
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
  'the menus keep their emoji unless the address asks, and the built game has only those': () =>
    withPage({ query: process.env.TEST_DIST ? '?icons=drawn' : '?x=1' }, async page => {
      await newGame(page, 2);
      eq(
        await page.evaluate(() => [
          document.querySelectorAll('pic-t, pic-w').length,
          document.documentElement.dataset.icons || '',
        ]),
        [0, ''],
        'as it is',
      );
      if (!process.env.TEST_DIST) return;
      const html = fs.readFileSync(path.join(ROOT, 'dist/skyhold.html'), 'utf8');
      const heart = 'M16 28.500C7 21.500'; // (as js/pictoart.js draws it)
      ok(fs.readFileSync(path.join(ROOT, 'js/pictoart.js'), 'utf8').includes(heart), 'the heart');
      for (const s of ['pic-t', 'pic-w', 'dataset.icons', heart])
        ok(!html.includes(s), `the built file contains "${s}"`);
    }),
  ...Object.fromEntries(
    LOOKS.map(look => [
      `with the pictures drawn, ${look || "today's look"}: nothing moves, words stay, and each has its tone`,
      () => {
        if (process.env.TEST_DIST) return;
        return withPage(
          {
            seed: 'pictos',
            calm: true,
            viewport: { width: 844, height: 390 },
            touch: true,
            query: `?icons=drawn${look && '&look=' + look}`,
            init: () => localStorage.setItem('skyhold-settings', JSON.stringify({ t3d: false })),
          },
          async page => {
            await newGame(page, 0);
            await page.mouse.move(1, 1); // (over no button, which would light up)
            await page.evaluate(setup);
            const bad = {};
            let seen = 0;
            for (const [name, [show, arg]] of Object.entries({ ...MAIN, ...MORE })) {
              await page.evaluate(show, arg).catch(e => {
                throw new Error(`${name}: ${e.message}`);
              });
              if (name === 'tax') await page.waitForSelector('#taxdlg[open]', { timeout: 20000 });
              for (const [width, height, ts] of look === 'iron' ? SIZES : SIZES.slice(1, 2)) {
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
        );
      },
    ]),
  ),
};
