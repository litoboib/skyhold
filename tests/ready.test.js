// The figures of a trip's monsters are built before anyone can see them (soonSeen in
// js/delve3dready.js): the nearest of every kind with the first picture, with its shape and its shaders,
// and the others one in each picture as the party comes near.
const { withPage, newGame, wait3d, eq, ok } = require('./lib');

module.exports = {
  'no monster of the Mist, no shape of its kind and no shader is built once it is in sight': () =>
    withPage({ viewport: { width: 640, height: 360 }, seed: 'ready' }, async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        SET.town = 'walk';
        draw();
      });
      await wait3d(page);
      const r = await page.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        cancelAnimationFrame(R.raf); // (the pictures are asked for here, one by one)
        // (All is done for each picture but filling in its pixels: that takes long without a chip.)
        const gl = T3.ren.getContext();
        gl.enable(gl.RASTERIZER_DISCARD);
        d3Draw();
        const kind = g => [g.family, g.k, !!g.boss].join(),
          has = new Set([...D3.figs.keys()].map(kind)),
          without = [...new Set(R.gobs.map(kind))].filter(k => !has.has(k)),
          shaders = T3.ren.info.programs.length,
          shapes = Object.keys(T3.cgeo || {}).filter(k => k.startsWith('beast')).length,
          late = [];
        let met = 0,
          most = 0;
        const known = new Set();
        byItself(R, false);
        for (const u of R.units) Object.assign(u, { hp: 1e6, max: 1e6 });
        // To the four nearest camps, at the pace the party walks.
        const L = R.lead,
          camps = [...R.map.camps].sort((a, b) => rdist(a, L) - rdist(b, L)).slice(0, 4);
        for (const camp of camps)
          for (let i = 0; i < 700 && rdist(L, camp) > 60; i++) {
            if (!R.dest) Object.assign(R, { dest: { x: camp.x, y: camp.y }, pace: 85 });
            raidStep(1 / 30);
            // (Who comes hunting out of the dark, or steps out next to them, was not there before.)
            for (const g of R.gobs)
              if (!known.has(g) && !g.dead && R.t >= g.spawnAt && d3Vis(g)) {
                known.add(g);
                met++;
                if (!g.hunting && !D3.figs.has(g)) late.push(g.k);
              }
            const before = D3.figs.size;
            d3Draw();
            most = Math.max(most, D3.figs.size - before);
          }
        return {
          without,
          late,
          met,
          most,
          shaders: T3.ren.info.programs.length - shaders,
          shapes: Object.keys(T3.cgeo || {}).filter(k => k.startsWith('beast')).length - shapes,
        };
      });
      eq(r.without, [], 'kinds with nobody ready at the first picture');
      ok(r.met >= 8, `only ${r.met} monsters were met`);
      eq(r.late, [], 'monsters built as they were seen');
      eq([r.shapes, r.shaders], [0, 0], 'shapes and shaders made on the way');
      ok(r.most <= 1, `${r.most} figures built for one picture`);
    }),
};
