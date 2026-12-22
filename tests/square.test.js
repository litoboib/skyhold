// The Stonebridge preview (js/square3d.js): turned on in Settings, it opens from the Town's
// streets, shows the Great Square with the owner's models (from assets/packs/town-*.glb, or grey
// shapes in the single file), and your champion walks it by the town's rules.
const { withPage, newGame, wait3d, ok, eq, noErrors } = require('./lib');

// (A new game is made upright, as the other tests do, then the phone turns sideways.)
const SIDEWAYS = { width: 844, height: 390 };
// A new game in the Town's streets in 3D, with the preview turned on.
async function intoSquare(page) {
  await newGame(page);
  await page.setViewportSize(SIDEWAYS);
  await page.evaluate(() => {
    SET.sq = true;
    UI.tab = 'town';
    draw();
  });
  await wait3d(page);
  await page.evaluate(() => draw());
  await page.click('[data-ta="sq"]');
  await page.waitForFunction(() => SQ.open && SQ.loaded >= SQ.loading, null, { timeout: 60000 });
}

module.exports = {
  'the preview is turned on and off in Settings': () =>
    withPage(async page => {
      // Settings opens from the lobby.
      await page.click('#lset');
      ok(!(await page.isChecked('#ssq')), 'off at first');
      await page.check('#ssq');
      await page.click('#sdone');
      await newGame(page);
      await page.evaluate(() => {
        UI.tab = 'town';
        draw();
      });
      await wait3d(page);
      await page.evaluate(() => draw());
      ok(await page.locator('[data-ta="sq"]').isVisible(), 'the Stonebridge button shows');
      await page.evaluate(() => {
        SET.sq = false;
        draw();
      });
      eq(await page.locator('[data-ta="sq"]').count(), 0, 'Stonebridge buttons when off');
      noErrors(page);
    }),

  'the Great Square opens with its models and closes back to town': () =>
    withPage(async page => {
      await intoSquare(page);
      const got = await page.evaluate(() => ({
        standIns: Object.keys(SQ.standIns).length,
        loaded: SQ.loaded,
        loading: SQ.loading,
        canvas: document.querySelector('#sqv canvas') !== null,
      }));
      ok(got.canvas, 'the 3D view is in the preview');
      // The town redrawn under the preview (as the game's timers do) leaves the 3D view there.
      await page.evaluate(() => draw());
      ok(
        await page.evaluate(() => document.querySelector('#sqv canvas') !== null),
        'the 3D view stays in the preview when the town redraws',
      );
      if (process.env.TEST_DIST)
        // The single file has no models: grey shapes stand in for all of them.
        eq([got.loading, got.standIns > 20], [0, true], 'models and stand-ins in the single file');
      else
        eq(
          [got.loading, got.loaded, got.standIns],
          [29, 29, 0],
          'models (and the blacksmith) loaded',
        );
      await page.click('#sqback');
      await page.waitForFunction(() => !SQ.open && document.querySelector('#townwalk canvas#t3c'));
      noErrors(page);
    }),

  'your champion walks round the stalls and up the Grand Stair': () =>
    withPage(async page => {
      await intoSquare(page);
      // Walks in steps of a twentieth of a second until there, without waiting on the screen.
      const arrive = () =>
        page.evaluate(() => {
          for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
          return { x: SQ.x, z: SQ.z, y: heightAt(SQ.x, SQ.z), left: SQ.path.length };
        });
      // A tap on the screen above your champion: they set off there.
      const start = await page.evaluate(() => [SQ.x, SQ.z]);
      await page.mouse.click(600, 140);
      ok(await page.evaluate(() => SQ.path.length > 0), 'a way to the tap');
      const tapped = await arrive();
      ok(Math.hypot(tapped.x - start[0], tapped.z - start[1]) > 2, 'walked after a tap');
      // Up the Grand Stair to the terrace, round whatever is in the way.
      await page.evaluate(() => (SQ.path = route(SQ.x, SQ.z, 0, -28)));
      const top = await arrive();
      ok(
        top.y === 2.4 && Math.hypot(top.x, top.z + 28) < 0.5,
        'on the terrace: ' + JSON.stringify(top),
      );
      // The arrow keys walk too.
      const before = await page.evaluate(() => SQ.z);
      await page.keyboard.down('ArrowDown');
      await page.waitForFunction(z => SQ.z > z + 0.5, before, { timeout: 30000 });
      await page.keyboard.up('ArrowDown');
      ok(!(await page.evaluate(() => SQ.dir)), 'stopped when the key was let go');
      noErrors(page);
    }),

  'the blacksmith keeps the smithy and greets your champion': () =>
    withPage(async page => {
      await intoSquare(page);
      if (process.env.TEST_DIST) {
        // The single file has no models, so no shopkeepers either.
        eq(await page.evaluate(() => SQ.keepers.length), 0, 'no keepers in the single file');
        return noErrors(page);
      }
      const at = await page.evaluate(() => {
        const p = SQ.keepers[0];
        return {
          n: SQ.keepers.length,
          model: p.k.model,
          idle: p.act.idle.isRunning(),
          x: p.holder.position.x,
          z: p.holder.position.z,
          tall: new THREE.Box3().setFromObject(p.holder).getSize(new THREE.Vector3()).y,
          you: new THREE.Box3().setFromObject(SQ.fig.g).getSize(new THREE.Vector3()).y,
        };
      });
      eq([at.n, at.model, at.idle], [1, 'npc-blacksmith', true], 'the blacksmith stands');
      ok(
        Math.abs(at.tall - at.you) < 0.15 * at.you,
        'as tall as your champion: ' + JSON.stringify(at),
      );
      // In the smithy: its building, not the street, is where he stands.
      ok(await page.evaluate(({ x, z }) => blocked(x, z), at), 'inside the smithy');
      // Walk up to the smithy's front: he nods.
      await page.evaluate(({ x, z }) => {
        SQ.path = route(SQ.x, SQ.z, x, z + 3.2);
        for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
      }, at);
      await page.waitForFunction(() => SQ.keepers[0].act.hello.isRunning(), null, {
        timeout: 15000,
      });
      noErrors(page);
    }),
};
