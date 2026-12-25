// The page is never drawn anew from under a finger (js/fingers.js). Every half minute the game looks
// whether an hour of the town has passed and then draws the open page again, every button of it
// (js/main.js): a button made anew between a finger's coming down and its lifting lost the tap.
const { withPage, newGame, stopClock, eq, ok } = require('./lib');
const HALF = 30000, // the timer's half minute
  // An hour of the town is five of them. (One at a time: a longer step counts for the world's
  // clock as time the game was away.)
  hour = async page => {
    for (let i = 0; i < 5; i++) await page.clock.fastForward(HALF);
  },
  CARD = '#units [data-u="3"]';

// A town with a dozen champions, their cards on the page, the clock in the test's hands; the
// town's hours have begun to be counted.
async function town(page) {
  await newGame(page, 8);
  await page.evaluate(() => {
    S.heroAsked = true;
    SET.town = 'map';
    UI.tab = 'units';
    UI.ugrid = true;
    draw();
  });
  await stopClock(page);
  // On to the half minute at which an hour strikes, so that the next strikes exactly five on. (Not
  // five from here: when the hour strikes depends on how long the page took to get this far, and
  // one that struck a half minute off left a finger held for five with the page drawn anew.)
  const was = await page.evaluate(() => S.hapT);
  for (let i = 0; i < 12 && (await page.evaluate(() => S.hapT)) === was; i++)
    await page.clock.fastForward(HALF);
  ok((await page.evaluate(() => S.hapT)) > was, 'the first hour of the town has struck');
}
// A finger (here a mouse button) comes down on a champion's card, and an hour of the town passes.
async function heldForAnHour(page) {
  await page.hover(CARD);
  await page.mouse.down();
  const was = await page.evaluate(sel => {
    window.card = document.querySelector(sel);
    return S.hapT;
  }, CARD);
  await hour(page);
  ok((await page.evaluate(() => S.hapT)) > was, 'an hour of the town has passed');
}
const same = page => page.evaluate(() => window.card.isConnected);

module.exports = {
  'a tap begun before the hour struck opens the champion: the page waits for the finger': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, clock: true }, async page => {
      await town(page);
      await heldForAnHour(page);
      eq(await same(page), true, 'the card under the finger is still the same one');
      await page.mouse.up();
      eq(
        await page.evaluate(() => [UI.ugrid, UI.usel]),
        [false, 3],
        'the tap opened that champion',
      );
    }),
  'the page is drawn anew once the finger has lifted, or half a minute later under it': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, clock: true }, async page => {
      await town(page);
      await heldForAnHour(page);
      // The finger slides off the card and lifts over the page's edge: no tap, and the page is
      // drawn with the hour's news a moment later.
      await page.mouse.move(638, 358);
      eq(await same(page), true, 'not while it is down');
      await page.mouse.up();
      await page.clock.fastForward(200);
      eq(await page.evaluate(() => UI.ugrid), true, 'no champion was opened');
      eq(await same(page), false, 'drawn anew after the lift');
      // A finger that stays down (or whose lifting the page never hears of) holds the page up for
      // half a minute, no longer.
      await heldForAnHour(page);
      eq(await same(page), true, 'not at once');
      await page.clock.fastForward(HALF);
      eq(await same(page), false, 'drawn anew at the next half minute');
      await page.mouse.up();
    }),
  'with no finger down the page is drawn anew as the hour strikes': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true, clock: true }, async page => {
      await town(page);
      const was = await page.evaluate(sel => {
        window.card = document.querySelector(sel);
        return S.hapT;
      }, CARD);
      await hour(page);
      ok((await page.evaluate(() => S.hapT)) > was, 'an hour of the town has passed');
      eq(await same(page), false, 'drawn anew');
    }),
};
