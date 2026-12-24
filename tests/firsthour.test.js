// The first hour, as a newcomer meets it by touch on a sideways phone: the next step is always in
// sight, and what the guide says to tap is what the buttons are called.
const { withPage, inStreets, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 },
  LARGE = { width: 844, height: 390 };
const phone = viewport => ({ viewport, touch: true, seed: 'first hour' });
// Whether a finger in the middle of this button lands on it, without scrolling first.
const inReach = (page, q) =>
  page.evaluate(q => {
    const b = [...document.querySelectorAll(q)].find(e => e.checkVisibility());
    if (!b) return 'no ' + q;
    const r = b.getBoundingClientRect(),
      at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return b.contains(at) && r.bottom <= innerHeight ? true : 'out of sight: ' + q;
  }, q);
const textSize = (page, ts) =>
  page.evaluate(ts => {
    SET.ts = ts;
    applyTextSize();
  }, ts);

module.exports = {
  'the button that starts the town is in sight on the hero page, and so is why it waits': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      await page.waitForSelector('#hero:not([hidden])');
      for (const size of [SMALL, LARGE])
        for (const ts of [1, 1.3]) {
          await page.setViewportSize(size);
          await textSize(page, ts);
          eq(await inReach(page, '#hero [data-h=go]'), true, `${size.width}, text ${ts}`);
        }
      await textSize(page, 1);
      await page.setViewportSize(SMALL);
      await page.tap('#hero [data-h=role][data-v=damage]');
      const why = await page.evaluate(() => {
        const e = document.querySelector('#hero .herr'),
          r = e.getBoundingClientRect();
        return [e.textContent, e.contains(document.elementFromPoint(r.left + 5, r.top + 5))];
      });
      eq(why, [await page.evaluate(() => t('hero.why.class')), true], 'the reason, in sight');
    }),
  'the fight comes first on the portal’s page, and its button is in sight on a small phone': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      await page.tap('#hero [data-h=go]');
      await page.evaluate(() => {
        SET.town = 'map';
        UI.msel = 'portal';
        draw();
      });
      for (const size of [SMALL, LARGE]) {
        await page.setViewportSize(size);
        const r = await page.evaluate(() => {
          const top = q => document.querySelector('#island .ip ' + q).getBoundingClientRect().top;
          return top('[data-act=enter]') < top('.mistOffer');
        });
        ok(r, 'the fight above the trips, ' + size.width);
        eq(await inReach(page, '#island .ip [data-act=enter]'), true, 'at ' + size.width);
      }
    }),
  'the guide’s first step names buttons that are there, all the way into the fight': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      await page.tap('#hero [data-h=go]');
      await inStreets(page);
      const says = await page.textContent('#fsay');
      const tapNamed = async (q, name) => {
        ok(says.includes(name), `the guide says “${name}”: ${says}`);
        await page.locator(q).filter({ hasText: name }).tap();
      };
      await tapNamed('#tbar button', 'Places');
      await tapNamed('.sqDestination', 'Dungeon portal');
      await page.locator('#tpan [data-ta=to][data-tv=portal]').tap({ timeout: 90000 });
      await tapNamed('#island .ip button', 'Enter the goblin town');
      await page.waitForFunction(() => !!R && R.mode === 'raid', null, { timeout: 30000 });
    }),
};
