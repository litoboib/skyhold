// Shared helpers for the test suite: browsers, a fresh game, and a tiny assert.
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
const coverage = require('./coverage'),
  quality = require('./quality'),
  { Fail, ok, eq } = require('./assert');
// The game runs from a local server (browsers load modules only over http). TEST_DIST=1 runs the
// tests against the built dist/skyhold.html instead. That file also opens straight from disk
// (app.test.js checks it does), but the run loads it from the server: from disk, a busy browser
// can lose a page's saved data across a reload, which would make the tests fail at random.
let server = null;
function startServer() {
  if (!server) {
    server = require('../scripts/serve.js')(0, true);
    server.unref();
  }
}

// Builds the game (dist/) from the files as they are, once in a run however many cases ask: a second
// build would be the same, and would rewrite the files under a case that is loading them.
let built = false;
function buildOnce() {
  if (built) return;
  require('child_process').execFileSync('node', [path.join(ROOT, 'scripts/build.js')], {
    stdio: 'ignore',
  });
  built = true;
}

// The browsers open now; whether a case is using each; and, after one, whether it can take another.
/** @type {{ app: Promise<import('playwright').Browser>, used: boolean, rested?: Promise<boolean> }[]} */
let browsers = [];
// A browser context (a visitor with nothing saved) in a browser no other case is using, so cases
// that run at once have one each. All pages of a browser draw their 3D in one process, one after
// the other: two battles side by side in one browser each draw at two thirds of the pace they have
// in browsers of their own, and one that is opening holds the other up for half a second at a time.
// Software WebGL so the 3D views render anywhere.
async function newContext(opts) {
  startServer();
  let b;
  while ((b = browsers.find(b => !b.used))) {
    b.used = true;
    if (await b.rested) break;
    browsers.splice(browsers.indexOf(b), 1);
    b.app.then(app => app.close()).catch(() => {}); // (which may take a stuck one long)
  }
  if (!b) {
    // TEST_HINT=full draws letters as a machine that rounds each to whole pixels does (GitHub's
    // do; this one does not): words come out a little wider there.
    const hint = process.env.TEST_HINT ? ['--font-render-hinting=' + process.env.TEST_HINT] : [];
    const app = playwright.chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...hint],
    });
    browsers.push((b = { app, used: true }));
  }
  const app = await b.app,
    ctx = await app.newContext(opts);
  // How long a tap or a wait may take before it counts as failed. None of them checks how fast the
  // game is, and a tap waits for several new pictures: right after a town or a battle opens, one
  // picture alone took 11 seconds on a processor shared by five pages, and a tap up to 29. So a
  // case needs no limit of its own, and a shorter one fails on GitHub's machines now and then.
  ctx.setDefaultTimeout(60000);
  ctx.on('close', () => {
    b.rested = rested(app);
    b.used = false;
  });
  return ctx;
}
// Whether a browser is done with the page just closed. What a 3D town still had to draw could go on
// for over 30 seconds, and the next case in that browser got no picture at all, so its first tap
// timed out. So it must first draw a dot in 3D and show an empty page; one that cannot within 6
// seconds is replaced. (The page alone is no proof: it is shown at once, and the browser stops a
// moment later, when it clears the old 3D away. The dot has to wait its turn behind all that. A
// new browser for every case is no answer: preparing the 3D afresh made them a third slower.)
async function rested(app) {
  const page = app.newPage(),
    drawn = page
      .then(async p => {
        await p.evaluate(() => {
          const g = document.createElement('canvas').getContext('webgl');
          g.clear(g.COLOR_BUFFER_BIT);
          g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
        });
        // eslint-disable-next-line skyhold/waits -- one that is late is replaced, and no case fails
        await p.screenshot({ timeout: 5000 });
      })
      .then(
        () => true,
        () => false,
      ),
    // (A stuck browser may not even open the page.)
    late = new Promise(r => setTimeout(r, 6000, false));
  const ok = await Promise.race([drawn, late]);
  page.then(p => p.close()).catch(() => {});
  return ok;
}
async function closeBrowser() {
  const all = browsers;
  browsers = [];
  await Promise.all(all.map(async b => (await b.app).close()));
}

