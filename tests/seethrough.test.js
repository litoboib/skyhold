// A skill button that covers an awake monster turns half see-through, on the flat map and in 3D, and
// still works (js/seethrough.js).
const { withPage, eq, ok } = require('./lib');
const { party } = require('./party');

// A tank leads, time standing still, every monster asleep and far away.
function start([party, flat]) {
  S.heroAsked = true;
  (0, eval)(`(${party})`)(1, 1, [0, 1, 2]);
  SET.t3d = !flat;
  SET.taught = { 'raid.teach.lead': 1 };
  fight(1);
  R.lead = R.units[0];
  Object.assign(R.lead, { mp: 1e4, scd: 0, wcd: 0 });
  R.speed = 0;
}
// Puts the first monster where the middle of the Shield Wall button is on the ground, or far off.
function stand(under) {
  const g = R.gobs[0],
    b = document.querySelector('#rwheel [data-ra="w:wall"]').getBoundingClientRect(),
    cv = byId('rcv').getBoundingClientRect(),
    px = b.left + b.width / 2 - cv.left,
    py = b.top + b.height / 2 - cv.top,
    v = R.vp,
    at =
      D3 && D3.R === R
        ? d3Ground(px, py)
        : { x: v.ox + (px * v.dpr) / v.sc, y: v.oy + (py * v.dpr) / v.sc };
  Object.assign(g, under ? at : { x: R.lead.x - 400, y: R.lead.y }, { spawnAt: 0, aggro: true });
  Object.assign(g, { hp: 1e6, max: 1e6, atk: 0, cd: 1e6, dead: false });
}
const thru = page =>
  page.evaluate(async () => {
    // (Where everyone stands on the screen is known from the next picture on.)
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    raidHud();
    return [...document.querySelectorAll('#rwheel .rwb.thru')].map(
      b => (b.dataset.ra || b.dataset.rx) + ' ' + getComputedStyle(b).opacity,
    );
  });

/** @type {Record<string, any>} */
module.exports = {};
for (const flat of [true, false])
  module.exports[
    `a skill button over an awake monster is half see-through and still works, ${flat ? 'on the flat map' : 'in 3D'}`
  ] = () =>
    withPage({ seed: 'thru', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await page.evaluate(start, [party.toString(), flat]);
      if (flat) await page.waitForFunction(() => R.vp);
      else await page.waitForFunction(() => D3?.R === R && D3.scr);
      eq(await thru(page), [], 'nobody near: every button solid');
      await page.evaluate(stand, true);
      eq(await thru(page), ['w:wall 0.45'], 'the one over the goblin');
      // It still works: a tap raises the shield.
      await page.evaluate(() => (R.speed = 1));
      await page.locator('#rwheel [data-ra="w:wall"]').tap();
      await page.waitForFunction(() => R.lead.wall > 0);
      await page.evaluate(() => (R.speed = 0));
      // Asleep, fallen or gone elsewhere: solid again.
      await page.evaluate(() => (R.gobs[0].aggro = false));
      eq(await thru(page), [], 'asleep');
      await page.evaluate(() => Object.assign(R.gobs[0], { aggro: true, dead: true }));
      eq(await thru(page), [], 'fallen');
      await page.evaluate(stand, false);
      eq(await thru(page), [], 'elsewhere');
      ok(!page.errors.length, page.errors.join(' | '));
    });
// How often the page is asked where a wheel button lies while the wheel is looked at ten times
// (first choosing the champion `sel`, if given: their wheel has other buttons).
const measured = (page, sel = -1) =>
  page.evaluate(sel => {
    const ask = Element.prototype.getBoundingClientRect;
    let n = 0;
    if (sel >= 0) R.sel = R.units[sel];
    Element.prototype.getBoundingClientRect = function () {
      if (this.matches('#rwheel .rwb')) n++;
      return ask.call(this);
    };
    try {
      for (let i = 0; i < 10; i++) raidHud();
    } finally {
      Element.prototype.getBoundingClientRect = ask;
    }
    return [n, document.querySelectorAll('#rwheel .rwb:not(.none)').length];
  }, sel);
module.exports[
  'where the buttons lie is measured once, and again when the screen or the wheel changes'
] = () =>
  withPage({ seed: 'thru', viewport: { width: 640, height: 360 }, touch: true }, async page => {
    await page.evaluate(start, [party.toString(), true]);
    await page.waitForFunction(() => R.vp);
    await page.evaluate(stand, true);
    eq(await thru(page), ['w:wall 0.45'], 'the one over the goblin');
    const buttons = await page.evaluate(
      () => document.querySelectorAll('#rwheel .rwb:not(.none)').length,
    );
    ok(buttons > 1, `the wheel has ${buttons} buttons`);
    eq((await measured(page))[0], 0, 'ten looks at the same wheel: nothing is measured');
    // A bigger screen: the buttons lie elsewhere, the goblin stands where it stood.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => innerWidth === 844 && byId('rcv').clientWidth > 700);
    eq(await thru(page), [], 'the button has moved off the goblin');
    await page.evaluate(stand, true);
    eq(await thru(page), ['w:wall 0.45'], 'and is see-through where it lies now');
    eq((await measured(page))[0], 0, 'measured once for the new size');
    // Someone else's wheel: other buttons.
    const [asked, others] = await measured(page, 1);
    eq(asked, others, 'another wheel is measured, once');
    ok(!page.errors.length, page.errors.join(' | '));
  });
