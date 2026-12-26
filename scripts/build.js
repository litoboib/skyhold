// Bundles index.html + css/ + js/ + assets/ into one self-contained file: dist/skyhold.html
// Also writes dist/app/: the same game as an app that installs on a phone's home screen and
// plays offline, once put on any https website (see "Install as an app" in the README).
const esbuild = require('esbuild'),
  fs = require('fs'),
  path = require('path'),
  // The 3D art in fewer letters, checked to unpack to the very same art.
  { compactArt } = require('./artpack');
// SKYHOLD_DIST and SKYHOLD_PACKS (folders, from the project's root) let a test build elsewhere
// with its own models; normally dist/ and assets/packs/.
const root = path.resolve(__dirname, '..'),
  dist = path.join(root, process.env.SKYHOLD_DIST || 'dist'),
  read = f => fs.readFileSync(path.join(root, f), 'utf8');
// An SVG picture as an address that holds it. Plain text is a quarter smaller than base64; only the
// few signs that would end the address or the page are written as codes. (One with a sign this
// does not cover goes in as base64, as before.)
const svgUrl = (/** @type {string} */ f) => {
  const svg = read(f)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
  if (/[^\x20-\x7e]|['&\\]|<(?:text|style|script)\b/.test(svg))
    return `data:image/svg+xml;base64,${Buffer.from(read(f)).toString('base64')}`;
  return (
    'data:image/svg+xml,' +
    svg
      .replace(/%/g, '%25')
      .replace(/#/g, '%23')
      .replace(/"/g, "'")
      .replace(/</g, '%3C')
      .replace(/>/g, '%3E')
  );
};
let html = read('index.html').replace('assets/icon.svg', () => svgUrl('assets/icon.svg'));
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)"\s*\/?>/g, (_, f) => {
  // Fonts and pictures the CSS points at (url('../assets/fonts/...'), assets/hud) go inside it.
  const css = read(f).replace(
    /url\('\.\.\/(assets\/(?:fonts|hud)\/[^']+\.(woff2|svg|webp|png))'\)/g,
    (_, p, kind) =>
      kind === 'svg'
        ? `url("${svgUrl(p)}")`
        : `url('data:${kind === 'woff2' ? 'font/woff2' : 'image/' + kind};base64,${fs.readFileSync(path.join(root, p)).toString('base64')}')`,
  );
  // Preserve rule order and browser fallbacks. Only compact the built stylesheets.
  const compact = esbuild.transformSync(css, {
    loader: 'css',
    sourcefile: f,
    minifyWhitespace: true,
    charset: 'utf8',
    legalComments: 'inline',
    logLevel: 'warning',
  });
  return `<style>${compact.code.trimEnd()}</style>`;
});
// The version shown in Settings and crash reports: package version, git commit, and the date.
function buildInfo() {
  let commit = '';
  try {
    commit = require('child_process')
      .execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch (e) {
    // Not a git checkout: the version alone.
  }
  return {
    v: require(path.join(root, 'package.json')).version,
    commit,
    date: new Date().toISOString().slice(0, 10),
  };
}
const scripts = [];
let art = ''; // the packed 3D art, as it stands in the single file
html = html.replace(/<script src="([^"]+)"><\/script>\n?/g, (_, f) => {
  if (f === 'js/assets3d.js') art = compactArt(read(f));
  scripts.push(f === 'js/assets3d.js' ? art : read(f).trimEnd());
  return scripts.length === 1 ? '@@SCRIPTS@@\n' : '';
});
// The source-only note (index.html opened from disk) has no place in the built file.
html = html.replace(/\s*<script data-source-only>[\s\S]*?<\/script>/, '');
// The game's modules, joined into one plain script by esbuild (it runs after the plain scripts
// above: three.js and the 3D art).
html = html.replace(/<script type="module" src="js\/game\.js"><\/script>\n?/, () => '');
// Pictures the code names ('assets/x.webp', in either kind of quotes) go inside it.
// Comments may name a picture to come (not there yet): those are left alone, and the check
// after the build stops it if code still names one that is missing.
const inlinePictures = code =>
  code.replace(/(['"])assets\/([^'"]+)\.webp\1/g, (all, q, n) => {
    const f = path.join(root, 'assets', n + '.webp');
    return fs.existsSync(f)
      ? `'data:image/webp;base64,${fs.readFileSync(f).toString('base64')}'`
      : all;
  });
async function build() {
  const info = buildInfo(),
    out = (
      await esbuild.build({
        entryPoints: [path.join(root, 'js/game.js')],
        bundle: true,
        format: 'iife',
        target: 'es2022',
        write: false,
        outdir: dist,
        sourcemap: 'external',
        legalComments: 'none',
        // Shorter names and no spaces: a smaller file that starts faster. Crash reports still trace
        // back to the source through the map (npm run trace).
        minify: true,
        charset: 'utf8',
        // __DEV__ false: the developer panel (js/dev.js) is dropped from the built game.
        define: { __BUILD__: JSON.stringify(info), __DEV__: 'false' },
        // Pictures go in as each module is read, before bundling, so the source map counts them
        // and crash reports still point at the right line and column.
        plugins: [
          {
            name: 'inline-pictures',
            setup(b) {
              b.onLoad({ filter: /[\\/]js[\\/][^\\/]+\.js$/ }, a => ({
                contents: inlinePictures(fs.readFileSync(a.path, 'utf8')),
                loader: 'js',
              }));
            },
          },
        ],
      })
    ).outputFiles,
    mapFile = out.find(f => f.path.endsWith('.map')),
    game = out
      .find(f => f.path.endsWith('.js'))
      .text.replace(/\n\/\/# sourceMappingURL=.*\s*$/, '')
      .trimEnd();
  scripts.push(game);
  let js = scripts.join('\n');
  // The plain scripts' pictures (the modules' went in as esbuild read them).
  js = inlinePictures(js);
  const missed = js.match(/["'`]assets\/[^"'`]+\.webp/g);
  if (missed) throw new Error('Pictures not inlined: ' + missed.join(', '));
  html = html.replace('@@SCRIPTS@@', () => `<script>\n${js}\n</script>`);
  // Every local file must be inlined: the single file has nothing beside it to load.
  const left = html.match(/(?:href|src)="(?!https?:|data:)[^"]+\.(?:css|js)"/g);
  if (left) throw new Error('Not inlined: ' + left.join(', '));
  fs.mkdirSync(dist, { recursive: true });
  fs.writeFileSync(path.join(dist, 'skyhold.html'), html);
  console.log(`Built dist/skyhold.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);

  // ---------- dist/app: installable and offline ----------
  const app = path.join(dist, 'app'),
    sha = b => require('crypto').createHash('sha1').update(b).digest('hex');
  fs.mkdirSync(app, { recursive: true });
  // Models kept as files of their own (scripts/packs.mjs): copied beside the app with their
  // content's fingerprint in the name, so a phone never keeps an old copy of a changed model.
  // The single file leaves them out (those champions keep the usual body).
  const packDir = path.join(root, process.env.SKYHOLD_PACKS || 'assets/packs'),
    packOut = path.join(app, 'packs'),
    packs = /** @type {Record<string, string>} */ ({});
  fs.rmSync(packOut, { recursive: true, force: true });
  if (fs.existsSync(packDir))
    for (const f of fs
      .readdirSync(packDir)
      .filter(f => f.endsWith('.glb'))
      .sort()) {
      const b = fs.readFileSync(path.join(packDir, f)),
        name = f.replace(/\.glb$/, ''),
        file = `packs/${name}.${sha(b).slice(0, 8)}.glb`;
      fs.mkdirSync(packOut, { recursive: true });
      fs.writeFileSync(path.join(app, file), b);
      packs[name] = file;
    }
  // In the app the packed 3D art, nearly half of the page, is a file of its own too: the start screen
  // does not wait for it, and an update downloads it only when the art has changed.
  if (html.split(art).length !== 2) throw new Error('The 3D art was not found in the built file');
  const artFile = `art.${sha(art).slice(0, 8)}.js`;
  for (const f of fs.readdirSync(app))
    if (/^(?:art|three)\..*\.js$/.test(f)) fs.rmSync(path.join(app, f));
  fs.writeFileSync(path.join(app, artFile), art);
  // So is three.js, a fifth of what is left: it changes only when the game uses a new part of it,
  // and an update of the game's own code no longer brings it along. It still runs before the game
  // does, as it did inside the page.
  const three = scripts[0],
    threeAt = '<script>\n' + three + '\n';
  if (html.split(threeAt).length !== 2) throw new Error('three.js was not found in the built file');
  const threeFile = `three.${sha(three).slice(0, 8)}.js`;
  fs.writeFileSync(path.join(app, threeFile), three);
  // Emberlyn's portrait too, the one large picture in the page: it hardly ever changes, and every
  // update brought it along. (The other pictures and the fonts stay in the page: they are small, and
  // on screen at once.) It is in the page once, as a text of its own; spaces fill the room it had, so
  // that crash reports still point at the right column.
  const picture = fs.readFileSync(path.join(root, 'assets/emberlyn.webp')),
    pictureFile = `emberlyn.${sha(picture).slice(0, 8)}.webp`,
    pictureAt = `"data:image/webp;base64,${picture.toString('base64')}"`;
  if (html.split(pictureAt).length !== 2)
    throw new Error("Emberlyn's portrait was not found once in the built file");
  for (const f of fs.readdirSync(app)) if (/^emberlyn\./.test(f)) fs.rmSync(path.join(app, f));
  fs.writeFileSync(path.join(app, pictureFile), picture);
  const ver = sha(html + JSON.stringify(packs)).slice(0, 10);
  // Optional offline Great Square edition. Keep the regular compact build and app unchanged.
  if (process.env.STONEBRIDGE === '1') {
    const town = {};
    for (const [key, file] of Object.entries(packs)) {
      if (key.startsWith('town-'))
        town[key] =
          'data:model/gltf-binary;base64,' +
          fs.readFileSync(path.join(app, file)).toString('base64');
    }
    if (!town['town-fountain']) throw Error('Stonebridge model packs missing');
    const offline = html.replace(
      '</head>',
      () => '<script>window.SKYHOLD_PACKS=' + JSON.stringify(town) + '</script></head>',
    );
    fs.writeFileSync(path.join(dist, 'stonebridge.html'), offline);
  }
  const appHtml = html
    // (An empty line stays in its place, so that crash reports still point at the right line. The name
    // comes first in the page: the offline helper looks for it there.)
    .replace(art, '')
    .replace(pictureAt, () => `"${pictureFile}"`.padEnd(pictureAt.length))
    // (As many empty lines as three.js had, for the same reason. On a weak signal it is asked for
    // twice more before the game starts: without it the town is a flat map until the next visit.)
    .replace(
      threeAt,
      () =>
        `<script src="${threeFile}"></script>` +
        `<script>window.THREE || document.write('<script src="${threeFile}?2"><\\/script>')</script>` +
        `<script>window.THREE || document.write('<script src="${threeFile}?3"><\\/script>')</script>` +
        '<script>\n' +
        '\n'.repeat(three.split('\n').length),
    )
    // (The offline helper keeps these files with the page: it reads their names here.)
    .replace(
      '<head>',
      () =>
        `<head><script>window.SKYHOLD_ART = '${artFile}'; window.SKYHOLD_LIB = '${threeFile}'; window.SKYHOLD_PIC = '${pictureFile}';</script>`,
    )
    .replace(
      '</head>',
      () =>
        `<script>window.SKYHOLD_PACKS = ${JSON.stringify(packs)};</script>\n` +
        '<link rel="manifest" href="manifest.webmanifest" />\n' +
        '<link rel="icon" href="icon-192.png" />\n' +
        '<link rel="apple-touch-icon" href="icon-192.png" />\n' +
        '<meta name="theme-color" content="#5a4bb5" />\n' +
        '<meta name="apple-mobile-web-app-capable" content="yes" />\n</head>',
    )
    .replace(
      /<\/body>(?![\s\S]*<\/body>)/,
      () =>
        // On a first visit the helper that keeps the game for offline play starts once the town's
        // models are here (js/square3dbuild.js), or after 45 seconds: it keeps the same files, and
        // earlier it took half the line from the game the player is waiting for.
        "<script>if ('serviceWorker' in navigator && location.protocol !== 'file:') {" +
        "const go = () => navigator.serviceWorker.register('sw.js').catch(() => {});" +
        'if (navigator.serviceWorker.controller) go(); else {' +
        "addEventListener('skyhold:models', go, { once: true }); setTimeout(go, 45000); }}" +
        '</script>\n</body>',
    );
  fs.writeFileSync(path.join(app, 'index.html'), appHtml);
  // The map from the built file back to js/*.js, for npm run trace (crash reports from testers).
  // It stays beside the build and is not part of the game. The game's code starts at line `line` of
  // skyhold.html and at line `app` of the app's page (which says more in its head); everything above
  // it is three.js and the 3D art.
  const gameLine = (/** @type {string} */ page) => {
    const at = page.indexOf(game.slice(0, 200));
    if (at < 0) throw new Error('The game code was not found in the built file');
    return page.slice(0, at).split('\n').length;
  };
  fs.writeFileSync(
    path.join(dist, 'skyhold.map.json'),
    JSON.stringify({
      build: info,
      line: gameLine(html),
      app: gameLine(appHtml),
      map: JSON.parse(mapFile.text),
    }),
  );
  for (const n of ['icon-192.png', 'icon-512.png'])
    fs.copyFileSync(path.join(root, 'assets', n), path.join(app, n));
  fs.writeFileSync(
    path.join(app, 'manifest.webmanifest'),
    JSON.stringify(
      {
        name: 'Skyhold',
        short_name: 'Skyhold',
        description: 'A fantasy auto-battler with town management.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#e8def2',
        theme_color: '#5a4bb5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(
    path.join(app, 'sw.js'),
    read('scripts/sw.js')
      .replace('@@VERSION@@', ver)
      .replace('@@PACKS@@', () => JSON.stringify(Object.values(packs))),
  );
  console.log(
    `Built dist/app/ (installable, offline; version ${ver}; ${Object.keys(packs).length} separate models)`,
  );
}
build().catch(e => {
  console.error(e);
  process.exit(1);
});
