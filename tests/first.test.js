// The first screens a player meets: the start screen and what it says about the saved town, the
// page that asks for a sideways phone, making a hero, and the sound.
const { withPage, started, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 },
  LARGE = { width: 844, height: 390 };
const phone = viewport => ({ viewport, touch: true, seed: 'first' });
// The largest text in Settings.
const largest = page =>
  page.evaluate(() => {
    SET.ts = 1.3;
    applyTextSize();
  });

module.exports = {
  'a hero may be named in any alphabet, and the keyboard’s Done key puts it away': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      const why = async name => {
        await page.fill('#hname', name);
        return page.textContent('#hero .herr');
      };
      const names = ['Łucja', 'Şeyma', 'Анна', '美咲', 'Zoë', 'Jean-Luc', 'Ana Ríos'];
      for (const n of names) eq(await why(n), '', n);
      for (const n of ['R2D2', 'a--b', '<b>', '😀', '-Bo'])
        ok(/letters only/.test(await why(n)), n + ' is refused');
      await page.fill('#hname', 'Łucja');
      await page.focus('#hname');
      await page.keyboard.press('Enter');
      eq(await page.evaluate(() => document.activeElement?.id || ''), '', 'the keyboard is away');
      await page.tap('#hero [data-h=go]');
      eq(await page.evaluate(() => S.champs[0].name), 'Łucja', 'the hero');
    }),
  '“Not now” holds for this town only: a new town asks for its hero again': () =>
    withPage(phone(SMALL), async page => {
      const asks = () =>
        page.evaluate(() => (draw(), !!document.querySelector('#hero:not([hidden])')));
      await page.tap('#town');
      await page.waitForSelector('#hero:not([hidden])');
      await page.evaluate(() => document.querySelector('[data-h=later]').click());
      eq(await asks(), false, 'the same town does not ask twice');
      await page.evaluate(() => foundTown());
      eq(await asks(), true, 'the next town asks');
    }),
};
