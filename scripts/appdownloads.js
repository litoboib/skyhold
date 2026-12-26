// What the phone app (dist/app) downloads: on a first visit, when it is opened again, and when an
// update comes. A report in KB as they travel (squeezed with gzip, as GitHub Pages sends them).
//   node scripts/appdownloads.js
// The website here answers as GitHub Pages does: every file may be kept 10 minutes, and a file the
// phone already has costs one short answer ("not changed"). So that the later visits are as on
// another day, they are played with files that may be kept one second only.
const { execFileSync } = require('child_process'),
  crypto = require('crypto'),
  fs = require('fs'),
  http = require('http'),
  path = require('path'),
  zlib = require('zlib');
const root = path.resolve(__dirname, '..'),
  out = path.join(root, 'dist-test', 'appdownloads'),
  kb = (/** @type {number} */ n) => (n / 1024).toFixed(0).padStart(6) + ' KB';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
};
// What GitHub Pages squeezes on the way: text, and models too (their kind is on its list).
const SQUEEZED = ['.html', '.js', '.webmanifest', '.glb'];

// The app's website: `site.dir` is the version it has now, `site.keep` how long the phone may
// keep a file (seconds), `site.asked` every answer given: [file, status, bytes sent].
function website() {
  const site = {
    dir: '',
    keep: 600,
    asked: /** @type {[string, number, number][]} */ ([]),
    url: '',
    close: () => {},
  };
  const made = new Map();
  const server = http.createServer((q, a) => {
    let name = decodeURIComponent(new URL(q.url || '/', 'http://x').pathname).replace('/app/', '');
    if (!name) name = 'index.html';
    const file = path.join(site.dir, name);
    if (!file.startsWith(site.dir) || !fs.existsSync(file)) {
      site.asked.push([name, 404, 0]);
      a.writeHead(404);
      return a.end();
    }
    let f = made.get(file);
    if (!f) {
      const raw = fs.readFileSync(file),
        ext = path.extname(file);
      f = {
        tag: '"' + crypto.createHash('sha1').update(raw).digest('hex').slice(0, 16) + '"',
        body: SQUEEZED.includes(ext) ? zlib.gzipSync(raw) : raw,
        gz: SQUEEZED.includes(ext),
        type: TYPES[ext] || 'application/octet-stream',
      };
      made.set(file, f);
    }
    const head = { ETag: f.tag, 'Cache-Control': 'max-age=' + site.keep };
    if (q.headers['if-none-match'] === f.tag) {
      site.asked.push([name, 304, 0]);
      a.writeHead(304, head);
      return a.end();
    }
    site.asked.push([name, 200, f.body.length]);
    a.writeHead(200, {
      ...head,
      'Content-Type': f.type,
      'Content-Length': f.body.length,
      ...(f.gz ? { 'Content-Encoding': 'gzip' } : {}),
    });
    a.end(f.body);
  });
  server.listen(0);
  site.url = `http://localhost:${/** @type {any} */ (server.address()).port}/app/`;
  site.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return site;
}

// What was asked since the last report, by kind.
function report(site, title) {
  const kinds = {
      'the page': 0,
      'three.js': 0,
      '3D art': 0,
      portrait: 0,
      models: 0,
      'small files': 0,
      helper: 0,
    },
    count = { ...kinds },
    again = new Map();
  let same = 0;
  for (const [name, status, bytes] of site.asked) {
    if (status === 304) {
      same++;
      continue;
    }
    const kind =
      name === 'index.html'
        ? 'the page'
        : /^emberlyn\./.test(name)
          ? 'portrait'
          : /^three\./.test(name)
            ? 'three.js'
            : /^art\./.test(name)
              ? '3D art'
              : name.startsWith('packs/')
                ? 'models'
                : name === 'sw.js'
                  ? 'helper'
                  : 'small files';
    kinds[kind] += bytes;
    count[kind]++;
    again.set(name, (again.get(name) || 0) + 1);
  }
  const total = Object.values(kinds).reduce((a, b) => a + b, 0);
  console.log(`\n${title}: ${kb(total).trim()} downloaded`);
  for (const k in kinds)
    if (count[k])
      console.log(`  ${kb(kinds[k])}  ${k}${count[k] > 1 ? ' (' + count[k] + ' files)' : ''}`);
  console.log(`  ${String(same).padStart(6)}     short answers "not changed"`);
  const twice = [...again].filter(([, n]) => n > 1);
  console.log(
    twice.length
      ? '  DOWNLOADED MORE THAN ONCE: ' + twice.map(([f, n]) => `${f} ×${n}`).join(', ')
      : '  nothing downloaded twice',
  );
  site.asked.length = 0;
  return { total, kinds };
}

