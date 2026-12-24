const { withPage, wait3d, eq, ok } = require('./lib');

async function loadFigures(page) {
  await page.evaluate(() => {
    SET.t3d = true;
    t3Ensure();
  });
  await wait3d(page);
}

module.exports = {
  'the elf healer walks and runs on a private, fully weighted mesh': () =>
    withPage(
      {
        init: () => {
          window.SKYHOLD_PACKS = {};
        },
      },
      async page => {
        await loadFigures(page);
        const result = await page.evaluate(() => {
          const c = { name: 'Fern', role: 'healer' },
            f = t3Man({ c, x: 0, y: 0 });
          const mesh = f.o.getObjectByName('Skyhold_Elf');
          if (!mesh?.isSkinnedMesh) throw Error('Missing skinned elf healer');
          const { position, skinWeight, color } = mesh.geometry.attributes;
          if (
            !position?.count ||
            color?.count !== position.count ||
            skinWeight?.count !== position.count
          )
            throw Error('Incomplete elf vertex attributes');
          const point = new THREE.Vector3();
          const height = new THREE.Box3().setFromObject(f.g, true).getSize(point).y;
          for (let i = 0; i < position.count; i++) {
            const sum =
              skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
            if (!(Math.abs(sum - 1) < 0.001)) throw Error('Invalid skin weights at vertex ' + i);
          }
          for (const mode of ['walk', 'run']) {
            f.mixer.stopAllAction();
            const action = f.act[mode].reset().play();
            for (const phase of [0.1, 0.45, 0.8]) {
              f.mixer.setTime(action.getClip().duration * phase);
              f.g.updateMatrixWorld(true);
              for (let i = 0; i < position.count; i++) {
                mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
                if (!Number.isFinite(point.lengthSq()))
                  throw Error(mode + ' pose corrupted at vertex ' + i);
              }
            }
          }
          T3.scene.remove(f.g);
          t3Free(f.g);
          c.look = { frame: 1 };
          const changed = t3Man({ c, x: 0, y: 0 });
          const clean =
            !changed.o.getObjectByName('Skyhold_Elf') &&
            !T3.chars['q-female-peasant'].getObjectByName('Skyhold_Elf');
          T3.scene.remove(changed.g);
          t3Free(changed.g);
          return { height, clean, body: t3Body(c) };
        });
        ok(result.height >= 1 && result.height <= 1.6, 'elf height ' + result.height);
        ok(result.clean, 'the base models stay unchanged');
        eq(result.body, 'q-male-peasant', 'switching frames');
      },
    ),
  'a build change keeps the tank rig and a heal cast gets its own clip': () =>
    withPage(
      {
        init: () => {
          window.SKYHOLD_PACKS = { 'tank-meshy': '/assets/packs/tank-meshy.glb' };
        },
      },
      async page => {
        await loadFigures(page);
        // (No champion here has this model, so the 3D view does not wait for it: it comes after.)
        await page.waitForFunction(() => T3.rigs?.['tank-meshy'], null, { timeout: 60000 });
        const result = await page.evaluate(() => {
          const c = { name: 'Dawn', role: 'tank', look: { build: 2 } };
          const rig = t3CustomOf(c);
          c.look.cut = 1;
          const clips = t3RigClips(
            [
              { name: 'Idle', tracks: [] },
              { name: 'Heal_Cast', tracks: [] },
            ],
            'healer-meshy',
          );
          return [rig, t3CustomOf(c), clips.heal?.name];
        });
        eq(result, ['tank-meshy', null, 'Heal_Cast'], 'custom model selection and healing');
      },
    ),
};
