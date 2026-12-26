// The homes in the Inn Quarter on phones held sideways, with the largest text (js/homesview.js):
// from The Inn to the page, choosing a house and who moves in, and the question before the town
// pays. What the rules do is in tests/rules/homes.test.js.
const { withPage, newGame, reloadWith, eq, tapsAt, frames } = require('./lib');

const PHONES = {
  'small sideways phone': { width: 640, height: 360 },
  'large sideways phone': { width: 844, height: 390 },
};
// A town of four, two of them married, with crystals for one house.
const setUp = async page => {
  await newGame(page, 1);
  await page.evaluate(() => {
    SET.ts = 1.3;
    applyTextSize();
    SET.town = 'map';
    const [a, b] = allC();
    for (const c of allC()) resident(c);
    Object.assign(a.life, { partner: b.name, married: true });
    Object.assign(b.life, { partner: a.name, married: true });
    S.manaCrystals = 2000;
  });
};
const panel = page =>
  page.evaluate(() => {
    UI.tab = 'town';
    UI.msel = 'chamber';
    draw();
    return !!document.querySelector('[data-act="openhm"]');
  });
// What sticks out past the sides, gives a finger less than 40 by 40 pixels, or is no plain line.
const misfits = page =>
  page.evaluate(() => {
    const out = [],
      ask = /** @type {HTMLDialogElement | null} */ (document.getElementById('ask')),
      box = ask?.open ? ask : byId('homes'),
      side = box.getBoundingClientRect();
    if (box.scrollWidth > box.clientWidth) out.push('scrolls sideways');
    if (ask?.open && ask.scrollHeight > ask.clientHeight) out.push('the question scrolls');
    if (/homes\.|[{}]/.test(box.textContent || '')) out.push('a line is missing a part');
    for (const e of box.querySelectorAll('*')) {
      const r = e.getBoundingClientRect(),
        what = e.className + ' ' + e.textContent?.trim().slice(0, 20);
      if (r.right > Math.min(innerWidth, side.right) + 1 || r.left < side.left - 1)
        out.push('past the side: ' + what);
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
        out.push('too wide: ' + what);
      if (e.tagName === 'BUTTON' && (r.width < 40 || r.height < 40)) out.push('small: ' + what);
    }
    return out;
  });
const now = page =>
  page.evaluate(() => [
    /** @type {HTMLDialogElement | null} */ (document.getElementById('ask'))?.open || false,
    townMoney(),
    S.quarter.homes.map(h => h && h.who.length),
  ]);

module.exports = Object.fromEntries(
  Object.entries(PHONES).map(([phone, viewport]) => [
    `${phone}: the player buys a home for a couple, and gives the empty one, after a clear question`,
    () =>
      withPage({ viewport, touch: true, seed: 'homes' }, async page => {
        await setUp(page);
        eq(await panel(page), false, 'no way to the homes while the quarter is closed');
        await page.evaluate(() => {
          quarterTrip(true, 168);
          S.quarter.homes[4] = { who: [], day: 1 };
        });
        eq(await panel(page), true, 'a button at The Inn');
        await page.tap('[data-act="openhm"]');
        eq(await page.locator('#homes .hm').count(), 6, 'six houses');
        const none = [null, null, null, null, 0, null];
        eq(await misfits(page), [], 'the page');

        // House 2 for the couple. "Not now", and Escape, change nothing.
        await page.tap('[data-hm="1"]');
        eq(await page.locator('[data-hw]').count(), 3, 'the couple, and two more');
        eq(await misfits(page), [], 'who moves in');
        // (The tap carries its own time, for the tap too soon below.)
        const mid = async sel => {
          const b = await page.locator(sel).boundingBox();
          if (!b) throw new Error(sel + ' is not on the page');
          return /** @type {[number, number]} */ ([b.x + b.width / 2, b.y + b.height / 2]);
        };
        const asked = await tapsAt(page, ...(await mid('[data-hw="0"]')), 1);
        await page.waitForSelector('#ask[open]');
        eq(await misfits(page), [], 'the question');
        eq(
          await page.textContent('#ask h2'),
          await page.evaluate(() =>
            t('homes.askBuy', {
              i: 2,
              who: homeNames(
                allC()
                  .slice(0, 2)
                  .map(c => c.name),
              ),
            }),
          ),
          'the question names the house and the couple',
        );
        // A second tap that comes too soon, meant for the page, is no answer: a finger that came
        // down 0.3 seconds after the first, though a busy phone hears of it only now.
        await page.waitForTimeout(700);
        await tapsAt(page, ...(await mid('#ask [data-ask=yes]')), 1, 0, asked + 300);
        await frames(page, 2);
        eq(await now(page), [true, 2000, none], 'a tap too soon');
        await page.tap('#ask [data-ask=no]');
        eq(await now(page), [false, 2000, none], 'not now');
        await page.tap('[data-hw="0"]');
        await page.keyboard.press('Escape');
        eq(await now(page), [false, 2000, none], 'Escape');
        await page.tap('[data-hw="0"]');
        await page.waitForSelector('#ask[open]');
        await page.waitForTimeout(600);
        await page.tap('#ask [data-ask=yes]');
        eq(await now(page), [false, 500, [null, 2, null, null, 0, null]], 'bought');
        eq(
          await page.evaluate(() => {
            const s = JSON.parse(localStorage.getItem('skyhold') || '{}');
            return [s.manaCrystals, s.quarter.homes[1].who.length];
          }),
          [500, 2],
          'saved at once',
        );
        eq(await misfits(page), [], 'after buying');

        // Too little is left for another; the empty one costs nothing.
        await page.tap('[data-hm="0"]');
        eq(await page.locator('[data-hw]').count(), 0, 'the town cannot pay for house 1');
        await page.tap('[data-hm="4"]');
        await page.tap('[data-hw="1"]');
        await page.waitForSelector('#ask[open]');
        await page.waitForTimeout(600);
        await page.tap('#ask [data-ask=yes]');
        eq(await now(page), [false, 500, [null, 2, null, null, 1, null]], 'given');

        // The way back leads to the town, and everything is there after a reload.
        await page.tap('#hmb');
        eq(await page.evaluate(() => UI.tab), 'town', 'back');
        await reloadWith(page, await page.evaluate(() => localStorage.getItem('skyhold')));
        eq(await now(page), [false, 500, [null, 2, null, null, 1, null]], 'after a reload');
      }),
  ]),
);
