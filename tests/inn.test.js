// The Budget Inn's screen on a small sideways phone (its rules: tests/rules/inn.test.js).
const { withPage, eq, ok } = require('./lib');

const phone = { seed: 'inn', viewport: { width: 640, height: 360 }, touch: true, clock: true };

module.exports = {
  'the inn shows who sleeps where, why not in a bed, and what the next level asks for': () =>
    withPage(phone, async page => {
      const [cook, guest, broke] = await page.evaluate(() => {
        S.heroAsked = true;
        SET.t3d = false;
        SET.town = 'map';
        summon();
        S.tripsHome = 2;
        S.manaCrystals = 600;
        Object.assign(S.res, { wood: 200, stone: 140 });
        const [cook, guest, broke] = S.champs;
        resident(cook).coin = resident(broke).coin = 0;
        resident(guest).coin = 70;
        S.lodge.chefs = [];
        S.lodge.rooms = [];
        lodgeFix();
        // The evening comes: one of them can pay for a bed.
        const d = new Date(worldNow());
        d.setHours(19, 0, 0, 0);
        S.hapT = d.getTime();
        setWorld(S.hapT + 36e5);
        hapTick();
        UI.view = 'game';
        UI.tab = 'lodge';
        draw();
        return S.champs.map(c => c.name);
      });
      const text = () => page.evaluate(() => byId('lodge').innerText),
        row = name =>
          page.evaluate(
            n =>
              [...document.querySelectorAll('.ch.rm')]
                .find(e => e.querySelector('b')?.textContent === n)
                ?.innerText.replace(/\s+/g, ' '),
            name,
          );
      ok(
        (await row(guest)).includes('◆ 50'),
        'a night paid out of seventy crystals: ' + (await row(guest)),
      );
      const why = await page.evaluate(() => t('lodge.why.poor', { cost: INN.night }));
      ok((await row(broke)).includes(why), 'why the stable: ' + (await row(broke)));
      ok(
        (await text()).includes(await page.evaluate(() => t('lodge.trips', { have: 2, need: 3 }))),
        'trips',
      );
      ok(await page.isDisabled('[data-la=up]'), 'not enough trips');
      // A champion of the party takes the kitchen.
      await page.click('[data-cf="0"]');
      await page.click(`[data-hc="${cook}"]`);
      eq(await page.evaluate(() => [S.lodge.chefs, S.champs.length]), [[cook], 3], 'the cook');
      eq(await row(cook), undefined, 'the cook no longer sleeps in the stable');
      // The third trip home.
      await page.evaluate(() => {
        S.tripsHome = 3;
        draw();
      });
      await page.click('[data-la=up]');
      eq(
        await page.evaluate(() => [
          S.lodge.lv,
          document.querySelectorAll('.ch.rm').length,
          S.manaCrystals,
          document.documentElement.scrollWidth <= innerWidth,
          [...document.querySelectorAll('.party')].every(e => e.scrollWidth <= e.clientWidth + 1),
        ]),
        [2, 11, 0, true, true],
        'ten beds and the one in the stable, paid, nothing past the sides',
      );
    }),
};
