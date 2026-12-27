// Choosing how many, by touch: camp kits in the pack on a trip, potions in the inventory.
// The rules are in tests/rules/many.test.js.
const { withPage, newGame, tapsAt, eq, ok } = require('./lib');
const SIZES = [
  { width: 640, height: 360 },
  { width: 844, height: 390 },
  { width: 840, height: 640 },
];

const packOpen = page =>
  page.evaluate(() => {
    SET.t3d = false;
    S.res.food = 50;
    fight(1, {});
    R.gobs.forEach(g => (g.spawnAt = Infinity));
    Object.assign(R.mist, { wood: 40, stone: 12, crystals: 25, kits: 1 });
    raidHud();
    byId('rpack').click();
    qs(document, '[data-ptab=made]').click();
  });
const bagOpen = page =>
  page.evaluate(() => {
    SET.t3d = false;
    const c = allUnits()[0].c;
    ensureInv(c);
    c.inv = c.inv.map(() => null);
    S.res.potion = 12;
    Object.assign(UI, { view: 'game', tab: 'inv', usel: 0, dbag: 'bag', isel: null });
    draw();
  });

// What is wrong with the buttons and words in `box`: cut off, covered or too small for a thumb.
const problems = (page, box) =>
  page.evaluate(box => {
    const out = [];
    for (const e of document.querySelectorAll(`${box} .manyRow, ${box} .manyRow *`)) {
      const name = e.id || e.className || e.textContent;
      if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push('words cut: ' + name);
      if (!(e instanceof HTMLButtonElement)) continue;
      e.scrollIntoView({ block: 'nearest' });
      const r = e.getBoundingClientRect(),
        at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (r.width < 44 || r.height < 42) out.push(`small: ${name} ${r.width}x${r.height}`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        out.push('off the screen: ' + name);
      if (!at || !e.contains(at)) out.push('covered: ' + name);
    }
    return out;
  }, box);

/** The three buttons of a "how many" row, and the one that does it. */
const row = (page, box) => ({
  less: page.locator(`${box} [data-many]`).nth(0),
  more: page.locator(`${box} [data-many]`).nth(1),
  most: page.locator(`${box} [data-many]`).nth(2),
  shown: () => page.locator(`${box} .many b`).innerText(),
});
async function twice(page, sel) {
  // (In one go: the page may draw itself anew at any moment, and the button be another one.)
  const [x, y] = await page.evaluate(sel => {
    const b = qs(document, sel);
    b.scrollIntoView({ block: 'nearest' });
    const r = b.getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  }, sel);
  await tapsAt(page, x, y, 2, 120);
}

module.exports = Object.fromEntries(
  SIZES.flatMap(viewport => {
    const size = `${viewport.width}x${viewport.height}`,
      options = { seed: 'many', viewport, touch: true };
    return [
      [
        `${size}: camp kits are made as many as chosen, once for a double tap`,
        () =>
          withPage(options, async page => {
            await newGame(page, 0);
            await packOpen(page);
            const box = '#rrecipes',
              { less, more, most, shown } = row(page, box),
              made = () => page.evaluate(() => [R.mist.wood, R.mist.stone, R.mist.kits]);
            eq(await problems(page, box), [], 'one');
            const spot = await more.boundingBox();
            await more.tap();
            await more.tap();
            await less.tap();
            eq(await shown(), '2', 'two more, one fewer');
            await most.tap();
            eq(await shown(), '12', 'the most');
            eq(await problems(page, box), [], 'the most');
            eq(await more.boundingBox(), spot, 'the + has stayed where it was');
            ok(await more.isDisabled(), 'no more than that');
            const words = await page.locator('[data-craft=kits]').innerText();
            ok(/12 camp kits[^]*36 wood · 12 stone · ⛺ 1 → 13/.test(words), 'told: ' + words);
            for (let i = 0; i < 7; i++) await less.tap();
            eq(await made(), [40, 12, 1], 'choosing makes nothing');
            await twice(page, '[data-craft=kits]');
            eq([await made(), await shown()], [[25, 7, 6], '1'], 'five, once');
            const told = await page.evaluate(() => {
              const s = qs(document, '#rrecipes small[role]');
              return [
                s.textContent,
                s.getBoundingClientRect().bottom <=
                  qs(document, '#rrecipes .dbody').getBoundingClientRect().bottom,
              ];
            });
            eq(told, ['5 camp kits packed', true], 'and says so, in view');
          }),
      ],
      [
        `${size}: potions are packed as many as chosen, once for a double tap`,
        () =>
          withPage(options, async page => {
            await newGame(page, 0);
            await bagOpen(page);
            const box = '#stashv',
              { more, most, shown } = row(page, box),
              packed = () =>
                page.evaluate(() => [S.res.potion, bagCount(allUnits()[0].c, 'potion')]);
            eq(await problems(page, box), [], 'one');
            await most.tap();
            eq(await shown(), '12', 'the most');
            eq(await problems(page, box), [], 'the most');
            await row(page, box).less.tap();
            await more.tap();
            await page.evaluate(() => {
              UI.potions = 5;
              draw();
            });
            const words = await page.locator(`${box} .dact`).innerText();
            ok(/Pack 5 from town[^]*0 → 5 · Town 12 → 7/.test(words), 'told: ' + words);
            // (A tap elsewhere first: right after + the same spot would count as a double tap.)
            await page.locator(`${box} [data-dp="0"]`).tap();
            await twice(page, '#pk');
            eq([await packed(), await shown()], [[7, 5], '1'], 'five, once');
          }),
      ],
    ];
  }),
);
module.exports['the rows for how many fit with the largest text, on a champion’s page too'] = () =>
  withPage({ seed: 'many', viewport: SIZES[0], touch: true }, async page => {
    await newGame(page, 0);
    await page.evaluate(() => {
      SET.ts = 1.3;
      applyTextSize();
    });
    await bagOpen(page);
    eq(await problems(page, '#stashv'), [], 'inventory');
    await page.evaluate(() => {
      Object.assign(UI, { tab: 'units', ugrid: false, utab: 'gear' });
      draw();
    });
    eq(await problems(page, '#units'), [], 'a champion’s page');
    await page.locator('#units [data-many]').nth(2).tap();
    eq(await page.locator('#units .many b').innerText(), '12', 'the most');
    await packOpen(page);
    eq(await problems(page, '#rrecipes'), [], 'the pack');
  });
