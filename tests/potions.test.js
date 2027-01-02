// Potions on screen: ordering them at the Apothecary, and drinking and choosing them in a fight, by
// touch, with the largest text too. The rules are in tests/rules/potions.test.js.
const { withPage, newGame, tapsAt, shows, ok, eq } = require('./lib');
// Brings a thing into view in one step inside the page: the page redraws itself now and then, and a
// scroll that takes two steps from outside can find its element swapped for a new one in between.
const toView = (page, q) =>
  shows(
    page,
    q => (
      document.querySelector(q)?.scrollIntoView({ block: 'nearest' }),
      !!document.querySelector(q)
    ),
    q + ' is there',
    q,
  );

const SIZES = [
  [640, 360, 1.3],
  [640, 360, 1],
  [844, 390, 1],
  [840, 640, 1],
];
const options = ([width, height]) => ({
  seed: 'potions',
  viewport: { width, height },
  touch: true,
});
const text = (page, ts) =>
  page.evaluate(ts => {
    SET.ts = ts;
    applyTextSize();
  }, ts);
// Of these buttons: any smaller than a thumb needs, off the screen, or not on top at its middle.
const wrong = (page, sel, least) =>
  page.evaluate(
    ([sel, least]) =>
      [...document.querySelectorAll(sel)].flatMap(b => {
        const r = b.getBoundingClientRect(),
          at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          bad = [
            (r.width < least || r.height < least) && `small ${r.width}x${r.height}`,
            (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight) && 'off screen',
            !b.contains(at) && 'covered by ' + (at?.className || at?.tagName),
            b.scrollWidth > b.clientWidth + 1 && 'words cut',
          ].filter(Boolean);
        return bad.map(x => (b.getAttribute('aria-label') || b.textContent).trim() + ': ' + x);
      }),
    [sel, least],
  );

