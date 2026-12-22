// All battle fixtures use Goblin Town. Each browser context has its own save.
const { withPage, eq, started } = require('./lib');

const phone = { seed: 'tactics', viewport: { width: 640, height: 360 }, touch: true };
function setup() {
  SET.t3d = false;
  SET.town = 'map';
  saveSet();
  S.heroAsked = true;
  summon();
  return S.champs.map(c => c.name);
}

module.exports = {
  'party choices fit a phone, persist and leave portrait order alone': () =>
    withPage(phone, async page => {
      const names = await page.evaluate(setup);
      const defaults = await page.evaluate(() => {
        document.querySelector('[data-go="party"]').click();
        return partyPlan({ formation: 'unknown', priority: null });
      });
      eq(defaults, { formation: 'ranks', priority: 'assist' }, 'fallback');
      for (const key of ['arc', 'finish', 'wedge', 'guard']) {
        await page.locator(`[data-choice="${key}"]`).tap();
        eq(await page.locator(`[data-choice="${key}"]`).getAttribute('aria-pressed'), 'true', key);
      }
      const layout = await page.evaluate(() => [
        [...document.querySelectorAll('.plan-options button')].every(b => {
          const r = b.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth;
        }),
        document.querySelectorAll('.pform .ccp').length,
      ]);
      eq(layout, [true, 3], 'controls and role labels'); // a party of PARTY_MAX
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [partyPlan(S), S.champs.map(c => c.name)]),
        [{ formation: 'wedge', priority: 'guard' }, names],
        'saved plan and roster',
      );
    }),
};
