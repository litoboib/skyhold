// Can a phone carry the trial of a big land (js/bigland.js, docs/proposals/BIG_LAND.md)? Walks a
// party across it, a picture for every 1/30 second of the game's time, and across today's Mist
// three times, which takes about as long. For each it reports:
//   open ms    from the call to the first picture finished (the town's 3D already loaded)
//   work ms    the processor's work for a picture: rules, screen and handing it to the chip
//              (the middle one, the 95th of a hundred, and the longest: the worst freeze)
//   soft ms    the software picture-maker used here in place of a graphics chip (far slower than a
//              phone's chip: only for comparing the two lands)
//   calls/tris the most things and triangles asked for in one picture
//   heap       the script's memory in MB after a clean-up, at the start and after each round
//              (the lists of times kept here add about 0.2 MB a round)
//   geos/tex   shapes and pictures in graphics memory after each round
// Usage: node scripts/biglandperf.js                    the processor 4 times slower, all cases
//        node scripts/biglandperf.js land medium 844x390   only the cases with these words
//        MEMORY=1 node scripts/biglandperf.js land ...  there and back four times, at full speed
//        MEMORY=1 ROUNDS=8 node scripts/biglandperf.js land ...   eight times
//        FAR=1 node scripts/biglandperf.js land ...     with the camera that draws back
//        TEST_SLOW=6 SEED=2 node scripts/biglandperf.js    slower still, another land
if (!process.env.MEMORY) process.env.TEST_SLOW ||= '4';
process.env.TEST_QUALITY ||= 'full';
/* global P */
const { open, newGame, wait3d, closeBrowser } = require('../tests/lib');

