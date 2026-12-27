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
      { intersectsObject } = box;
    // Every tree, lamp and stall in town, and no figure skipped.
    let copies = 0,
      over = 0;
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
      // Houses with lit windows are drawn as one and the dark ones as another, from the same shape:
      // each takes only its own (given every house, both would draw each house, one over the other).
      const { lit, hung, copies: placed } = crowds.find(c => c.meshes.includes(o)),
        glows = c => {
          let on = false;
          c.traverse(p => (on ||= !!p.material?.emissiveMap && p.material.emissiveIntensity > 0));
          return on;
        };
      // (each copy's own model waits, hidden, for when it must fade; one fading is drawn itself;
      // the other thing that draws the same shape many times is no copy)
      for (const c of sc.children)
        c.traverse(p => {
          if (p.geometry !== o.geometry || p.isInstancedMesh || c.visible) return;
          if (lit !== null && lit !== glows(c)) return;
          // (a lamp on the wall of a faded house is gone with it)
          if (hung && wallGone(placed.find(q => q.o === c))) return;
          o.setMatrixAt(n++, new THREE.Matrix4().multiplyMatrices(c.matrix, o.userData.part));
        });
      o.instanceMatrix.needsUpdate = true;
      // (One more than it has room for is drawn from whatever lies past its list: a house anywhere,
      // or none, as the machine has it.)
      if (n > o.instanceMatrix.count) over++;
      copies += n;
      put(o, 'visible', true);
      put(o, 'onBeforeShadow', () => (o.count = n));
      put(o, 'onBeforeRender', () => (o.count = n));
    });
    delete box.intersectsObject; // three.js's own again: everything near throws its shadow
    const all = shot();
    box.intersectsObject = intersectsObject;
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
    // For a failure only (two more pictures, a third of a view's time on a machine with no graphics
    // chip): is the picture the same drawn twice, and with only the copies all drawn?
    const off = differ(all),
      whole = off && differ(shot()); // (every copy drawn, the shadows chosen as the game does)
    undo.forEach(f => f());
    const why =
      off && `the same again: ${differ(shot())}; every copy, the game's shadows: ${whole}`;
    Object.assign(P, { drawElements, drawElementsInstanced });
    return { off, why, over, now: now.work, all: all.work, copies, seen: new Set(all.px).size };
  };
};

// At noon, and when some houses' windows are lit and others dark. low: as a slow phone draws it,
// with no shadows at all (only what is out of view is left out).
const sameAt = (hour, low) => () =>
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
    // (The game's own clock: the page's alone does not move the sun.)
    await page.evaluate(h => setWorld(new Date(2026, 5, 12, h).getTime()), hour);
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
          // (The camera comes along. Nobody compares these pictures, so they are not drawn: half of
          // this test's time on a machine with no graphics chip.)
          const { render } = T3.ren;
          T3.ren.render = () => {};
          for (let i = 0; i < 3; i++) sqFrame(0.2);
          T3.ren.render = render;
          sqFrame(1);
          out.push({ at: [x, z, k], ...window.bothWays(SQ.sun, SQ.scene, SQ.cam) });
        }
      return out;
    });
    for (const v of views) {
      ok(v.seen > 20, 'a picture was drawn at ' + v.at);
      // (The single file has no models of trees, lamps or stalls: houses and people only.)
      if (!process.env.TEST_DIST) ok(v.copies > 20, `${v.copies} trees, lamps and stalls compared`);
      ok(v.over === 0, `${v.over} kinds were given more copies than they hold at ${v.at}`);
      ok(v.off === 0, `${v.off} differ at ${v.at}: ${v.why}`);
    }
    // Never more work than before in any view, and much less in all. (In the single file only
    // people out of view are left to save on, a tenth or less: how much hangs on where they walk.)
    for (const v of views) ok(v.now <= v.all, `${v.now} triangles, not ${v.all}, at ${v.at}`);
    const sum = k => views.reduce((n, v) => n + v[k], 0);
    // (A slow phone's picture of the single file has no shadows and no small models to leave out:
    // with everyone in view there is nothing to save, and the views above ask for no more work.)
    if (!(low && process.env.TEST_DIST))
      ok(
        sum('now') < sum('all') * (process.env.TEST_DIST ? 1 : 0.6),
        `${sum('now')} triangles of ${sum('all')}: little saved`,
      );
  });

module.exports = {
  'the town looks the same without the shadows that fall out of view': sameAt(12),
  'and the same after dark, with windows lit': sameAt(21),
  'and the same at dawn': sameAt(6),
  'the town looks the same on a slow phone without what is out of view': sameAt(12, true),
};
