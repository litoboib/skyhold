// Potions on screen: ordering them at the Apothecary, and drinking and choosing them in a fight, by
// touch, with the largest text too. The rules are in tests/rules/potions.test.js.
const { withPage, newGame, tapsAt, ok, eq } = require('./lib');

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
            eq(await page.locator('.bpot:disabled').count(), 2, 'the large ones wait for level 4');
            await page.locator('[data-brew=tonic]').tap();
            await page.locator('[data-many]').nth(2).tap();
            await page.locator('#brewGo').scrollIntoViewIfNeeded();
            eq(await wrong(page, '#brewGo, [data-many]', 40), [], 'the buttons');
            ok(
              /2 × Regular mana potion: ◆ 580/.test(await page.locator('#brewSum').innerText()),
              await page.locator('#brewSum').innerText(),
            );
            eq(await money(), [700, 40], 'choosing costs nothing');
            const b = await page.locator('#brewGo').boundingBox();
            await tapsAt(page, b.x + b.width / 2, b.y + b.height / 2, 2, 120);
            eq(await money(), [120, 30], 'paid once for a double tap');
            eq(await page.evaluate(() => [S.plots[0].brew.k, S.plots[0].brew.n]), ['tonic', 2], '');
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
                  ...['potionL', 'potionS', 'potion', 'tonicS', 'tonic', 'tonicL', 'firebomb'],
                  ...[null, null, null],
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
            eq(await page.locator('.rpk').count(), 6, 'all kinds to choose from');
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
    ];
  }),
);
