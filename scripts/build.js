// Bundles index.html + css/ + js/ + assets/ into one self-contained file: dist/skyhold.html
// Also writes dist/app/: the same game as an app that installs on a phone's home screen and
// plays offline, once put on any https website (see "Install as an app" in the README).
const esbuild = require('esbuild'),
  fs = require('fs'),
  path = require('path');
const root = path.resolve(__dirname, '..'),
  read = f => fs.readFileSync(path.join(root, f), 'utf8');
let html = read('index.html').replace(
  'assets/icon.svg',
  `data:image/svg+xml;base64,${Buffer.from(read('assets/icon.svg')).toString('base64')}`,
);
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"]+)"\s*\/?>/g, (_, f) => {
  // Fonts the CSS points at (url('../assets/fonts/...')) go inside it.
  const css = read(f).replace(
    /url\('\.\.\/(assets\/fonts\/[^']+\.woff2)'\)/g,
    (_, p) =>
      `url('data:font/woff2;base64,${fs.readFileSync(path.join(root, p)).toString('base64')}')`,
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
html = html.replace(/<script src="([^"]+)"><\/script>\n?/g, (_, f) => {
  scripts.push(read(f).trimEnd());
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
        outdir: path.join(root, 'dist'),
        sourcemap: 'external',
        legalComments: 'none',
        // Shorter names and no spaces: a smaller file that starts faster. Crash reports still trace
        // back to the source through the map (npm run trace).
        minify: true,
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
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.writeFileSync(path.join(root, 'dist', 'skyhold.html'), html);
  // The map from the built file back to js/*.js, for npm run trace (crash reports from testers).
  // It stays beside the build and is not part of the game. The game's code starts at line
  // `line` of skyhold.html; everything above it is three.js and the 3D art.
  const gameAt = html.indexOf(game.slice(0, 200));
  if (gameAt < 0) throw new Error('The game code was not found in the built file');
  fs.writeFileSync(
    path.join(root, 'dist', 'skyhold.map.json'),
    JSON.stringify({
      build: info,
      line: html.slice(0, gameAt).split('\n').length,
      map: JSON.parse(mapFile.text),
    }),
  );
  console.log(`Built dist/skyhold.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);

  // ---------- dist/app: installable and offline ----------
  const app = path.join(root, 'dist', 'app'),
    ver = require('crypto').createHash('sha1').update(html).digest('hex').slice(0, 10);
  fs.mkdirSync(app, { recursive: true });
  const appHtml = html
    .replace(
      '</head>',
      () =>
        '<link rel="manifest" href="manifest.webmanifest" />\n' +
        '<link rel="icon" href="icon-192.png" />\n' +
        '<link rel="apple-touch-icon" href="icon-192.png" />\n' +
        '<meta name="theme-color" content="#5a4bb5" />\n' +
        '<meta name="apple-mobile-web-app-capable" content="yes" />\n</head>',
    )
    .replace(
      /<\/body>(?![\s\S]*<\/body>)/,
      () =>
        "<script>if ('serviceWorker' in navigator && location.protocol !== 'file:') " +
        "navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n</body>",
    );
  fs.writeFileSync(path.join(app, 'index.html'), appHtml);
  for (const n of ['icon-192.png', 'icon-512.png'])
    fs.copyFileSync(path.join(root, 'assets', n), path.join(app, n));
  fs.writeFileSync(
    path.join(app, 'manifest.webmanifest'),
    JSON.stringify(
      {
        name: 'Skyhold',
        short_name: 'Skyhold',
        description: 'A fantasy auto-battler with island town management.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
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
  fs.writeFileSync(path.join(app, 'sw.js'), read('scripts/sw.js').replace('@@VERSION@@', ver));
  console.log(`Built dist/app/ (installable, offline; version ${ver})`);
}
build().catch(e => {
  console.error(e);
  process.exit(1);
});
