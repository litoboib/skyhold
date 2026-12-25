// What a battle needs is made ready on the page it is entered from (js/ahead.js): the party's
// portraits (their case is in raidparty.test.js) and the shaders of the battle.
const { withPage, newGame, inStreets, drawn, eq, ok } = require('./lib');

/** Every picture drawn of a champion is given an address: counts them. */
const countPictures = () => {
  const give = URL.createObjectURL;
  /** @type {any} */ (window).pictures = 0;
  URL.createObjectURL = what => {
    /** @type {any} */ (window).pictures++;
    return give.call(URL, what);
  };
};
const opts = { viewport: { width: 640, height: 360 }, seed: 'ahead', init: countPictures };
async function streets(page) {
  await newGame(page, 2);
  await page.evaluate(() => {
    SET.town = 'walk';
    draw();
  });
  await inStreets(page);
  await page.evaluate(() => /** @type {any} */ (window.pictures = 0));
}
const portal = page =>
  page.evaluate(() => {
    SET.town = 'map';
    UI.msel = 'portal';
    draw();
  });
const pictures = (page, n) =>
  page.waitForFunction(n => /** @type {any} */ (window).pictures >= n, n, { timeout: 60000 });
// The shaders in use, by number. (Those for shadows are made as the first shadow falls.)
const shaders = page =>
  page.evaluate(() =>
    T3.ren.info.programs.filter(p => p.type !== 'MeshDepthMaterial').map(p => p.id),
  );

module.exports = {
  'a battle finds its shaders made on the portal’s page, and nothing else is left of them': () =>
    withPage(opts, async page => {
      await streets(page);
      const before = await shaders(page);
      await portal(page);
      await page.waitForFunction(n => T3.ren.info.programs.length > n + 4, before.length, {
        timeout: 60000,
      });
      eq(await page.evaluate(() => D3), null, 'the scene they were made with');
      const made = await shaders(page);
      await page.click('[data-act="enter"]');
      await page.waitForFunction(() => D3 && D3.R === R);
      await drawn(page, 3);
      const late = (await shaders(page)).filter(id => !made.includes(id));
      eq(late, [], 'shaders made in the battle');
    }),
  'a trip into the Mist finds its shaders made on the Guild’s page': () =>
    withPage(opts, async page => {
      await streets(page);
      const before = await shaders(page);
      await page.evaluate(() => {
        Object.assign(S.res, { food: 200, wood: 200 });
        S.manaCrystals = 3000;
        UI.tab = 'wild';
        draw();
      });
      await page.waitForFunction(n => T3.ren.info.programs.length > n + 4, before.length, {
        timeout: 60000,
      });
      const made = await shaders(page);
      await page.evaluate(() => {
        UI.busy = false;
        fight(1, { kits: 1, lantern: true });
      });
      await page.waitForFunction(() => D3 && D3.R === R);
      await drawn(page, 3);
      const late = (await shaders(page)).filter(id => !made.includes(id));
      eq(late, [], 'shaders made in the Mist');
    }),
  'nothing is drawn ahead while a finger is on the page': () =>
    withPage({ ...opts, touch: true }, async page => {
      await streets(page);
      const finger = (/** @type {string} */ what) =>
        page.evaluate(
          what =>
            document.body.dispatchEvent(
              new PointerEvent(what, { pointerId: 7, bubbles: true, pointerType: 'touch' }),
            ),
          what,
        );
      await finger('pointerdown');
      await portal(page);
      // (Long enough for several steps, had it not waited.)
      await page.waitForTimeout(3000);
      const held = await page.evaluate(() => /** @type {any} */ (window).pictures);
      eq(held, 0, 'pictures drawn under the finger');
      await finger('pointerup');
      await pictures(page, 4);
    }),
  'portraits not drawn in time are drawn in the battle, one after another': () =>
    withPage(opts, async page => {
      await streets(page);
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
      });
      await page.waitForFunction(
        () =>
          document.querySelectorAll('#rparty .pfc').length === 3 &&
          document.querySelector('#rparty .main .pfc[data-close="yes"]'),
        null,
        { timeout: 60000 },
      );
      ok((await page.evaluate(() => /** @type {any} */ (window).pictures)) === 4, 'four pictures');
    }),
};
