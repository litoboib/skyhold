// The Granary Troll on the screen: his size beside a champion, his name and bar, no crown (that is
// the warchief's), how he bends at his moves, and his sack in the air. His rules: rules/troll.test.js.
/* global troll, seen */
const { withPage, ok, eq } = require('./lib'),
  { party } = require('./party');

// The troll awake in front of the party, the battle held still. `seen()` draws a picture and says
// what is there: heights, his lean, and what was written over the battle.
const scene = (page, own = false) =>
  page
    .evaluate(party => {
      eval(`(${party})(1, 1)`);
      startDungeon(1);
    }, String(party))
    .then(() => page.waitForFunction(() => D3 && D3.R === R))
    .then(() => own && page.waitForFunction(() => T3.rigs?.['granary-troll']))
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
            he = tall(troll);
          return {
            ...{ tall: he.y / CHAMPION, wide: Math.max(he.x, he.z) },
            ...{ lean: f.lean, crown: !!f.crown, named: words.includes('Granary Troll') },
          };
        };
      }),
    );

// With his stand-in body (the one-file game has no other), and with his own model.
const standIn = { init: () => (window.SKYHOLD_PACKS = {}) },
  model = {
    init: () => (window.SKYHOLD_PACKS = { 'granary-troll': '/assets/packs/granary-troll.glb' }),
  };

module.exports = {
  'he stands half as tall again as a champion and far broader, named, and wears no crown': () =>
    withPage(standIn, async page => {
      await scene(page);
      const r = await page.evaluate(() => seen());
      ok(r.tall > 1.5 && r.tall < 1.8, `${r.tall.toFixed(2)} times a champion's height`);
      ok(r.wide > 1, `${r.wide.toFixed(2)} broad (a champion with their arms down is about 0.6)`);
      eq([r.crown, r.named], [false, true], 'a crown, his name');
    }),

  'he rears back for a blow, bends over his stuck fists, and his sack flies': () =>
    withPage(standIn, async page => {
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

  'his own model takes the stand-in’s place, and has a move for each thing he does': () =>
    withPage(model, async page => {
      await scene(page, true);
      const r = await page.evaluate(() => {
        const look = seen(3),
          fig = () => D3.figs.get(troll),
          out = {},
          mark = { x: troll.x, y: troll.y, radius: 60, from: R.t - 1, end: R.t + 0.5 };
        const now = (name, how) => {
          Object.assign(troll, { windup: null, aim: null, charge: null, daze: 0, act: '' }, how);
          seen(2);
          out[name] = [fig().cur, Math.round(fig().act[fig().cur].time * 10) / 10];
        };
        troll.heads = 1;
        now('idle', {});
        now('slam', { windup: mark, act: 'slam' });
        now('stuck', { daze: 2, act: 'slam' });
        now('sack', { windup: mark, act: 'sack' });
        now('charge', { aim: mark });
        now('run', { aim: mark, charge: {} });
        now('blow', { lgAt: R.t, lgA: 1 });
        R.t += 5;
        raidHurtGob(troll, 1e9, null, '');
        seen(75);
        R.t += 2; // (his last blow's flash is long over)
        seen(2);
        out.dead = [fig().cur, fig().still];
        // One body in the battle, not two.
        const bodies = D3.scene.children.filter(o => o === fig().g || o.children[0] === fig().o);
        return { own: fig().own, look, out, bodies: bodies.length };
      });
      ok(r.own, 'his own model');
      ok(r.look.tall > 1.4 && r.look.tall < 1.9, `${r.look.tall.toFixed(2)} champions tall`);
      ok(r.look.named && !r.look.crown, 'named, no crown');
      const { idle, slam, stuck, sack, charge, run, blow, dead } = r.out;
      eq(
        [idle[0], slam[0], stuck, sack[0], charge[0], run[0], blow[0], dead],
        ['idle', 'slam', ['slam', 2.2], 'throw', 'roar', 'run', 'attack', ['death', true]],
        JSON.stringify(r.out),
      );
      ok(slam[1] > 0.8 && slam[1] < 1.6 && sack[1] > 2.5, JSON.stringify(r.out));
      eq(r.bodies, 1, 'bodies');
    }),
};
