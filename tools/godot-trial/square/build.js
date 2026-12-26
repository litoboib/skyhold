// TRIAL (tools/godot-trial/README.md): puts the Great Square together for Godot and exports it as a web page.
//   node tools/godot-trial/square/build.js <Godot 4.8> <web_nothreads_release.zip of its export templates>
// Needs the models without compression in dist/models/ (scripts/plainmodels.mjs).
// Writes dist/godot-square/project (what Godot opens) and dist/godot-square/web (the page).
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process'),
  { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '../../..'),
  OUT = path.join(ROOT, 'dist/godot-square'),
  PROJECT = path.join(OUT, 'project'),
  WEB = path.join(OUT, 'web'),
  MODELS = path.join(ROOT, 'dist/models'),
  [godot, template] = process.argv.slice(2);
const CELL = 0.5,
  REACH = 58;

(async () => {
  if (!godot || !template) throw new Error('Give the paths of Godot and of its web template');
  const js = f => import(pathToFileURL(path.join(ROOT, 'js', f)).href),
    { PLACES } = await js('stonebridgeplaces.js'),
    { ROWS } = await js('stonebridge.js'),
    { heightAt } = await js('stonebridgeground.js'),
    { blocked } = await js('stonebridgeblock.js');
  /** @type {Record<string, number[][]>} */
  const placed = {};
  for (const [name, ...m] of PLACES.placed) (placed[name] ||= []).push(m);
  // (The houses in rows: as townKinds() in js/square3dbuild.js.)
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k,
      y = -PLACES.models['house-a'].box[1] * k;
    placed['house-a'].push([c, 0, -s, 0, k, 0, s, 0, c, x, y, z]);
  }
  const side = (2 * REACH) / CELL + 1,
    heights = [],
    free = [],
    on = i => i * CELL - REACH;
  for (let r = 0; r < side; r++)
    for (let c = 0; c < side; c++) {
      heights.push(+heightAt(on(c), on(r)).toFixed(3));
      free.push(+!blocked(on(c), on(r)));
    }
  // Nobody steps over the edge of the terrace.
  heights.forEach((h, i) => {
    if ([1, side].some(d => Math.abs((heights[i + d] ?? h) - h) > 0.6)) free[i] = 0;
  });
  fs.rmSync(OUT, { recursive: true, force: true }); // (this script's own folder)
  fs.mkdirSync(path.join(PROJECT, 'models'), { recursive: true });
  fs.mkdirSync(WEB, { recursive: true });
  for (const f of ['project.godot', 'square.tscn', 'square.gd'])
    fs.copyFileSync(path.join(__dirname, f), path.join(PROJECT, f));
  const presets = fs.readFileSync(path.join(__dirname, 'export_presets.cfg'), 'utf8');
  fs.writeFileSync(
    path.join(PROJECT, 'export_presets.cfg'),
    presets.replace('TEMPLATE', path.resolve(template)),
  );
  for (const kind in placed)
    fs.copyFileSync(
      path.join(MODELS, `town-${kind}.glb`),
      path.join(PROJECT, `models/${kind}.glb`),
    );
  fs.copyFileSync(path.join(MODELS, 'battlemage.glb'), path.join(PROJECT, 'models/hero.glb'));
  // (The hero's model stands 2 high about its middle; a champion is 1.3. The camera: camDist() of
  // js/town3dcam.js, as far back as Stonebridge's lens, js/square3dview.js.)
  const hero = { scale: 0.68, lift: 0, run: 'Running', idle: 'Idle_9' },
    far = (6.5 / (2 * Math.tan((19 * Math.PI) / 180))) * 1.62;
  fs.writeFileSync(
    path.join(PROJECT, 'town.json'),
    JSON.stringify({
      cell: CELL,
      reach: REACH,
      side,
      heights,
      free: free.join(''),
      placed,
      hero,
      far,
    }),
  );
  const run = (...args) =>
    execFileSync(godot, ['--headless', '--path', PROJECT, ...args], {
      encoding: 'utf8',
      stdio: 'pipe',
    });
  const said = run('--import') + run('--export-release', 'Web', path.join(WEB, 'index.html'));
  if (/ERROR/.test(said)) throw new Error(said);
  // (A page needs a word on what it is, for whoever looks for it among their pages.)
  const page = path.join(WEB, 'index.html');
  fs.writeFileSync(
    page,
    fs
      .readFileSync(page, 'utf8')
      .replace(
        '</title>',
        `</title>\n\t\t<meta name="claude:search" content="A trial of the Godot game engine: the Great ` +
          'Square of a fantasy town in 3D, seen from above. Walk a champion about by dragging a thumb. ' +
          'Shows how many pictures a second the phone draws; buttons turn shadows and sharpness down.">',
      ),
  );
  const mb = f => (fs.statSync(path.join(WEB, f)).size / 1e6).toFixed(1) + ' MB';
  for (const f of fs.readdirSync(WEB)) console.log(f, mb(f));
})().catch(e => {
  console.error(e.stdout || '', e.stderr || '', e.message);
  process.exit(1);
});
