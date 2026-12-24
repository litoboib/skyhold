// Photographs the menus as they are and in each look tried out (js/looks.js), at the size of the
// owner's phone, and puts them together: docs/looks/<look>.jpg, today's pictures beside each one's.
//   node scripts/looks.js [folder] [look ...]   (needs ImageMagick for the sheets)
// With a folder, the single pictures are kept there. SIZE=640x360 and TEXT=1.3 try another screen
// or larger text (single pictures only: the sheets are for 840x640).
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const serve = require('./serve.js');

const ROOT = path.resolve(__dirname, '..'),
  LOOKS = { iron: 'Iron and gold', leather: 'Leather and parchment', ember: 'Stone and ember' },
  [dir, ...only] = process.argv.slice(2),
  OUT = dir ? path.resolve(dir) : fs.mkdtempSync(path.join(os.tmpdir(), 'looks-')),
  [width, height] = (process.env.SIZE || '840x640').split('x').map(Number),
  TEXT = +(process.env.TEXT || 1),
  WHOLE = !process.env.SIZE && !process.env.TEXT;

// What is on each picture: the page is told to show it, in the game's own names.
const go = (/** @type {string} */ tab, /** @type {object} */ more = {}) => [
  ([tab, more]) => {
    UI.view = 'game';
    Object.assign(UI, { tab, msel: null, ugrid: true, utab: 'combat', ...more });
    draw();
  },
  [tab, more],
];
const SCREENS = {
  town: go('town'),
  units: go('units'),
  champion: go('units', { ugrid: false, usel: 0 }),
  inventory: go('inv'),
  party: go('party'),
  store: go('store'),
  inn: go('lodge'),
  settings: [
    () => {
      UI.view = 'lobby'; // (where the gear is)
      draw();
      openSet(true);
    },
  ],
  question: [
    () => {
      openSet(false);
      Object.assign(UI, { view: 'game', tab: 'units', ugrid: true });
      draw();
      askDissolve([S.champs[1].name], () => {});
    },
  ],
};

async function shoot(browser, port, look) {
  const ctx = await browser.newContext({
      viewport: { width, height },
      hasTouch: true,
      timezoneId: 'UTC',
      locale: 'en-US',
    }),
    page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-06-12T14:00:00Z')); // clear weather
  await page.addInitScript(() => {
    window.SKYHOLD_SEED = 'looks';
    let a = 7; // (what only looks different repeats too)
    Math.random = () => (a = (a * 16807) % 2147483647) / 2147483647;
  });
  await page.goto(`http://localhost:${port}/index.html${look === 'today' ? '' : '?look=' + look}`);
  await page.waitForFunction(() => document.readyState === 'complete' && typeof S === 'object');
  await page.click('text=Town');
  await page.fill('#hname', 'Aria');
  await page.click('[data-h="go"]');
  await page.evaluate(text => {
    for (let i = 0; i < 7; i++) summonOne();
    townGain(4000); // half of it fills the portal: enough left for some of the store
    SET.anim = false;
    document.documentElement.style.setProperty('--ts', String(text));
    save();
    draw();
  }, TEXT);
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.loaded >= SQ.loading, null, {
    timeout: 120000,
  });
  await page.evaluate(() => (TW.men = [TW.you])); // nobody else about: they stroll off in some
  for (const [name, [show, arg]] of Object.entries(SCREENS)) {
    await page.evaluate(show, arg);
    await page.evaluate(() => document.fonts.ready);
    // (The champions' figures come one a frame.)
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('.ccard')].every(c => {
          const pic = c.querySelector('img');
          return !c.checkVisibility() || (pic && !pic.src.includes('#fig-'));
        }),
      null,
      { timeout: 30000 },
    );
    await page.waitForTimeout(name === 'town' ? 4000 : 1500);
    await page.screenshot({ path: path.join(OUT, `${look}-${name}.png`) });
  }
  await ctx.close();
}

// One sheet: each screen as a pair, today's picture on the left and the look's on the right; two
// pairs to a row.
function sheet(look) {
  const label = (/** @type {string} */ s) => s[0].toUpperCase() + s.slice(1),
    tiles = Object.keys(SCREENS).flatMap(s => [
      ['-label', `${label(s)}: today`, path.join(OUT, `today-${s}.png`)],
      ['-label', `${label(s)}: ${LOOKS[look]}`, path.join(OUT, `${look}-${s}.png`)],
    ]);
  const file = path.join(ROOT, 'docs/looks', look + '.jpg');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync('montage', [
    ...['-background', '#161412', '-fill', '#eadfc8', '-pointsize', '17'],
    ...tiles.flat(),
    ...['-resize', '560x', '-tile', '4x', '-geometry', '+6+5'],
    ...['-strip', '-define', 'jpeg:extent=390kb', file],
  ]);
  console.log(file, Math.round(fs.statSync(file).size / 1024) + ' KB');
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = serve(0, true),
    port = /** @type {import('net').AddressInfo} */ (server.address()).port,
    browser = await chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    }),
    looks = only.length ? only : ['today', ...Object.keys(LOOKS)];
  await Promise.all(looks.map(look => shoot(browser, port, look)));
  await browser.close();
  server.close();
  if (WHOLE)
    for (const look of looks)
      if (look !== 'today' && fs.existsSync(path.join(OUT, 'today-town.png'))) sheet(look);
})();