module.exports = Object.fromEntries(
  SIZES.flatMap(size => {
    const name = `${size[0]}x${size[1]}${size[2] > 1 ? ', the largest text' : ''}`;
    return [
      [
        `${name}: a potion is ordered at the Apothecary, paid once, and stopping gives it back`,
        () =>
          withPage(options(size), async page => {
            await newGame(page, 3);
            await text(page, size[2]);
            await page.evaluate(() => {
              S.manaCrystals = 700;
              Object.assign(S.res, { herbs: 40, food: 90 });
              S.plots[0] = { k: 'apoth', l: 2, hp: 140, w: [S.bench[0].name] };
              Object.assign(UI, { view: 'game', tab: 'work', wk: 0 });
              draw();
            });
            const money = () => page.evaluate(() => [townMoney(), S.res.herbs]);
            eq(await page.locator('#brewGo').count(), 0, 'nothing is chosen for the player');
            eq(await page.locator('.bpot:disabled').count(), 1, 'the large one waits for level 4');
            await page.locator('[data-brew=potion]').tap();
            await page.locator('[data-many]').nth(2).tap();
            // (In one go: the page is drawn anew as the clock moves, and a button found before that
            // is gone by the time it is scrolled to.)
            await page.evaluate(() => byId('brewGo').scrollIntoView({ block: 'nearest' }));
            eq(await wrong(page, '#brewGo, [data-many]', 40), [], 'the buttons');
            ok(
              /2 × Regular healing potion: ◆ 580/.test(await page.locator('#brewSum').innerText()),
              await page.locator('#brewSum').innerText(),
            );
            eq(await money(), [700, 40], 'choosing costs nothing');
            const b = await page.locator('#brewGo').boundingBox();
            await tapsAt(page, b.x + b.width / 2, b.y + b.height / 2, 2, 120);
            eq(await money(), [120, 30], 'paid once for a double tap');
            eq(
              await page.evaluate(() => [S.plots[0].brew.k, S.plots[0].brew.n]),
              ['potion', 2],
              '',
            );
            await page.locator('#brewStop').tap();
            eq(await money(), [700, 40], 'and given back');
          }),
      ],
      [
        `${name}: in a fight the button says which potion it drinks, and another is a tap away`,
        () =>
          withPage(options(size), async page => {
            await newGame(page, 1);
            await text(page, size[2]);
            await page.evaluate(() => {
              for (const c of S.champs)
                c.inv = [
                  ...['potionL', 'potionS', 'potion', 'firebomb'],
                  ...Array(6).fill(null),
                ].map(k => k && { k, q: 2 });
              startDungeon(1);
              R.speed = 0; // (the fight stands still while the buttons are tried)
              raidHud(true);
            });
            const pot = page.locator('.rwb.pot[data-rb]').first(),
              drink = () => page.evaluate(() => raidWheelUnit().c.inv.map(it => it?.q || 0)),
              says = () => pot.getAttribute('aria-label');
            await pot.waitFor();
            eq(await says(), 'Minor healing potion, 2 left', 'the smallest first');
            eq(await page.locator('.rpotn').innerText(), 'Minor', 'its size in words');
            eq(await wrong(page, '.rwheel > .pot, .potx', 44), [], 'the two buttons');
            // At full health nothing is drunk.
            const was = await drink();
            await pot.tap();
            eq(await drink(), was, 'refused, not wasted');
            await page.locator('.potx').tap();
            eq(await page.locator('.rpk').count(), 3, 'all kinds to choose from');
            eq(await wrong(page, '.rpk', 44), [], 'the choice');
            await page.evaluate(() => (raidWheelUnit().hp = 1));
            await page.locator('[data-pot=potionL]').tap();
            eq(await drink(), was, 'choosing drinks nothing');
            eq(await page.locator('.rpk').count(), 0, 'and closes');
            eq(await says(), 'Large healing potion, 2 left', 'the chosen one');
            await pot.tap();
            eq(await says(), 'Large healing potion, 1 left', 'drunk');
            ok(
              await page.evaluate(() => raidWheelUnit().hp > raidWheelUnit().max * 0.69),
              'health',
            );
          }),
      ],
      [
        `${name}: each step from the order to the last drop says what comes next`,
        () =>
          withPage(options(size), async page => {
            await newGame(page, 3);
            await text(page, size[2]);
            await page.evaluate(() => {
              S.manaCrystals = 700;
              Object.assign(S.res, { herbs: 40, food: 90, potionS: 0, potion: 0 });
              S.plots[0] = { k: 'apoth', l: 1, hp: 100, w: [S.bench[0].name] };
              Object.assign(UI, { view: 'game', tab: 'work', wk: 0 });
              draw();
            });
            const says = async (q, re) => {
              const was = await page.locator(q).innerText();
              ok(re.test(was), `${q} says: ${was}`);
            };
            // The wait is told in time the player plays, not in the town's hours (24 to one).
            eq(await page.evaluate(() => [playTxt(8), playTxt(28)]), ['20 min', '1 h 10 min'], '');
            await page.locator('[data-brew=potionS]').tap();
            await says('#brewSum', /Ready after about \d+ min of play/);
            eq(await page.locator('#brewPack').count(), 0, 'nothing to pack yet');
            await page.locator('#brewGo').tap();
            await says('.brewing', /All done after about \d+ min more of play/);
            // Done: the Gazette tells it, and the page leads on to packing it.
            const news = await page.evaluate(() => {
              while (S.plots[0].brew) brewHour(S.plots[0], 1);
              draw();
              return S.journal.news[0].line;
            });
            ok(/finished its order: Minor healing potion/.test(news), news);
            await toView(page, '#brewPack');
            eq(await wrong(page, '#brewPack', 40), [], 'the way to the Inventory');
            await page.locator('#brewPack').tap();
            await toView(page, '#stashv #pk');
            await says('#stashv .dact', /Below 30% health they drink one by themselves/);
            eq(await wrong(page, '#stashv #pk', 40), [], 'the button that packs');
            await toView(page, '#stashv [data-pk=potionS]');
            await says('#stashv .pwhat', /Minor healing potion · .+ has 0/);
            const seen = await page.evaluate(() => {
              const box = document.querySelector('#stashv .dbody');
              box.scrollTop = 1e4; // (its foot: what is packed is named even there or just above)
              document.querySelector('#stashv #pk').scrollIntoView({ block: 'end' });
              return ['.pwhat', '#pk'].every(q => {
                const r = box.querySelector(q).getBoundingClientRect(),
                  b = box.getBoundingClientRect();
                return r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
              });
            });
            ok(seen, 'what is packed is on screen together with the button that packs it');
            await page.locator('#stashv #pk').tap();
            await says('#stashv .dact', /The town has no potions/);
            // In a fight: what is chosen is said, and so is the last one of a kind.
            await page.evaluate(() => {
              for (const c of S.champs) {
                c.inv = Array(10).fill(null);
                c.inv[0] = { k: 'potionS', q: 1 };
                c.inv[1] = { k: 'potion', q: 1 };
              }
              UI.tab = 'town';
              draw();
              startDungeon(1);
              R.speed = 0;
              raidHud(true);
            });
            const pot = page.locator('.rwb.pot[data-rb]').first(),
              hurt = () =>
                page.evaluate(() => {
                  const u = raidWheelUnit();
                  Object.assign(u, { hp: 1, bagCd: 0 });
                });
            await page.locator('.potx').tap();
            await page.locator('[data-pot=potionS]').tap();
            await says('#rmsg', /Minor healing potion is ready: tap it to drink/);
            await hurt();
            await pot.tap();
            await says('#rmsg', /That was the last of those. Next: Regular healing potion/);
            await hurt();
            await pot.tap();
            await says('#rmsg', /That was .+’s last potion/);
            eq(await pot.count(), 0, 'no potion, no button');
          }),
      ],
    ];
  }),
);
