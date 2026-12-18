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
const coverage = require('./coverage');
// The game runs from a local server (browsers load modules only over http). TEST_DIST=1 runs the
// tests against the built dist/skyhold.html instead. That file also opens straight from disk
// (app.test.js checks it does), but the run loads it from the server: from disk, a busy browser
// can lose a page's saved data across a reload, which would make the tests fail at random.
const PORT = 9300 + Math.floor(Math.random() * 500);
let server = null;
const PAGE = `http://localhost:${PORT}/${process.env.TEST_DIST ? 'dist/skyhold.html' : 'index.html'}`;
function startServer() {
  if (!server) {
    server = require('../scripts/serve.js')(PORT, true);
    server.unref();
  }
}

let browser = null;
// One browser for the whole run; software WebGL so the 3D views render anywhere.
async function getBrowser() {
  startServer();
  if (!browser)
    browser = playwright.chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
  return browser;
}
async function closeBrowser() {
  if (browser) await (await browser).close();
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
    ...(opts.calm ? { timezoneId: 'UTC', locale: 'en-US' } : {}),
  });
  const page = await ctx.newPage();
  await coverage.start(page);
  // TEST_SLOW=4 runs the page on a processor 4 times slower, like a slow machine or phone.
  if (process.env.TEST_SLOW)
    await (
      await ctx.newCDPSession(page)
    ).send('Emulation.setCPUThrottlingRate', {
      rate: +process.env.TEST_SLOW,
    });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  page.on('console', m => {
    if (m.type() === 'error' && !/GL Driver|GPU stall/.test(m.text())) errors.push(m.text());
  });
  // opts.calm: the same picture every run, for picture checks. A fixed clock (weather and time
  // of day follow it), and visual effects' randomness repeats too.
  if (opts.calm) {
    await page.clock.setFixedTime(new Date('2026-06-12T14:00:00Z')); // clear weather
    await page.addInitScript(() => {
      let a = 12345;
      Math.random = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    });
  }
  // opts.clock: the page's clock stands still unless the test moves it (page.clock.fastForward).
  // A number starts it at that time (ms since 1970) instead of the usual morning.
  if (opts.clock)
    await page.clock.install({
      time: new Date(typeof opts.clock === 'number' ? opts.clock : '2026-06-01T08:00:00Z'),
    });
  // opts.seed makes the game's randomness repeat (see the top of js/core.js).
  if (opts.seed !== undefined)
    await page.addInitScript(seed => (window.SKYHOLD_SEED = seed), String(opts.seed));
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(PAGE);
  await started(page);
  page.errors = errors;
  page.done = async () => {
    await coverage.stop(page);
    await ctx.close();
  };
  return page;
}

// Waits until the game has started (its save is loaded), then a moment for the first frames.
// A fixed wait alone is not enough on a busy machine.
async function started(page) {
  await page.waitForFunction(() => document.readyState === 'complete' && typeof S === 'object');
  await page.waitForTimeout(200);
}

// Reloads the game with raw text as its save. The save goes in as the page starts, before the
// game does, so none of the game's own saves (it saves on timers) can land in between. (A new
// page starts with no save: each has a browser context of its own.)
async function reloadWith(page, raw) {
  await page.addInitScript(
    ([mark, r]) => {
      if (localStorage.getItem('skyhold-plant') === mark) return;
      localStorage.setItem('skyhold', r);
      localStorage.setItem('skyhold-plant', mark);
    },
    [String(Math.random()), raw],
  );
  await page.reload();
  await started(page);
}

// Founds a town with a hero named Aria, then summons n more champions.
async function newGame(page, n = 4) {
  // A slow, busy machine can take a while to show the lobby: allow it a full minute.
  await page.click('text=Town', { timeout: 60000 });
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

module.exports = {
  open,
  newGame,
  reloadWith,
  started,
  wait3d,
  ok,
  eq,
  noErrors,
  closeBrowser,
  getBrowser,
  ROOT,
  Fail,
};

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
