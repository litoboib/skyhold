const { withPage, eq } = require('./lib');

module.exports = {
  'the leader can aim from the wheel without selecting a champion or showing idle rings': () =>
    withPage({ seed: 'wheel-preview', viewport: { width: 360, height: 640 } }, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        fight(1);
        R.speed = 0;
        R.lead = R.units.find(u => u.c.role === 'tank');
        raidSelect(null);
      });
      const button = page.locator('#rwheel [data-ra="c:sweep"]');
      await button.hover();
      await page.mouse.down();
      const box = await button.boundingBox();
      await page.mouse.move(box.x + box.width / 2 - 40, box.y + box.height / 2);
      const result = await page.evaluate(() => {
        // Both cameras use this drawing routine. Sample either side of the caster
        // to check the visible half circle, not just the preview's state.
        const sides = () => {
          const ctx = document.createElement('canvas').getContext('2d');
          ctx.translate(100 - R.lead.x, 75 - R.lead.y);
          raidDrawRings(ctx);
          return [70, 130].map(x => ctx.getImageData(x, 75, 1, 1).data[3] > 0);
        };
        const aimed = sides();
        const tank = R.lead;
        R.lead = R.units.find(u => u.c.role === 'healer');
        const stale = sides();
        const preview = R.pv;
        R.pv = null;
        const idle = sides();
        R.pv = preview;
        R.lead = tank;
        return [!R.sel, aimed, stale, idle];
      });
      await page.mouse.up();
      eq(
        result,
        [true, [true, false], [false, false], [false, false]],
        'leader aim, stale and idle rings',
      );
    }),
};
