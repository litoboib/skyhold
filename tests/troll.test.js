// The Granary Troll on the screen: his size beside a champion, his name and bar, no crown (that is
// the warchief's), how he bends at his moves, and his sack in the air. His rules: rules/troll.test.js.
/* global troll, seen */
const { withPage, ok, eq } = require('./lib'),
  { party } = require('./party');

// The troll awake in front of the party, the battle held still. `seen()` draws a picture and says
// what is there: heights, his lean, and what was written over the battle.
const scene = page =>
  page
    .evaluate(party => {
      eval(`(${party})(1, 1)`);
      startDungeon(1);
    }, String(party))
    .then(() => page.waitForFunction(() => D3 && D3.R === R))
    .then(() =>
      page.evaluate(() => {
        cancelAnimationFrame(R.raf);
        window.troll = R.gobs.find(g => g.mini);
        R.gobs = [troll];
        const [u] = R.units;
        Object.assign(troll, { x: u.x + 40, y: u.y - 50, aggro: true, spawnAt: 0, tgt: u });
        R.fog.vis.fill(1);
        // A champion's height as the phone app draws them. (The one-file game has other, taller bodies
        // for those whose models are kept apart: README, "3D art".)
        const CHAMPION = 1.15;
        const tall = o => {
          const box = new THREE.Box3();
          D3.figs.get(o).g.traverse(m => {
            if (!m.isSkinnedMesh) return;
            m.computeBoundingBox();
            box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
          });
          return box.getSize(new THREE.Vector3());
        };
        // (He bends by the clock on the wall, so a dozen pictures are drawn a little apart.)
        window.seen = (n = 12) => {
          const words = [],
            write = CanvasRenderingContext2D.prototype.fillText;
          CanvasRenderingContext2D.prototype.fillText = function (s, ...rest) {
            words.push(s);
            return write.call(this, s, ...rest);
          };
          try {
            for (let i = 0; i < n; i++) {
              if (i) for (const t = performance.now(); performance.now() < t + 60;);
              d3Draw();
            }
          } finally {
            CanvasRenderingContext2D.prototype.fillText = write;
          }
          const f = D3.figs.get(troll),
            [he, she] = [tall(troll), tall(u)];
          return {
            ...{ tall: he.y / CHAMPION, wide: Math.max(he.x, he.z) / Math.max(she.x, she.z) },
            ...{ lean: f.lean, crown: !!f.crown, named: words.includes('Granary Troll') },
          };
        };
      }),
    );

module.exports = {
  'he stands half as tall again as a champion and far broader, named, and wears no crown': () =>
    withPage(async page => {
      await scene(page);
      const r = await page.evaluate(() => seen());
      ok(r.tall > 1.5 && r.tall < 1.8, `${r.tall.toFixed(2)} times a champion's height`);
      ok(r.wide > 1.6, `${r.wide.toFixed(2)} times as broad`);
      eq([r.crown, r.named], [false, true], 'a crown, his name');
    }),

  'he rears back for a blow, bends over his stuck fists, and his sack flies': () =>
    withPage(async page => {
      await scene(page);
      const r = await page.evaluate(() => {
        const z = { x: troll.x, y: troll.y, radius: 60, from: R.t - 1.4, end: R.t + 0.3 };
        Object.assign(troll, { windup: z, act: 'slam', heads: 1 });
        const back = seen().lean;
        Object.assign(troll, { windup: null, daze: 2 });
        const down = seen().lean;
        troll.daze = 0;
        const up = seen().lean;
        // The sack is drawn over the battle in both views, 3D and flat.
        const fx = { k: 'sack', x: troll.x, y: troll.y, x2: troll.x + 80, y2: troll.y, t: 0.3 };
        const drawn = draw => {
          let n = 0;
          const was = CanvasRenderingContext2D.prototype.ellipse;
          CanvasRenderingContext2D.prototype.ellipse = function (...a) {
            n++;
            return was.apply(this, a);
          };
          draw();
          CanvasRenderingContext2D.prototype.ellipse = was;
          return n;
        };
        const flat = () => raidDrawFx(document.createElement('canvas').getContext('2d')),
          none = [drawn(() => seen(1)), drawn(flat)];
        R.fx = [{ ...fx, all: 0.6 }];
        return { back, down, up, sack: [drawn(() => seen(1)) - none[0], drawn(flat) - none[1]] };
      });
      ok(r.back < -0.3 && r.down > 0.5 && Math.abs(r.up) < 0.05, JSON.stringify(r));
      eq(r.sack, [2, 2], 'the sack and its shadow, in 3D and flat');
    }),
};
