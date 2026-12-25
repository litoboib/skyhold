// Roof signs and the nearest door share the space around a phone's controls.
const { withPage, newGame, inStreets, eq, ok } = require('./lib');

module.exports = {
  'Stonebridge keeps a single readable sign and names the door when its roof is hidden': () =>
    withPage({ touch: true, viewport: { width: 640, height: 360 } }, async page => {
      await newGame(page);
      await page.evaluate(() => {
        UI.tab = 'town';
        SET.town = 'walk';
        draw();
      });
      await inStreets(page);
      const result = await page.evaluate(() => {
        const inn = SBP.list.find(p => p.q?.key === 'lodge'),
          other = SBP.list.find(p => p.q?.key === 'guard'),
          cam = SQ.cam,
          cv = byId('tcv'),
          { width: W, height: H } = cv.getBoundingClientRect();
        TW.men = [TW.you];
        [SQ.x, SQ.z] = inn.door;
        const y = heightAt(SQ.x, SQ.z);
        camAim(cam, W, H, { x: SQ.x, y, z: SQ.z });
        cam.updateMatrixWorld();
        nearHud('square');
        // Put two signs on the same sightline, close enough to fill the view without a size cap.
        const at = (x, y) => {
          inn.tag.position.set((2 * x) / W - 1, 1 - (2 * y) / H, 0).unproject(cam);
          inn.tag.position.sub(cam.position).normalize().multiplyScalar(3).add(cam.position);
          other.tag.position.copy(inn.tag.position);
          sbPlacesStep(0, SQ.x, heightAt(SQ.x, SQ.z), SQ.z, cam);
          return [inn.tag.visible, other.tag.visible];
        };
        // (to the right: the innkeeper, who stands by the door, greets you on the left)
        const visible = at(W * 0.77, H * 0.35),
          depth = -inn.tag.position.clone().applyMatrix4(cam.matrixWorldInverse).z,
          size = (inn.tag.scale.y * H * cam.projectionMatrix.elements[5]) / (2 * depth),
          hero = at(W / 2, H / 2),
          controls = at(W - 110, 58),
          edge = at(W - 2, H / 2);
        const g = cv.getContext('2d'),
          labels = [];
        g.fillText = (text, x, y) =>
          labels.push([text, Math.abs(x - W / 2) > 44, y > 36 && y < H - 54]);
        nearMark('square', g, () => ({ x: W / 2, y: H / 2 }), 0);
        return { visible, size, hero, controls, edge, labels, name: inn.q.n };
      });
      eq(result.visible, [true, false], 'the nearest door wins');
      ok(result.size > 24 && result.size < 32, 'roof sign in screen pixels');
      for (const key of ['hero', 'controls', 'edge']) eq(result[key], [false, false], key);
      eq(result.labels, [[result.name, true, true]], 'one fallback clear of the champion');
    }),
};