// A new phone-sized page with the game loaded and a clean save. `errors` collects page errors
// and console errors (GPU driver chatter is ignored). opts.init runs before the game loads;
// opts.seed makes its randomness repeat. opts.query is added to the address, such as
// '?dev'; TEST_QUERY does it for every case of a run.
async function open(opts = {}) {
  const ctx = await newContext({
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
  // opts.clock: the page's clock starts on a set morning (or, for a number, at that time in ms since
  // 1970) and a test can move it on (page.clock.fastForward). It also runs on in real time, which
  // counts on a slow machine, until page.clock.pauseAt stops it.
  if (opts.clock)
    await page.clock.install({
      time: new Date(typeof opts.clock === 'number' ? opts.clock : '2026-06-01T08:00:00Z'),
    });
  // opts.seed makes the game's randomness repeat (see the top of js/core.js).
  if (opts.seed !== undefined)
    await page.addInitScript(seed => (window.SKYHOLD_SEED = seed), String(opts.seed));
  const level = quality.level();
  if (level !== 'full') await page.addInitScript(quality.set, level);
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(
    `http://localhost:${server.address().port}/${process.env.TEST_DIST ? 'dist/skyhold.html' : 'index.html'}${opts.query || process.env.TEST_QUERY || ''}`,
  );
  await started(page);
  page.errors = errors;
  page.done = async () => {
    await coverage.stop(page);
    await settle(page);
    await ctx.close();
  };
  return page;
}

// Lets the machine draw what the page has asked for before the page closes. A case that steps the town
// or a battle by hand asks for hundreds of pictures without a pause; closing the page does not take
// them back, and the next page of that browser stood still behind them (a reload for over 30 seconds).
async function settle(page) {
  const done = page.evaluate(() => void (typeof T3 === 'object' && T3?.ren.getContext().finish()));
  // (A page that crashed, or was left stuck, has nothing to wait for: rested() looks at its browser.)
  let late;
  await Promise.race([done.catch(() => {}), new Promise(r => (late = setTimeout(r, 60000)))]);
  clearTimeout(late);
}

// Stops the page's clock (opts.clock): from here on it moves only when the test says so. It can only be
// stopped at a moment still to come, and a slow machine may take longer than the second it is given to
// get there: then it is given more.
async function stopClock(page) {
  for (let ahead = 1000; ; ahead *= 4)
    try {
      return await page.clock.pauseAt(await page.evaluate(ms => Date.now() + ms, ahead));
    } catch (e) {
      if (ahead > 60000 || !/to the past/.test(e.message)) throw e;
    }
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

// Founds a town past the opening (foundPlain in js/opening.js; the opening itself is played in
// tests/opening.test.js) with a hero named Aria, then summons n more champions.
async function newGame(page, n = 4) {
  await page.evaluate(() => foundPlain('Aria'));
  // A slow, busy machine can take a while to show the lobby: allow it a full minute.
  await page.click('#town', { timeout: 60000 });
  await page.waitForTimeout(200);
  await page.evaluate(n => {
    for (let i = 0; i < n; i++) summonOne();
  }, n);
}

// Waits for the 3D renderer to finish loading its art.
const wait3d = page => page.waitForFunction(() => T3 && T3.ready);

// Waits for Stonebridge, the town in 3D: built, and its loading screen gone. Until then that
// screen lies over the town, and a tap lands on it instead of on the town (a slow machine brings
// the models in for 15 seconds or more; the game itself stops waiting after SQV.wait).
const inStreets = page =>
  page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig && SQ.loaded >= SQ.loading, null, {
    timeout: 60000,
  });

// Waits until a camera that eases after you has stopped: at() gives its position (null: no camera
// yet), which must stay (almost) the same for 5 frames in a row. Counted in frames, not in time: a slow machine may
// draw fewer than three frames a second, and between two of them every camera stands still. (It
// takes about 40 frames to come to rest, so such a machine needs the whole minute.)
const camStill = (page, at) =>
  page.waitForFunction(
    at =>
      new Promise(done => {
        const pos = () => eval(at)();
        let n = 0,
          last = pos();
        const step = () => {
          const now = pos();
          n = now && last && now.every((v, i) => Math.abs(v - last[i]) < 1e-4) ? n + 1 : 0;
          last = now;
          if (n >= 5) done(true);
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    at.toString(),
    { timeout: 60000 },
  );

// Waits until the page has made n more pictures, 3D or not. For seeing that something stands still:
// what moves does so once a picture, and a fixed pause may hold not even one on a slow machine, so
// that nothing could have moved.
const frames = (page, n) =>
  page.evaluate(
    n =>
      new Promise(done => {
        const next = () => (n-- > 0 ? requestAnimationFrame(next) : done(true));
        next();
      }),
    n,
  );

// Waits until the 3D view has drawn n more frames. What a view does as it is drawn (loading its
// pictures onto the graphics chip, resizing) takes frames, and in a fixed pause a slow machine may
// not draw one.
async function drawn(page, n) {
  const from = await page.evaluate(() => T3.ren.info.render.frame);
  await shows(
    page,
    to => T3.ren.info.render.frame >= to,
    `${n} more frames after ${from}`,
    from + n,
  );
}
// Waits up to a minute for the 3D view to be as fn says. If it never is, the failure tells what the
// game was doing, to tell a slow machine from a view that stopped or never opened.
async function shows(page, fn, what, arg = null) {
  await page.waitForFunction(fn, arg, { timeout: 60000 }).catch(async e => {
    const now = await page.evaluate(() => ({
      frames: T3?.ren.info.render.frame,
      ready: T3?.ready,
      broken: t3Broken && t3Why,
      town: SQ.open && [SQ.loaded, SQ.loading, !!TW.raf],
      room: [!!IN, !!I3],
      battle: !!R && { mode: R.mode, t: R.t, over: R.over, drawn: D3?.R === R },
      busy: [RUN.busy, UI.busy],
      party: S.champs.length,
      asked: [...document.querySelectorAll('dialog[open]')].map(d => d.id),
      view: UI.view,
    }));
    throw new Fail(`${what}: ${e.message} ${JSON.stringify(now)}`);
  });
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
  inStreets,
  camStill,
  drawn,
  frames,
  stopClock,
  shows,
  tapsAt,
  tapMadeAt,
  restThumb,
  ok,
  eq,
  noErrors,
  closeBrowser,
  buildOnce,
  newContext,
  ROOT,
  Fail,
};

// Before a sliding thumb lets go, if a tap comes after: it rests where it is. The browser takes a slide
// that ends without a pause for a flick, and a tap within a few hundredths of a second after it for
// the finger that stops the flick, with no click. same: sends the last move once more.
async function restThumb(page, same) {
  await page.waitForTimeout(300);
  await same();
}

// Taps the same spot n times, `every` ms apart. Each tap carries the time it is meant for: a busy
// machine delivers them further apart than a finger would, and the game goes by the tap's own time.
// from: the time of the first; it is given back, for more taps that belong to the same double tap.
async function tapsAt(page, x, y, n, every = 0, from = Date.now()) {
  const cdp = await page.context().newCDPSession(page);
  for (let i = 0; i < n; i++) {
    if (i) await page.waitForTimeout(every);
    const timestamp = (from + i * every) / 1000;
    await Promise.all([
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
        timestamp,
      }),
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
        timestamp: timestamp + 0.01,
      }),
    ]);
  }
  await cdp.detach();
  return from;
}

/**
 * A tap whose finger came down at `ms` (a time of the test's own machine; it left a twentieth of a second
 * later), handed to the page now. It is back once the page has heard of the finger leaving, and of the click if one came.
 */
async function tapMadeAt(page, at, ms) {
  const input = await page.context().newCDPSession(page),
    touch = (type, touchPoints, ms) =>
      input.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: ms / 1000 });
  await page.evaluate(() => {
    window.ups = 0;
    addEventListener('pointerup', () => window.ups++, { capture: true, once: true });
  });
  await touch('touchStart', [at], ms);
  await touch('touchEnd', [], ms + 50);
  await page.waitForFunction(() => window.ups > 0);
  // (The click, if one comes of it, follows at once.)
  await page.waitForTimeout(150);
  await input.detach();
}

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
