// Makes godot/assets/made/ (never committed) from today's game: run it once after cloning, and again when
// the game's town or its models change. It takes well under a minute.
//   npm ci
//   npm i --no-save sharp meshoptimizer @gltf-transform/core@4 @gltf-transform/functions@4 \
//     @gltf-transform/extensions@4
//   node godot/assets/bake/bake.js
// Then open the project (godot --headless --path godot --import).
//
// What Stonebridge builds in code (ground, walls, steps, signs, the portal) is taken out of the running
// game as plain shapes and pictures (page.js, write.mjs); the models are the game's own, unpacked
// (scripts/plainmodels.mjs); where everything stands comes from the game's own tables.
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process'),
  { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '../../..'),
  MADE = path.join(ROOT, 'godot/assets/made'),
  lib = require(path.join(ROOT, 'tests/lib.js'));
const game = f => import(pathToFileURL(path.join(ROOT, 'js', f)).href);

// Where walkers can stand and how high the ground is, on a grid as fine as the game's own.
async function ground() {
  const { heightAt, edgeLeft } = await game('stonebridgeground.js'),
    { blocked } = await game('stonebridgeblock.js'),
    cell = 0.25,
    reach = 58,
    side = (2 * reach) / cell + 1,
    heights = new Float32Array(side * side),
    free = new Uint8Array(side * side);
  for (let r = 0; r < side; r++)
    for (let c = 0; c < side; c++) {
      const x = c * cell - reach,
        z = r * cell - reach;
      heights[r * side + c] = heightAt(x, z);
      free[r * side + c] = +(edgeLeft(x, z) > 0 && !blocked(x, z));
    }
  fs.writeFileSync(path.join(MADE, 'town/heights.bin'), Buffer.from(heights.buffer));
  fs.writeFileSync(path.join(MADE, 'town/free.bin'), Buffer.from(free));
  return { cell, reach, side };
}
async function placed() {
  const { PLACES } = await game('stonebridgeplaces.js'),
    { ROWS } = await game('stonebridge.js'),
    out = {};
  for (const [name, ...m] of PLACES.placed) (out[name] ||= []).push(m);
  // (The houses in rows: as townKinds() in js/square3dbuild.js.)
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k,
      y = -PLACES.models['house-a'].box[1] * k;
    out['house-a'].push([c, 0, -s, 0, k, 0, s, 0, c, x, y, z]);
  }
  return { placed: out, models: PLACES.models, lots: PLACES.lots };
}
// The town's built scenery, out of the running game.
async function scenery() {
  const { document } = await import('./write.mjs'),
    { NodeIO } = await import('@gltf-transform/core'),
    page = await lib.open({
      viewport: { width: 844, height: 390 },
      touch: true,
      calm: true,
      seed: 5,
    });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  await page.evaluate(require('./page.js'));
  const got = await page.evaluate(() => {
    const scene = SQ.scene,
      by = n => scene.getObjectByName(n),
      ramparts = by('ramparts'),
      // The models (instanced, or one group each), and what moves or changes, are not still scenery.
      skip = new Set([ramparts, SBP.group, SQ.steps, SQN.pools]),
      loose = scene.children.filter(
        o => (o.isMesh || o.isPoints) && !o.isInstancedMesh && !o.isSkinnedMesh && !skip.has(o),
      ),
      moving = /mist|smoke|Mist/,
      bridges = loose.filter(o => o.name === 'bridge'),
      parts = {
        still: loose.filter(o => !bridges.includes(o) && !moving.test(o.name) && o.visible),
        walls: ramparts.children,
        bridges,
        pools: [SQN.pools],
        signs: scene.children.filter(o => / ?-signs$/.test(o.name)),
      };
    // What stands on a lot (they are all one size), and the portal, each in its own coordinates.
    const [, , , w, d] = PLACES.lots[0],
      named = (/** @type {string} */ name, /** @type {any} */ o) => {
        let i = 0;
        o.traverse(p => (p.name = name + (o.userData.panes?.includes(p.material) ? '-panes' : '') + (i++ ? '-' + i : '')));
        return o;
      },
      soil = pavingTexture();
    if (PLACES.lots.some(l => l[3] !== w || l[4] !== d)) throw new Error('The lots differ in size');
    parts.lots = [
      named('empty', lotGround(w, d, soil, true)),
      named('bare', lotGround(w, d, soil, false)),
      named('wreck', lotHouse('forge', w - LOT_MARGIN, d - LOT_MARGIN, true)),
      ...'forge,workshop,farm,garden,quarry,smithy,apoth,watch,memorial,tower,barracks'
        .split(',')
        .map(k => named(k, lotHouse(k, w - LOT_MARGIN, d - LOT_MARGIN))),
    ];
    // (The page is closed after this: the portal may be taken down from its place.)
    const gate = SBP.glow.parent.parent;
    gate.removeFromParent();
    gate.position.set(0, 0, 0);
    gate.rotation.set(0, 0, 0);
    SBP.glow.name = 'swirl';
    parts.portal = [gate];
    const out = {},
      rigs = {};
    for (const k in parts) out[k] = parts[k].flatMap(o => BAKE.things(o));
    for (const [k, r] of Object.entries(T3.rigs)) {
      const names = {};
      for (const c in r.clips) names[c] = r.clips[c]?.name || null;
      rigs[k] = { s: r.s, y0: r.y0, cx: r.cx, cz: r.cz, clips: names };
    }
    return { parts: out, kit: BAKE.take(), rigs };
  });
  await page.context().close();
  const io = new NodeIO(),
    notes = {};
  for (const [name, things] of Object.entries(got.parts)) {
    const w = document(things, got.kit);
    notes[name] = w.notes;
    await io.write(path.join(MADE, `town/${name}.glb`), w.doc);
  }
  return { notes, rigs: got.rigs };
}
(async () => {
  fs.rmSync(MADE, { recursive: true, force: true }); // (this script's own folder)
  fs.mkdirSync(path.join(MADE, 'town'), { recursive: true });
  const plain = execFileSync('node', [
    path.join(ROOT, 'scripts/plainmodels.mjs'),
    path.join(ROOT, 'assets/packs'),
    path.join(MADE, 'models'),
  ]);
  console.log(String(plain).trim());
  const [grid, where, built] = await Promise.all([ground(), placed(), scenery()]);
  fs.writeFileSync(path.join(MADE, 'town/town.json'), JSON.stringify({ grid, ...where, ...built }));
  for (const f of fs.readdirSync(path.join(MADE, 'town')))
    console.log(f, (fs.statSync(path.join(MADE, 'town', f)).size / 1e6).toFixed(2) + ' MB');
  await lib.closeBrowser();
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
