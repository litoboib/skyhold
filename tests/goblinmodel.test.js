// The ordinary goblin's own model (assets/packs/goblin.glb): it takes the place of the body all
// goblins share, stands smaller than a champion, and steps, strikes and falls (js/ownmoves.js).
/* global gob, other, tick */
const { withPage, ok, eq } = require('./lib'),
  { party } = require('./party');

module.exports = {
  'a goblin has its own model, a smaller one than a champion; the other kinds keep their body':
    () =>
      withPage(
        { init: () => (window.SKYHOLD_PACKS = { goblin: '/assets/packs/goblin.glb' }) },
        async page => {
          await page.evaluate(p => {
            eval(`(${p})(1, 1)`);
            startDungeon(1);
          }, String(party));
          await page.waitForFunction(() => D3 && D3.R === R && T3.rigs?.goblin);
          const r = await page.evaluate(() => {
            cancelAnimationFrame(R.raf);
            window.gob = R.gobs.find(g => g.k === 'goblin');
            window.other = R.gobs.find(g => g.k === 'goblin_archer');
            R.gobs = [gob, other];
            const [u] = R.units;
            Object.assign(gob, { x: u.x + 60, y: u.y - 40, aggro: true, spawnAt: 0 });
            Object.assign(other, { x: u.x - 60, y: u.y - 40, aggro: true, spawnAt: 0 });
            R.fog.vis.fill(1);
            // The battle's clock and the goblin's steps, by hand: dt seconds on, `by` level units along.
            window.tick = (n, by = 0) => {
              for (let i = 0; i < n; i++) {
                R.t += 0.05;
                gob.x += by;
                d3Pose(gob, D3.figs.get(gob), 0.05, 0.05);
              }
              const f = D3.figs.get(gob);
              f.g.updateMatrixWorld(true);
              const box = new THREE.Box3();
              f.g.traverse(m => {
                if (!m.isSkinnedMesh) return;
                m.computeBoundingBox();
                box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
              });
              return { clip: f.cur, tall: box.max.y - box.min.y };
            };
            d3Draw();
            const stand = tick(4),
              own = [gob, other].map(g => !!D3.figs.get(g).own),
              walk = tick(8, 1.5).clip,
              run = tick(12, 3.5).clip;
            Object.assign(gob, { lgAt: R.t, lgA: 0 });
            const hit = tick(4).clip,
              after = tick(12).clip;
            gob.dead = true;
            const falls = tick(30);
            return { stand, own, walk, run, hit, after, falls };
          });
          eq(r.own, [true, false], 'the goblin, the archer');
          ok(
            r.stand.tall > 0.8 && r.stand.tall < 1.05,
            `${r.stand.tall.toFixed(2)} tall (a champion: 1.15)`,
          );
          eq(
            [r.stand.clip, r.walk, r.run, r.hit, r.after],
            ['idle', 'walk', 'run', 'attack', 'idle'],
          );
          ok(
            r.falls.clip === 'death' && r.falls.tall < 0.5,
            `it lies flat: ${r.falls.tall.toFixed(2)}`,
          );
        },
      ),
};
