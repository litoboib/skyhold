// Measures where each frame's time goes in the main scenes: the town in 3D, a dungeon level in
// 3D, the goblin town battle, a room, and the 2D island map. For each scene it reports:
//   frames   frames drawn in the measuring time
//   js ms    the game's own work per frame (moving, deciding, building the picture), in ms
//   draw ms  three.js drawing per frame (here the browser draws 3D in software, so this is far
//            slower than on a phone's graphics chip; compare it only between runs of this script)
//   calls    draw calls per frame: how many separate things the graphics chip is asked to draw
//            (the main cost on phones; fewer is better)
//   tris     triangles per frame
//   geos/tex geometries and textures held in graphics memory
// Usage: node scripts/perf.js            all scenes
//        node scripts/perf.js town       only scenes whose names contain "town"
//        PERF_SECS=5 node scripts/perf.js  measure longer (default 3 seconds each)
// The town and its people are the same every run (seeded), so runs compare well.
const { open, closeBrowser } = require('../tests/lib'),
  { SCENES } = require('../tests/scenes');

const SECS = +process.env.PERF_SECS || 3;

// Wraps requestAnimationFrame and the renderer, then counts for SECS seconds.
async function measure(page) {
  return page.evaluate(secs => {
    window.__perf = { frames: 0, js: 0, draw: 0, calls: 0, tris: 0, renders: 0 };
    if (!window.__perfWrapped) {
      window.__perfWrapped = true;
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb =>
        raf(t => {
          const a = performance.now();
          cb(t);
          window.__perf.js += performance.now() - a;
          window.__perf.frames++;
        });
    }
    if (window.T3 && T3.ren && !T3.ren.__perf) {
      const ren = T3.ren,
        render = ren.render.bind(ren);
      ren.__perf = true;
      ren.render = (scene, cam) => {
        const a = performance.now();
        render(scene, cam);
        const p = window.__perf;
        p.draw += performance.now() - a;
        p.calls += ren.info.render.calls;
        p.tris += ren.info.render.triangles;
        p.renders++;
      };
    }
    return new Promise(done =>
      setTimeout(() => {
        const p = window.__perf,
          n = Math.max(1, p.renders),
          f = Math.max(1, p.frames),
          mem = window.T3 && T3.ren ? T3.ren.info.memory : { geometries: 0, textures: 0 };
        done({
          frames: p.frames,
          'js ms': +((p.js - p.draw) / f).toFixed(2),
          'draw ms': +(p.draw / n).toFixed(1),
          calls: Math.round(p.calls / n),
          tris: Math.round(p.tris / n),
          geos: mem.geometries,
          tex: mem.textures,
        });
      }, secs * 1000),
    );
  }, SECS);
}

(async () => {
  const want = process.argv.slice(2),
    rows = {};
  for (const [name, go] of Object.entries(SCENES)) {
    if (want.length && !want.some(w => name.includes(w))) continue;
    const page = await open({ seed: 'perf', calm: true });
    try {
      await go(page);
      await page.waitForTimeout(1500); // let it settle (art loads, first frames)
      rows[name] = await measure(page);
    } catch (e) {
      rows[name] = { error: e.message.split('\n')[0] };
    }
    await page.done();
  }
  await closeBrowser();
  console.table(rows);
})();
