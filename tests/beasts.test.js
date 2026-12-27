// The four-legged beasts (js/beast3d.js): every kind is built within its budget, stands, trots,
// bites and falls, and costs nothing while it stands still.
const { withPage, newGame, wait3d, ok, eq } = require('./lib');

const TRIANGLES = 700; // at most, for one beast

// The goblin town, where time stands still unless a case moves it: one beast of every kind round
// the leader. step(n, dt, each): n pictures, each dt seconds of the battle after the last.
async function pack(page) {
  await newGame(page, 1);
  await wait3d(page);
  await page.evaluate(() => {
    UI.busy = false;
    fight(1);
  });
  await page.waitForFunction(() => D3 && D3.R === R, null, { timeout: 60000 });
  return page.evaluate(() => {
    cancelAnimationFrame(R.raf);
    const kinds = Object.entries(MONSTER).flatMap(([k]) => {
      const fam = Object.keys(FAMILY).find(
        f => [FAMILY[f].boss, FAMILY[f].mini].includes(k) || FAMILY[f].roster.some(r => r[0] === k),
      );
      return { ...FAMILY[fam].look, ...MONSTER[k].look }.wolf ? [[k, fam]] : [];
    });
    R.gobs.forEach((g, i) => {
      if (i >= kinds.length) return (g.spawnAt = Infinity);
      const [k, family] = kinds[i],
        at = { x: R.lead.x + ((i % 4) - 1.5) * 50, y: R.lead.y - 90 + Math.floor(i / 4) * 40 };
      Object.assign(g, at, { k, family, boss: FAMILY[family].boss === k, spawnAt: 0 });
    });
    window.pack = R.gobs.slice(0, kinds.length);
    // (no longer the goblins they were)
    for (const [g, f] of D3.figs) if (!f.ring) (D3.scene.remove(f.g), D3.figs.delete(g));
    window.step = (n, dt = 0, each = () => {}) => {
      for (let i = 0; i < n; i++) {
        each(i);
        R.fog.vis.fill(1);
        R.speed = dt ? 1 : 0;
        R.t += dt;
        D3.clock = performance.now() / 1000 - 0.05;
        d3Draw();
      }
    };
    window.step(20);
    return kinds.map(k => k[0]);
  });
}

module.exports = {
  'every beast builds within its budget, stands on the ground, lies on it when dead and rises again':
    () =>
      withPage({ seed: 'beasts' }, async page => {
        const kinds = await pack(page);
        for (const k of ['wolf', 'rime_wolf', 'briar_hound', 'hyena', 'hellhound', 'alpha_wolf'])
          ok(kinds.includes(k), k + ' is a beast');
        const all = await page.evaluate(() => {
          // The lowest and the highest point of each, whether it is done with, and how dark it is.
          const look = () =>
              window.pack.map(g => {
                const { g: root, wolf: m } = D3.figs.get(g),
                  v = new THREE.Vector3(),
                  ys = [];
                root.updateMatrixWorld(true);
                for (let i = 0; i < m.geometry.attributes.position.count; i++)
                  ys.push(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y / root.scale.y);
                return [
                  Math.min(...ys),
                  Math.max(...ys),
                  !!D3.figs.get(g).still,
                  m.material.color.r,
                ];
              }),
            stands = look();
          window.pack.forEach((g, i) => Object.assign(g, { dead: true, kbAt: R.t - 9, kbA: i }));
          window.step(40, 0.05);
          const lies = look();
          window.pack.forEach(g => (g.dead = false));
          window.step(3);
          const again = look();
          return window.pack.map((g, i) => {
            const parts = [];
            D3.figs.get(g).g.traverse(o => o.isMesh && parts.push(o));
            const [m] = parts;
            return {
              k: g.k,
              thorny: !!MONSTER[g.k].look?.beast?.thorns,
              parts: parts.length,
              triangles: m.geometry.index.count / 3,
              bones: m.skeleton.bones.length,
              whole: [...m.geometry.attributes.position.array].every(Number.isFinite),
              stands: stands[i],
              lies: lies[i],
              again: again[i],
            };
          });
        });
        for (const b of all) {
          const says = JSON.stringify(b);
          ok(b.parts === 1 && b.whole, 'one whole shape: ' + says);
          ok(b.triangles > 300 && b.triangles <= TRIANGLES, 'its triangles: ' + says);
          ok(b.bones <= 16, 'its bones: ' + says);
          for (const [low, high, rests, light] of [b.stands, b.again]) {
            ok(Math.abs(low) < 0.05 && high > 0.7 && !rests, 'standing: ' + says);
            ok(Math.abs(light - 1) < 1e-6, 'in its own colours: ' + says);
          }
          const [low, high, rests, light] = b.lies;
          // (thorns dig into the ground)
          ok(low > (b.thorny ? -0.12 : -0.05) && low < 0.05, 'on the ground: ' + says);
          ok(high > 0.2 && high < 0.6 && rests, 'lying: ' + says);
          ok(light < 0.3, 'darker than the living: ' + says);
        }
      }),
  'a beast trots in diagonal pairs, lunges as it bites, and is not worked out again while it stands':
    () =>
      withPage({ seed: 'beasts' }, async page => {
        await pack(page);
        const r = await page.evaluate(() => {
          const g = window.pack[0],
            m = D3.figs.get(g).wolf,
            sent = () => m.skeleton.boneTexture.version,
            // (the bones of js/beast3d.js: the body, neck, head, jaw and tail, then the upper legs)
            legs = () => m.skeleton.bones.slice(5, 9).map(b => b.rotation.x),
            swings = [],
            out = {};
          let was = sent();
          window.step(10, 0.05);
          out.idle = sent() - was;
          was = sent();
          window.step(12, 0.05, () => {
            g.x += 4;
            swings.push(legs());
          });
          out.trot = sent() - was;
          out.pairs = swings.every(
            ([a, b, c, d]) => Math.abs(a - d) < 1e-6 && Math.abs(b - c) < 1e-6,
          );
          out.swing = Math.max(...swings.map(([a, b]) => Math.abs(a - b)));
          window.step(20, 0.05);
          out.rest = legs();
          was = sent();
          window.step(10, 0.05);
          out.stopped = sent() - was;
          Object.assign(g, { lgAt: R.t, lgA: 0 });
          let jaw = 0;
          window.step(10, 0.02, () => (jaw = Math.max(jaw, m.skeleton.bones[3].rotation.x)));
          out.jaw = jaw;
          window.step(20, 0.05);
          out.shut = m.skeleton.bones[3].rotation.x;
          return out;
        });
        eq([r.idle, r.stopped], [0, 0], 'bones sent while it stands');
        ok(r.trot >= 12, `bones sent ${r.trot} times in 12 steps`);
        ok(r.pairs && r.swing > 0.6, 'the legs swing in pairs: ' + JSON.stringify(r));
        ok(
          r.rest.every(a => Math.abs(a) < 1e-6),
          'and stand straight after: ' + r.rest,
        );
        ok(r.jaw > 0.4 && r.shut === 0, `the jaws open (${r.jaw}) and shut (${r.shut})`);
      }),
};
