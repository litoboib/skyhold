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
  RAW = path.join(MADE, 'raw'), // (all that is made, before it is sorted)
  OWN = path.join(ROOT, 'godot/assets/packs'), // (the owner's models, shrunk by shrink.mjs)
  PACKS = path.join(ROOT, 'assets/packs'),
  places = require('./places.js'),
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
  fs.writeFileSync(path.join(RAW, 'heights.bin'), Buffer.from(heights.buffer));
  fs.writeFileSync(path.join(RAW, 'free.bin'), Buffer.from(free));
  return { cell, reach, side };
}
// The grass and wildflowers along the walls: nine numbers for each clump, sorted by the square of town it is in,
// every other clump first (js/square3dclutter.js, tufts(): its sizes and colours are written down here again).
async function grass() {
  const { weedSpots, blooms } = await game('stonebridgeclutter.js'),
    { heightAt } = await game('stonebridgeground.js'),
    CELL = 5,
    GREENS = [0x657f42, 0x56713b, 0x748a4d, 0x7b7f4a],
    FLOWERS = [0xffffff, 0xffffff, 0xffffff, 0xffd84f, 0xffd84f, 0xffd84f, 0x8aa8ff],
    linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    numbers = [],
    out = {};
  for (const name of ['street-grass', 'street-flowers']) {
    const flowers = name === 'street-flowers',
      tints = flowers ? FLOWERS : GREENS,
      cells = new Map();
    for (const s of weedSpots().filter(s => blooms(s[4]) === flowers)) {
      const k = Math.floor(s[0] / CELL) + ',' + Math.floor(s[1] / CELL);
      cells.set(k, [...(cells.get(k) || []), s]);
    }
    out[name] = [...cells].map(([k, list]) => {
      const [x, z] = k.split(',').map(v => (+v + 0.5) * CELL),
        from = numbers.length / 9;
      for (const [x, z, size, turn, own] of [0, 1].flatMap(h =>
        list.filter((_, i) => i % 2 === h),
      )) {
        const hue = tints[Math.floor(((own * 97) % 1) * tints.length)],
          k = flowers ? 1 : 0.85 + 0.3 * ((own * 71) % 1);
        numbers.push(
          x,
          heightAt(x, z) - 0.05,
          z,
          size,
          size * (0.85 + 0.3 * ((own * 13) % 1)),
          turn,
        );
        for (const by of [16, 8, 0]) numbers.push(linear(((hue >> by) & 255) / 255) * k);
      }
      return [x, heightAt(x, z) + 0.4, z, from, list.length];
    });
  }
  fs.writeFileSync(path.join(RAW, 'grass.bin'), Buffer.from(Float32Array.from(numbers).buffer));
  return out;
}
async function placed() {
  const { PLACES } = await game('stonebridgeplaces.js'),
    { ROWS } = await game('stonebridge.js'),
    { stoneSpots, stonePlace } = await game('stonebridgeclutter.js'),
    out = {};
  for (const [name, ...m] of PLACES.placed) (out[name] ||= []).push(m);
  // (The houses in rows: as townKinds() in js/square3dbuild.js.)
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k,
      y = -PLACES.models['house-a'].box[1] * k;
    out['house-a'].push([c, 0, -s, 0, k, 0, s, 0, c, x, y, z]);
  }
  out['mossy-stone'] = stoneSpots().map(stonePlace);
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
  await page.waitForFunction(
    () =>
      SQ.keepers.length >= KEEPERS.length &&
      SQ.scene.userData.barracks &&
      Object.keys(PACKS).every(n => T3.rigs[n]) &&
      !Object.keys(SQ.standIns).length, // (a grey shape stands in for each model until it comes)
  );
  const got = await page.evaluate(() => {
    const scene = SQ.scene,
      by = n => scene.getObjectByName(n),
      ramparts = by('ramparts'),
      // The models (instanced, or one group each), and what moves or changes, are not still scenery.
      skip = new Set([ramparts, SBP.group, SQ.steps, SQN.pools, by('Stonebridge doorsteps')]),
      loose = scene.children.filter(
        o => (o.isMesh || o.isPoints) && !o.isInstancedMesh && !o.isSkinnedMesh && !skip.has(o),
      ),
      moving = /mist|smoke|Mist/,
      // The fountain's drops and rings, which scenes/town/water.gd moves.
      near = (a, b) => Math.abs(a - b) < 1e-6,
      water = o =>
        near(o.material.size, 0.13 * o.scale.x) ||
        (near(o.position.y, 2.19 * o.scale.y) && o.material.vertexColors),
      bridges = loose.filter(o => o.name === 'bridge'),
      HELD = /^p_(Axe|Shield|Sword)/,
      pieces = Object.entries(T3.kit).flatMap(([n, list]) =>
        list.map(p => Object.assign(new THREE.Mesh(p.geo, p.mat), { name: n.replace(':', '_') })),
      ),
      parts = {
        still: loose.filter(
          o => !bridges.includes(o) && !moving.test(o.name) && !water(o) && o.visible,
        ),
        walls: ramparts.children,
        bridges,
        pools: BAKE.pools(),
        works: BAKE.works(),
        signs: scene.children.filter(o => /-signs$/.test(o.name)),
        mist: loose.filter(o => /mist$/i.test(o.name)),
        grass: ['street-grass', 'street-flowers'].map(n =>
          Object.assign(new THREE.Mesh(by(n).geometry, by(n).material), {
            name: n,
            receiveShadow: true,
          }),
        ),
        shutter: [by('Stonebridge shop shutters')],
        // (The drawn trader is gone: the owner's Merchant stands by the cart.)
        trades: [BAKE.limbs(by('smith'))],
        // The pieces that battles are built of, and what champions hold.
        kit: pieces.filter(p => !HELD.test(p.name)),
        held: pieces.filter(p => HELD.test(p.name)),
      },
      boards = {},
      trades = {};
    // (The stall signs are one mesh: where each hangs, and which of the emblems side by side is its own.)
    const [signs, ...more] = parts.signs;
    if (more.length) throw new Error('There are more signs than the stalls have');
    boards.at = Array.from({ length: signs.count }, (_, i) =>
      Array.from(signs.instanceMatrix.array.slice(i * 16, i * 16 + 16)),
    );
    boards.trade = Array.from(signs.geometry.attributes.trade.array);
    boards.trades = signs.material.map.image.width / 128;
    const smith = by('smith');
    trades.smith = [...smith.position.toArray(), smith.rotation.y];
    // What stands on a lot (they are all one size), and the portal, each in its own coordinates.
    const [, , , w, d] = PLACES.lots[0],
      named = (/** @type {string} */ name, /** @type {any} */ o) => {
        let i = 0;
        o.traverse(
          p =>
            (p.name =
              name +
              (o.userData.panes?.includes(p.material) ? '-panes' : '') +
              (i++ ? '-' + i : '')),
        );
        return o;
      },
      soil = pavingTexture();
    if (PLACES.lots.some(l => l[3] !== w || l[4] !== d)) throw new Error('The lots differ in size');
    parts.lots = [
      named('empty', lotGround(w, d, soil, true)),
      named('bare', lotGround(w, d, soil, false)),
      named('wreck', lotHouse('forge', w - LOT_MARGIN, d - LOT_MARGIN, true)),
      ...'forge,workshop,farm,garden,quarry,smithy,apoth,watch,memorial,tower'
        .split(',')
        .map(k => named(k, lotHouse(k, w - LOT_MARGIN, d - LOT_MARGIN))),
      // (It has a model of its own, made to fit.)
      named('barracks', barracks(scene.userData.barracks, w - LOT_MARGIN, d - LOT_MARGIN)),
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
    const spot = SBP.list.find(p => p.q?.key === 'portal').box.getCenter(new THREE.Vector3()),
      portal = [spot.x, spot.y - 1.5, spot.z, Math.atan2(-spot.x, -spot.z) + PORTAL.turn],
      // The people of the shops: where they stand, and how large their model is there.
      keepers = SQ.keepers.map(({ k, holder }) => ({
        model: k.model || null,
        look: k.look || null,
        at: holder.position.toArray(),
        yaw: k.model ? holder.rotation.y : holder.children[0].rotation.y,
        size: holder.children[0].scale.x,
        up: holder.children[0].position.y,
        bright: k.brightness || 1,
        near: k.greet + 0.5,
        hours: k.hours || null,
        clips: [k.idle, k.hello],
      }));
    return {
      parts: out,
      kit: BAKE.take(),
      rigs,
      boards,
      trades,
      portal,
      keepers,
      edge: DRAWN[0].r,
    };
  });
  await page.context().close();
  const io = new NodeIO(),
    notes = {};
  for (const [name, things] of Object.entries(got.parts)) {
    const w = document(things, got.kit);
    notes[name] = w.notes;
    await io.write(path.join(RAW, `${name}.glb`), w.doc);
  }
  const { parts: _, kit: __, ...rest } = got;
  return { notes, ...rest };
}
// The usual bodies (champions without a model of their own, monsters), with their moves.
async function bodies() {
  const { write } = await import('./bodies.mjs');
  await write(ROOT, RAW);
}
(async () => {
  // (Asked first, before anything is taken away.)
  places.known(fs.readdirSync(PACKS).filter(f => f.endsWith('.glb')));
  await (await import('./shrink.mjs')).shrink(path.join(ROOT, 'godot/assets/models'), OWN);
  const own = places.ownFolders(OWN);
  // This script's own folder; trial/ is what tools/godot-check/scenes/ wrote down.
  fs.mkdirSync(MADE, { recursive: true });
  for (const f of fs.readdirSync(MADE))
    if (f !== 'trial') fs.rmSync(path.join(MADE, f), { recursive: true });
  fs.mkdirSync(RAW);
  // (Models are unpacked into files that Godot can read.)
  const unpack = (from, to) =>
    console.log(
      String(execFileSync('node', [path.join(ROOT, 'scripts/plainmodels.mjs'), from, to])).trim(),
    );
  unpack(PACKS, RAW);
  const [grid, where, green, built] = await Promise.all([
    ground(),
    placed(),
    grass(),
    scenery(),
    bodies(),
    require('./battle.js')(lib, RAW),
    require('./rooms.js')(lib, RAW),
  ]);
  const { rigs, ...town } = built;
  fs.writeFileSync(path.join(RAW, 'rigs.json'), JSON.stringify(rigs));
  fs.writeFileSync(path.join(RAW, 'town.json'), JSON.stringify({ grid, ...where, green, ...town }));
  places.sort(RAW, MADE);
  // The owner's own files, in the same folders: one with the name of a model that is there takes its place.
  for (const folder of own) {
    for (const f of fs.readdirSync(path.join(OWN, folder)).filter(f => f.endsWith('.glb')))
      console.log(
        fs.existsSync(path.join(MADE, folder, f))
          ? `${folder}/${f}: yours takes the place of the one there`
          : `${folder}/${f}: new, and nothing in the game shows it yet`,
      );
    unpack(path.join(OWN, folder), path.join(MADE, folder));
  }
  await (await import('./light.mjs')).light(MADE);
  await (await import('./crowd.mjs')).crowd(MADE);
  await (await import('./split.mjs')).split(MADE);
  for (const dir of fs.readdirSync(MADE, { recursive: true, withFileTypes: true })) {
    if (!dir.isDirectory() || dir.name === 'pics' || dir.name === 'trial') continue;
    const at = path.join(dir.parentPath, dir.name),
      files = fs.readdirSync(at, { withFileTypes: true }).filter(f => f.isFile()),
      size = files.reduce((n, f) => n + fs.statSync(path.join(at, f.name)).size, 0);
    if (files.length)
      console.log(
        `${path.relative(MADE, at)}: ${files.length} files, ${(size / 1e6).toFixed(2)} MB`,
      );
  }
  await lib.closeBrowser();
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
