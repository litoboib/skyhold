// Shared helpers for the test suite: a browser, a fresh game, and a tiny assert.
const path = require('path');
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error(
    'The tests need Playwright: npm i -D playwright && npx playwright install chromium',
  );
  process.exit(2);
}
const ROOT = path.resolve(__dirname, '..');
// TEST_DIST=1 runs the tests against the built dist/skyhold.html instead of index.html.
const PAGE =
  'file://' + path.join(ROOT, process.env.TEST_DIST ? 'dist/skyhold.html' : 'index.html');

let browser = null;
// One browser for the whole run; software WebGL so the 3D views render anywhere.
async function getBrowser() {
  if (!browser)
    browser = await playwright.chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  return browser;
}
async function closeBrowser() {
  if (browser) await browser.close();
  browser = null;
}

// A new phone-sized page with the game loaded and a clean save. `errors` collects page errors
// and console errors (GPU driver chatter is ignored). opts.init runs before the game loads;
// opts.seed makes its randomness repeat.
async function open(opts = {}) {
  const b = await getBrowser();
  const ctx = await b.newContext({
    viewport: opts.viewport || { width: 400, height: 820 },
    deviceScaleFactor: opts.scale || 1,
    hasTouch: !!opts.touch,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  page.on('console', m => {
    if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text());
  });
  // opts.seed makes the game's randomness repeat (see the top of js/core.js).
  if (opts.seed !== undefined)
    await page.addInitScript(seed => (window.SKYHOLD_SEED = seed), String(opts.seed));
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(PAGE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(400);
  page.errors = errors;
  page.done = () => ctx.close();
  return page;
}

// Founds a town with a hero named Aria, then summons n more champions.
async function newGame(page, n = 4) {
  await page.click('text=Town');
  await page.waitForTimeout(200);
  await page.fill('#hname', 'Aria');
  await page.click('[data-h="go"]');
  await page.waitForTimeout(200);
  await page.evaluate(n => {
    S.res.gold = 9999;
    for (let i = 0; i < n; i++) summonOne();
  }, n);
}

// Waits for the 3D renderer to finish loading its art.
const wait3d = page => page.waitForFunction(() => T3 && T3.ready, null, { timeout: 30000 });

class Fail extends Error {}
function ok(cond, msg) {
  if (!cond) throw new Fail(msg);
}
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Fail(`${msg}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
}
// Fails if the page logged any errors.
function noErrors(page) {
  ok(!page.errors.length, 'page errors: ' + page.errors.slice(0, 3).join(' | '));
}

module.exports = { open, newGame, wait3d, ok, eq, noErrors, closeBrowser, getBrowser, ROOT, Fail };

// Opens a page, runs fn(page), checks it logged no errors, and closes it.
async function withPage(opts, fn) {
  if (typeof opts === 'function') [opts, fn] = [{}, opts];
  const page = await open(opts);
  try {
    await fn(page);
    if (!opts.allowErrors) noErrors(page);
  } finally {
    await page.done();
  }
}
module.exports.withPage = withPage;
