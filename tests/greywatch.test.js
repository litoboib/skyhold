// Greywatch Rise on the page (an area on trial, ROAD_TRIALS in js/roadtable.js): with ?road=greywatch the South
// Gate leads there, its chart shows its own name and ways and no stop of the goblin road, and it is drawn.
// What it is by the rules: tests/rules/greywatch.test.js.
const { withPage, newGame, ok, eq } = require('./lib');
const opts = {
  seed: 'greywatch',
  query: '?road=greywatch',
  viewport: { width: 640, height: 360 },
  touch: true,
};
const inside = page =>
  page.evaluate(() => {
    const d = document.querySelector('#roadChart');
    return (
      !!d?.open &&
      [...d.querySelectorAll('button')].every(b => {
        const r = b.getBoundingClientRect();
        return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      })
    );
  });
module.exports = {
  'the South Gate leads to Greywatch Rise: its chart, its ways, and home from its way out': () =>
    withPage(opts, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
      });
      await newGame(page, 2);
      await page.tap('.roadGate');
      const gate = await page.evaluate(() => {
        const d = document.querySelector('#roadChart');
        return [
          d.querySelector('h2').textContent,
          d.querySelectorAll('[data-stop]').length,
          d.querySelector('footer span').textContent === t('field.road.trial'),
        ];
      });
      eq(JSON.stringify(gate), JSON.stringify(['Greywatch Rise', 0, true]), 'at the gate');
      for (const [width, height] of [
        [640, 360],
        [844, 390],
        [840, 634],
      ]) {
        await page.setViewportSize({ width, height });
        ok(await inside(page), 'the chart at the gate fits ' + width);
      }
      await page.tap('[data-do=go]');
      await page.waitForFunction(
        () => R?.road?.trial === 'greywatch' && !!document.querySelector('[data-road=map]'),
      );
      await page.tap('[data-road=map]');
      const ways = await page.evaluate(() =>
        [...document.querySelectorAll('#roadChart footer button')].map(b => b.textContent).join(),
      );
      eq(ways, 'Walk to circle,West trail,Cart ruts,Dig end', 'its ways');
      for (const [width, height] of [
        [844, 390],
        [640, 360],
      ]) {
        await page.setViewportSize({ width, height });
        ok(await inside(page), 'the chart on the rise fits ' + width);
      }
      await page.tap('[data-do=side]');
      ok(await page.evaluate(() => !!R.dest), 'told to, they set off for the dig end');
      // At the way out (an empty land): no way on, only home.
      await page.evaluate(() => {
        R.gobs = [];
        R.dest = null;
        R.units.forEach(u => Object.assign(u, R.map.exit, { calm: RAID.calm }));
      });
      await page.waitForFunction(() => !!document.querySelector('[data-road=home]'));
      ok(await page.evaluate(() => !document.querySelector('[data-road=next]')), 'no way on');
      await page.tap('[data-road=home]');
      await page.waitForFunction(() => !R && !S.road.run);
      eq(await page.evaluate(() => S.road.circles.length + ' ' + S.road.reached), '0 undefined');
    }),
};