async function main() {
  // Two versions of the app: the game as it is, and one whose code alone has changed (its art and
  // models are the same), as most updates are.
  const a = path.join(out, 'a'),
    b = path.join(out, 'b');
  fs.rmSync(out, { recursive: true, force: true });
  execFileSync('node', [path.join(root, 'scripts/build.js')], {
    stdio: 'ignore',
    env: { ...process.env, SKYHOLD_DIST: path.relative(root, a) },
  });
  fs.cpSync(path.join(a, 'app'), path.join(b, 'app'), { recursive: true });
  const page2 = path.join(b, 'app/index.html'),
    helper2 = path.join(b, 'app/sw.js');
  fs.writeFileSync(
    page2,
    fs.readFileSync(page2, 'utf8').replace(/commit:(["'`])\w*\1/, 'commit:"cafe002"'),
  );
  const version = /VERSION = '(\w+)'/.exec(fs.readFileSync(helper2, 'utf8'))?.[1];
  if (!version) throw new Error('The helper has no version');
  fs.writeFileSync(
    helper2,
    fs
      .readFileSync(helper2, 'utf8')
      .replace(`VERSION = '${version}'`, `VERSION = 'next${version}'`),
  );
  const files = fs.readdirSync(path.join(a, 'app'), { recursive: true }).map(String),
    size = f => fs.statSync(path.join(a, 'app', f)).size,
    packs = files.filter(f => f.endsWith('.glb'));
  console.log('The app on the website (as stored there):');
  for (const f of files.filter(
    f => !f.endsWith('.glb') && fs.statSync(path.join(a, 'app', f)).isFile(),
  ))
    console.log(`  ${kb(size(f))}  ${f}`);
  console.log(`  ${kb(packs.reduce((n, f) => n + size(f), 0))}  ${packs.length} models (packs/)`);

  const { chromium } = require('playwright'),
    browser = await chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  // A phone that has never been here opens the app, founds a town and walks into it; the helper
  // that keeps the game for offline play then fetches the rest.
  const visit = async (/** @type {any} */ site) => {
    const ctx = await browser.newContext({
        viewport: { width: 844, height: 390 },
        hasTouch: true,
      }),
      page = await ctx.newPage();
    ctx.setDefaultTimeout(180000);
    await page.goto(site.url);
    await page.waitForFunction(() => typeof foundPlain === 'function' && typeof S === 'object');
    await page.evaluate(() => foundPlain('Aria'));
    await page.click('#town');
    await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig && SQ.loaded >= SQ.loading);
    await kept(page, '');
    return { ctx, page };
  };
  // Waits until the helper of the version named is in charge with all its models kept.
  const kept = (/** @type {any} */ page, /** @type {string} */ ver) =>
    page.waitForFunction(
      async ([ver, n]) => {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg || !reg.active || reg.installing || reg.waiting) return false;
        const names = await caches.keys();
        if (ver && !names.some(k => k.endsWith(':' + ver))) return false;
        const store = names.find(k => k.startsWith('skyhold-packs:'));
        return !!store && (await (await caches.open(store)).keys()).length >= n;
      },
      [ver, packs.length],
      { polling: 500 },
    );

  const site = website();
  site.dir = path.join(a, 'app');
  // 1. As it is on the day: files may be kept 10 minutes.
  const first = await visit(site),
    one = report(site, 'A first visit (open, found a town, walk into it; then kept for offline)');
  await first.ctx.close();

  // 2. Later days: the phone must ask about every file it kept.
  site.keep = 1;
  const { ctx, page } = await visit(site);
  site.asked.length = 0;
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => typeof S === 'object' && !!S);
  await page.evaluate(() => byId('town').click());
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig && SQ.loaded >= SQ.loading);
  await page.waitForTimeout(3000);
  const two = report(site, 'Opened again another day, nothing new');

  site.dir = path.join(b, 'app');
  await page.reload();
  await page.waitForFunction(() => typeof S === 'object' && !!S);
  await kept(page, 'next' + version);
  await page.waitForTimeout(2000);
  const three = report(site, 'An update whose code alone changed (same art, same models)');
  await ctx.close();
  await browser.close();
  site.close();
  fs.rmSync(out, { recursive: true, force: true });
  return { one, two, three };
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
