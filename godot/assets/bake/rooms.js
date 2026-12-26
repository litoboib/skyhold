// The rooms inside buildings, out of today's game (bake.js calls this; by itself it makes only them again): the
// bare room, each piece of furniture as the game builds it, and the small pictures shown over things and people.
//   rooms/shell.glb, rooms/pieces.glb, rooms/icon-*.png, rooms/rooms.json (which piece is which, its fires and
//   lights, the colours of each building's floor and walls)
const fs = require('fs'),
  path = require('path'),
  ROOT = path.join(__dirname, '../../..');
// Every small picture (emoji) in what the rooms and the talk in them say.
const icons = () => [
  ...new Set(
    ['roomtables', 'interiortalk', 'lodge']
      .map(f => fs.readFileSync(path.join(ROOT, `js/${f}.js`), 'utf8'))
      .join('')
      .match(/\p{Extended_Pictographic}\uFE0F?/gu),
  ),
];
async function rooms(lib, to) {
  const page = await lib.open({
    viewport: { width: 844, height: 390 },
    touch: true,
    calm: true,
    seed: 5,
  });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  await page.evaluate(require('./page.js'));
  const got = await page.evaluate(async icons => {
    enterRoom('lodge');
    cancelAnimationFrame(IN.raf);
    const key = q => [q.n, q.w, q.h, q.c || ''].join('|'),
      ids = {},
      pieces = [],
      shells = {},
      furniture = Object.values(FURNITURE).map(F => ({
        ...F,
        w: F.w * FURN_TILE,
        h: F.h * FURN_TILE,
      }));
    IN.room = { ...ROOMS.lodge, props: [] };
    i3Build();
    // Stone and wood load once they are first asked for.
    await new Promise(done => setTimeout(done, 1500));
    for (const q of Object.values(ROOMS)
      .flatMap(r => r.props)
      .concat(furniture)) {
      if (ids[key(q)]) continue;
      const g = new THREE.Group(),
        id = 'p' + Object.keys(ids).length;
      I3.flames = [];
      I3.lights = [];
      I3.orb = I3.rune = null;
      i3Piece(g, q, q.w * T3S, q.h * T3S);
      I3.lights.forEach(l => l.removeFromParent());
      g.traverse(o => (o.name = id));
      for (const k of ['orb', 'rune']) if (I3[k]) I3[k].name = id + '-' + k;
      ids[key(q)] = {
        id,
        flames: I3.flames.map(f => [
          f.position.x,
          f.userData.flame.y,
          f.position.z,
          f.userData.flame.s,
        ]),
        lights: I3.lights.map(l => [
          ...l.position.toArray(),
          ...l.color.toArray(),
          l.userData.base,
          l.distance,
        ]),
      };
      pieces.push(...BAKE.things(g));
    }
    await new Promise(done => setTimeout(done, 500));
    let shell;
    for (const k in ROOMS) {
      IN.room = { ...ROOMS[k], props: [] };
      i3Build();
      const [floor, back, left, right, deco] = I3.scene.children.filter(
          o => (o.isMesh || o.isGroup) && o !== I3.furn && o !== I3.selRing,
        ),
        tint = o => o.material.color.toArray(),
        // The sill of the wall that is knocked down: stone, where all else there is wood.
        sill = deco.children.find(
          m => m.material.map && m.material.map === back.material.map && m.isMesh,
        );
      shells[k] = { floor: tint(floor), wall: tint(back), sill: tint(sill) };
      if (shell) continue;
      floor.name = 'floor';
      back.name = left.name = right.name = 'wall';
      deco.children.forEach(m => (m.name = m === sill ? 'sill' : 'wood'));
      deco.children.find(m => m.material === I3.glass).name = 'glass';
      shell = [floor, back, left, right, deco].flatMap(o => BAKE.things(o));
    }
    const drawn = {};
    for (const s of icons) {
      const cv = document.createElement('canvas'),
        x = cv.getContext('2d');
      cv.width = cv.height = 48;
      x.font = '36px ' + EMOJI_FONT;
      x.fillStyle = '#fff'; // (the drawings for a dark place)
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(s, 24, 24);
      drawn[s] = cv.toDataURL().split(',')[1];
    }
    return { ids, shells, parts: { pieces, shell }, drawn, kit: BAKE.take() };
  }, icons());
  await page.context().close();
  fs.mkdirSync(to, { recursive: true });
  const { document } = await import('./write.mjs'),
    { NodeIO } = await import('@gltf-transform/core'),
    notes = {},
    pics = {};
  for (const [name, things] of Object.entries(got.parts)) {
    const w = document(things, got.kit);
    notes[name] = w.notes;
    await new NodeIO().write(path.join(to, name + '.glb'), w.doc);
  }
  Object.entries(got.drawn).forEach(([s, png]) => {
    pics[s] = 'icon-' + [...s].map(c => c.codePointAt(0).toString(16)).join('-');
    fs.writeFileSync(path.join(to, pics[s] + '.png'), Buffer.from(png, 'base64'));
  });
  fs.writeFileSync(
    path.join(to, 'rooms.json'),
    JSON.stringify({ pieces: got.ids, shells: got.shells, icons: pics, notes }),
  );
}
module.exports = rooms;
if (require.main === module)
  (async () => {
    const lib = require(path.join(ROOT, 'tests/lib.js')),
      made = path.join(ROOT, 'godot/assets/made');
    await rooms(lib, path.join(made, 'rooms'));
    (await import('./split.mjs')).split(made);
    await lib.closeBrowser();
    process.exit(0);
  })().catch(e => {
    console.error(e);
    process.exit(1);
  });
