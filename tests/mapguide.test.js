// The flat map of Stonebridge and the guide's tip that floats over its top left: the map opens with
// the Great Square's name clear of the tip, at every text size, until a finger moves the map. And the
// cards of what to build along its foot: the lot they are for stays in sight.
const { withPage, newGame, eq, ok } = require('./lib');

// How the tip and the square's name lie: [whether one is over the other, both are on the screen].
const lie = page =>
  page.evaluate(() => {
    const a = qs(document, '#fsay').getBoundingClientRect(),
      b = qs(document, '.sbn.sq').getBoundingClientRect(),
      v = qs(document, '.sbmv').getBoundingClientRect();
    return [
      a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
      a.height > 0 && b.top >= v.top && b.bottom <= v.bottom,
    ];
  });
const openMap = (page, ts) =>
  page.evaluate(ts => {
    SET.ts = ts;
    applyTextSize();
    SET.town = 'map';
    UI.tab = 'town';
    draw();
  }, ts);

module.exports = Object.fromEntries([
  ...[
    [640, 360],
    [844, 390],
  ].flatMap(([width, height]) =>
    [1, 1.15, 1.3].map(ts => [
      `the guide's tip leaves the Great Square's name to read as the map opens (${width}x${height}, text x${ts})`,
      () =>
        withPage({ viewport: { width, height }, touch: true }, async page => {
          await newGame(page, 3);
          await openMap(page, ts);
          eq(await lie(page), [false, true], 'the name is on the screen, clear of the tip');
        }),
    ]),
  ),
  ...[
    [640, 360],
    [844, 390],
    [840, 640],
  ].map(([width, height]) => [
    `the lot being built on is never under the cards of what to build (${width}x${height})`,
    () =>
      withPage({ viewport: { width, height }, touch: true }, async page => {
        await newGame(page, 3);
        await openMap(page, 1);
        const r = await page.evaluate(() => {
          const under = [];
          let n = 0;
          S.plots.forEach((p, i) => {
            if (p) return;
            UI.msel = null;
            UI.mscroll = null;
            draw();
            UI.msel = i;
            draw();
            const lot = document.querySelector('.sbp.on'),
              cards = document.querySelector('.bb:not(.slim)');
            if (!lot || !cards) return;
            n++;
            const a = lot.getBoundingClientRect();
            if (a.bottom > cards.getBoundingClientRect().top) under.push(i);
          });
          return [n > 5, under];
        });
        eq(r, [true, []]);
      }),
  ]),
  [
    'larger text chosen with the map open still leaves the name clear, and a dragged map stays where it was put',
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page, 3);
        await openMap(page, 1);
        await openMap(page, 1.3);
        eq(await lie(page), [false, true], 'clear with the largest text');
        const put = await page.evaluate(async () => {
          const v = qs(document, '.sbmv');
          v.scrollBy(120, 90);
          await new Promise(r => v.addEventListener('scroll', r, { once: true }));
          await new Promise(r => requestAnimationFrame(r));
          const at = [v.scrollLeft, v.scrollTop];
          draw();
          const now = qs(document, '.sbmv');
          return [at, [now.scrollLeft, now.scrollTop]];
        });
        eq(put[1], put[0], 'drawn again where the finger left it');
        ok(put[0][0] > 0 && put[0][1] > 0, 'it was dragged');
      }),
  ],
]);
