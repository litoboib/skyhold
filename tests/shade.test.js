// Shadows nobody could see are left out of the picture's work (js/shade3d.js). The picture must
// stay the same to the last dot: each view here is drawn both ways and compared.
const { withPage, newGame, inStreets, ok } = require('./lib');

// Draws scene sc by camera cam with every shadow, then as the game does, and counts the dots that
// differ; and how many triangles each way took.
const compare = () => {
  window.bothWays = (light, sc, cam) => {
    const { ren } = T3,
      gl = ren.getContext(),
      P = WebGL2RenderingContext.prototype,
      box = light.shadow.getFrustum(),
      { drawElements, drawElementsInstanced } = P;
    let work = 0;
    P.drawElements = function (mode, n, ...rest) {
      work += n / 3;
      return drawElements.call(this, mode, n, ...rest);
    };
    P.drawElementsInstanced = function (mode, n, type, from, many) {
      work += (n / 3) * many;
      return drawElementsInstanced.call(this, mode, n, type, from, many);
    };
    const shot = () => {
      work = 0;
      ren.render(sc, cam);
      const W = gl.drawingBufferWidth,
        H = gl.drawingBufferHeight,
        px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { px, work: Math.round(work) };
    };
    const now = shot(),
      again = shot(),
      { intersectsObject } = box;
    // Every tree, lamp and stall in town, and no figure skipped.
    let copies = 0;
    const undo = [];
    const put = (o, k, v) => {
      const was = o[k];
      undo.push(() => (o[k] = was));
      o[k] = v;
    };
    sc.traverse(o => {
      if (o.isSkinnedMesh) put(o, 'frustumCulled', false);
      if (!o.isInstancedMesh || !o.userData.part) return;
      const own = o.instanceMatrix.array.slice();
      undo.push(() => {
        o.instanceMatrix.array.set(own);
        o.instanceMatrix.needsUpdate = true;
      });
      let n = 0;
      // (each copy's own model waits, hidden, for when it must fade; one fading is drawn itself)
      for (const c of sc.children)
        c.traverse(p => {
          if (p.geometry !== o.geometry || p === o || c.visible) return;
          o.setMatrixAt(n++, new THREE.Matrix4().multiplyMatrices(c.matrix, o.userData.part));
        });
      o.instanceMatrix.needsUpdate = true;
      copies += n;
      put(o, 'visible', true);
      put(o, 'onBeforeShadow', () => (o.count = n));
      put(o, 'onBeforeRender', () => (o.count = n));
    });
    const whole = shot(); // (every copy drawn, the shadows still chosen as the game does)
    delete box.intersectsObject; // three.js's own again: everything near throws its shadow
    const all = shot();
    undo.forEach(f => f());
    box.intersectsObject = intersectsObject;
    Object.assign(P, { drawElements, drawElementsInstanced });
    // How many dots of b differ from the game's picture, and where on the screen they lie.
    const differ = b => {
      const W = gl.drawingBufferWidth,
        at = [W, 1e9, 0, 0];
      let off = 0;
      for (let i = 0; i < b.px.length; i++)
        if (b.px[i] !== now.px[i]) {
          const x = (i >> 2) % W,
            y = Math.floor((i >> 2) / W);
          off++;
          at.splice(0, 4, ...[Math.min(at[0], x), Math.min(at[1], y)], ...[Math.max(at[2], x), y]);
        }
      return off ? `${off} dots (x ${at[0]} to ${at[2]}, y ${at[1]} to ${at[3]})` : 0;
    };
    const off = differ(all),
      // For a failure: is the picture the same drawn twice, and with only the copies all drawn?
      why =
        off && `the same again: ${differ(again)}; every copy, the game's shadows: ${differ(whole)}`;
    return { off, why, now: now.work, all: all.work, copies, seen: new Set(all.px).size };
  };
};

// low: as a slow phone draws it, with no shadows at all (only what is out of view is left out).
const same = low => () =>
  withPage({ seed: 'shade', calm: true, viewport: { width: 844, height: 390 } }, async page => {
    await newGame(page, 4);
    await page.evaluate(low => {
      if (low) {
        UI.gfxDown = 2;
        gfxApply();
      }
      SET.gfx = 'medium';
      SET.town = 'walk';
      draw();
    }, low);
    await inStreets(page);
    // Every model in, however slow the machine (the loading screen does not wait for a late one).
    if (!process.env.TEST_DIST)
      await page.waitForFunction(() => !Object.keys(SQ.standIns).length, null, {
        timeout: 60000,
      });
    await page.evaluate(compare);
    const views = await page.evaluate(() => {
      cancelAnimationFrame(TW.raf);
      const turn = document.querySelector('.sqLens button'),
        out = [];
      for (const [x, z] of [
        [0, 11],
        [-14, 8],
        [15, -6],
        [0, -30],
        [30, 20],
      ])
        for (let k = 0; k < 3; k++) {
          /** @type {HTMLButtonElement} */ (turn).click();
          sqStand(x, z);
          for (let i = 0; i < 3; i++) sqFrame(0.2); // (the camera comes along)
          sqFrame(1);
          out.push({ at: [x, z, k], ...window.bothWays(SQ.sun, SQ.scene, SQ.cam) });
        }
      return out;
    });
    for (const v of views) {
      ok(v.seen > 20, 'a picture was drawn at ' + v.at);
      // (The single file has no models of trees, lamps or stalls: houses and people only.)
      if (!process.env.TEST_DIST) ok(v.copies > 20, `${v.copies} trees, lamps and stalls compared`);
      ok(v.off === 0, `${v.off} differ at ${v.at}: ${v.why}`);
    }
    // Never more work than before in any view, and much less in all. (In the single file only
    // people out of view are left to save on, a tenth or less: how much hangs on where they walk.)
    for (const v of views) ok(v.now <= v.all, `${v.now} triangles, not ${v.all}, at ${v.at}`);
    const sum = k => views.reduce((n, v) => n + v[k], 0);
    ok(
      sum('now') < sum('all') * (process.env.TEST_DIST ? 1 : 0.6),
      `${sum('now')} triangles of ${sum('all')}: little saved`,
    );
  });

module.exports = {
  'the town looks the same without the shadows that fall out of view': same(false),
  'the town looks the same on a slow phone without what is out of view': same(true),
};