async function walk(page, land, gfx, seed) {
  await newGame(page, 4);
  await page.evaluate(gfx => {
    SET.gfx = gfx;
    SET.town = 'walk';
    UI.busy = false;
    draw();
  }, gfx);
  await wait3d(page);
  await page.waitForTimeout(1500);
  const cdp = await page.context().newCDPSession(page),
    heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return +((await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6).toFixed(1);
    };
  await page.evaluate(
    async ([land, seed, back]) => {
      const mod = land ? await import('/js/bigland3d.js') : null,
        px = new Uint8Array(4),
        finish = () => {
          const gl = T3.ren.getContext();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        },
        a = performance.now();
      if (mod) {
        mod.openBigLand(seed);
        mod.FAR.on = back;
      } else {
        S.res.food = S.res.wood = 60;
        S.manaCrystals = 1000;
        fight(1, { kits: 2, lantern: true });
      }
      cancelAnimationFrame(R.raf); // (the pictures are asked for here, one by one)
      d3Draw();
      finish();
      const P = (window.P = {
        open: performance.now() - a,
        work: [],
        slow: [],
        soft: [],
        calls: 0,
        tris: 0,
      });
      P.finish = finish;
      byItself(R, false);
      R.units.forEach(u => {
        u.hp = u.max = 1e6;
        u.dmg *= 6;
      });
      const L = R.lead || R.units[0],
        home = { x: L.x, y: L.y },
        far = (land ? R.map.land.sites : R.map.camps)
          .map(s => ({ x: s.x, y: s.y, d: Math.hypot(s.x - L.x, s.y - L.y) }))
          .sort((a, b) => b.d - a.d)[0];
      P.ends = [far, home];
      P.leg = 0;
      P.legs = [];
      P.t0 = R.t;
    },
    [land, seed, !!process.env.FAR],
  );
  const start = await heap();
  let after = null;
  const run = (legs, most) =>
    page.evaluate(
      async ([legs, most]) => {
        const until = performance.now() + most,
          chan = new MessageChannel(),
          breath = () =>
            new Promise(go => ((chan.port1.onmessage = go), chan.port2.postMessage(0)));
        let n = 0;
        while (P.leg < legs && performance.now() < until) {
          const L = R.lead,
            to = P.ends[P.leg % 2];
          if (Math.hypot(L.x - to.x, L.y - to.y) < 90) {
            P.legs.push(Math.round(R.t - P.t0));
            P.t0 = R.t;
            P.leg++;
            continue;
          }
          if (!R.dest) {
            R.dest = { x: to.x, y: to.y };
            R.pace = Math.min(...R.units.map(u => u.spd)) * 0.95;
          }
          // (Filling in the pixels in software would take most of the time and says nothing of a
          // phone, so only every 20th picture is really filled in. All else is done for each.)
          const gl = T3.ren.getContext(),
            real = n % 20 === 0;
          if (!real) gl.enable(gl.RASTERIZER_DISCARD);
          const a = performance.now();
          // (as the battle's own loop does: a save has a turn of its own, after the picture)
          picture.on = true;
          raidStep(1 / 30);
          const owed = saveOwed(),
            mid = performance.now();
          if (n++ % 3 === 0) raidHud();
          d3Draw();
          const b = performance.now();
          if (b - a > 33.4 && n > 30) {
            const { programs, memory } = T3.ren.info;
            P.slow.push({
              n,
              rules: Math.round(mid - a),
              screen: Math.round(b - mid),
              programs: programs.length,
              geos: memory.geometries,
              tex: memory.textures,
              land: D3.land && { ...D3.land.stats },
            });
          }
          if (real) P.finish();
          P.work.push(b - a);
          if (owed) save();
          if (real) P.soft.push(performance.now() - b);
          gl.disable(gl.RASTERIZER_DISCARD);
          P.calls = Math.max(P.calls, T3.ren.info.render.calls);
          P.tris = Math.max(P.tris, T3.ren.info.render.triangles);
          // (and the page itself is only shown now and then, for the same reason)
          if (real) await breath();
        }
        const { geometries, textures } = T3.ren.info.memory;
        return {
          leg: P.leg,
          n: P.work.length,
          geometries,
          textures,
          at: [R.lead.x | 0, R.lead.y | 0],
          over: R.over,
        };
      },
      [legs, most],
    );
  // (Slowed down, one crossing gives thousands of pictures to judge the time by. Memory is what
  // MEMORY=1 is for: there and back four times, at the machine's own speed.)
  const twice = !!process.env.MEMORY,
    rounds = +(process.env.ROUNDS || 4),
    legs = twice
      ? land
        ? Array.from({ length: rounds }, (_, i) => 2 * i + 2)
        : [6, 12]
      : land
        ? [1]
        : [3];
  for (let i = 0; i < legs.length; i++) {
    let r;
    const end = Date.now() + 240000;
    do {
      r = await run(legs[i], 8000);
    } while (r.leg < legs[i] && Date.now() < end && !r.over);
    r.heap = await heap();
    after = after ? [...after, r] : [r];
  }
  if (process.env.SHOW)
    for (const x of await page.evaluate(() => P.slow)) console.log(JSON.stringify(x));
  const out = await page.evaluate(() => {
    const of = (l, p) => +[...l].sort((a, b) => a - b)[Math.floor((l.length - 1) * p)].toFixed(1);
    return {
      'open ms': Math.round(P.open),
      pictures: P.work.length,
      'work ms': of(P.work, 0.5),
      '95%': of(P.work, 0.95),
      // (the first second is opening, counted there)
      worst: of(P.work.slice(30), 1),
      'over 33': P.work.slice(30).filter(x => x > 33.4).length,
      'soft ms': of(P.soft, 0.5),
      calls: P.calls,
      tris: P.tris,
      'legs s': P.legs.join(' '),
    };
  });
  return {
    ...out,
    heap: [start, ...after.map(r => r.heap)].join(' > '),
    'geos/tex': after.map(r => `${r.geometries}/${r.textures}`).join(' > '),
  };
}

(async () => {
  const want = process.argv.slice(2),
    rows = {};
  for (const size of ['844x390', '840x640'])
    for (const gfx of ['low', 'medium'])
      for (const land of ['mist', 'land']) {
        const name = `${land} ${gfx} ${size}`;
        if (want.some(w => !name.split(' ').includes(w))) continue;
        const [width, height] = size.split('x').map(Number),
          page = await open({ seed: 'perf', viewport: { width, height }, touch: true });
        try {
          rows[name] = await walk(page, land === 'land', gfx, +(process.env.SEED || 1));
          if (page.errors.length) rows[name].errors = page.errors[0];
        } catch (e) {
          rows[name] = { error: e.message.split('\n')[0] };
        }
        await page.done();
      }
  await closeBrowser();
  for (const [k, r] of Object.entries(rows)) console.log(k, JSON.stringify(r));
})();
