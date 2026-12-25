// Photographs the menus as they are and in each look tried out (js/looks.js), at the size of the
// owner's phone, and puts them together in docs/looks/.
//   node scripts/looks.js [folder] [version ...]   (needs ImageMagick for the sheets)
// A version is a look (iron, leather, ember), with "-drawn" after it for the drawn pictures in
// place of emoji (js/pictos.js), or today or today-drawn. The sheets:
//   <look>.jpg             today beside the look, emoji and all
//   iron-drawn.jpg         today beside iron with the drawn pictures: the main screens
//   iron-drawn-more.jpg    the same for the pages opened now and then
//   iron-drawn-fight.jpg   the same for a fight and a trip into the Mist
//   iron-drawn-opening.jpg the same for how a new town begins
//   looks-three.jpg        three screens in the three looks, drawn pictures: to choose by
//   others-drawn.jpg       leather and ember with the drawn pictures, a few screens
//   pictures.jpg           every drawn picture, at its real size and four times as large
// With a folder, the single pictures are kept there (and sheets are made of all that are in it).
// SIZE=640x360 and TEXT=1.3 try another screen or larger text (single pictures only: the sheets
// are for 840x640). SHOOT=0 only puts the sheets together from the folder. ONLY='tax;trip' takes
// just those screens.
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const serve = require('./serve.js');
const { setup, START, MAIN, MORE } = require('./lookscreens.js');

const ROOT = path.resolve(__dirname, '..'),
  LOOKS = { iron: 'Iron and gold', leather: 'Leather and parchment', ember: 'Stone and ember' },
  [dir, ...only] = process.argv.slice(2),
  OUT = dir ? path.resolve(dir) : fs.mkdtempSync(path.join(os.tmpdir(), 'looks-')),
  [width, height] = (process.env.SIZE || '840x640').split('x').map(Number),
  TEXT = +(process.env.TEXT || 1),
  ONLY = process.env.ONLY?.split(';'),
  WHOLE = !process.env.SIZE && !process.env.TEXT;

// Talking to someone in the streets (in 3D only, so not among the screens a test can measure).
const TALK = [
  () => {
    const [m] = window.OTHERS;
    TW.men = [TW.you, m];
    Object.assign(m, { x: TW.you.x - 1.6, z: TW.you.z - 0.9, path: [], wait: 1e9 });
    Object.assign(UI, { view: 'game', tab: 'town', msel: null });
    draw();
    sqMeet(m);
  },
];
const { town, ...rest } = MAIN,
  SCREENS = { ...START, town, talk: TALK, ...rest, ...MORE },
  FIGHT = /^(battle|defense,|result|mist|trip)/,
  fileOf = (/** @type {string} */ version, /** @type {string} */ screen) =>
    path.join(OUT, `${version}-${screen.replace(/\W+/g, '-')}.png`);

async function shoot(browser, port, version) {
  const [look, drawn] = version.split('-'),
    asked = [look !== 'today' && 'look=' + look, drawn && 'icons=drawn'].filter(Boolean).join('&'),
    ctx = await browser.newContext({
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
  const open = async () => {
    await page.goto(`http://localhost:${port}/index.html${asked && '?' + asked}`);
    await page.waitForFunction(() => document.readyState === 'complete' && typeof S === 'object');
    await page.evaluate(
      text => document.documentElement.style.setProperty('--ts', String(text)),
      TEXT,
    );
  };
  await open();
  for (const [name, [show, arg]] of Object.entries(SCREENS)) {
    if (START[name] && ONLY && !ONLY.some(s => START[s])) continue;
    if (name === 'town') {
      await open(); // (the dice from the start again: the same champions in every version)
      await page.evaluate(() => {
        setS(fresh());
        foundPlain('Aria');
        UI.view = 'game';
        UI.tab = 'town';
        draw();
      });
      await page.evaluate(setup);
      await page.waitForFunction(() => SQ.open && SQ.scene && SQ.loaded >= SQ.loading, null, {
        timeout: 120000,
      });
      await page.evaluate(() => {
        window.OTHERS = TW.men.filter(m => m !== TW.you && m.c);
        TW.men = [TW.you]; // nobody else about: they stroll off in some
      });
    }
    await page.evaluate(show, arg);
    if (name === 'the crowd')
      await page.waitForSelector('#opening [data-op=line]', { timeout: 120000 });
    if (name === 'the street')
      await page.waitForFunction(() => R?.street, null, { timeout: 90000 });
    if (name === 'tax') await page.waitForSelector('#taxdlg[open]');
    if (name === 'talk')
      await page.waitForFunction(() => twTalking() && !SQ.path.length, null, { timeout: 60000 });
    if (ONLY && !ONLY.includes(name)) continue;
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
    // (And the faces in a fight.)
    await page.waitForFunction(
      () => {
        const party = document.getElementById('rparty');
        return !party?.checkVisibility() || [...party.children].every(m => m.querySelector('.pfc'));
      },
      null,
      { timeout: 60000 },
    );
    // (The town and the rooms bring their models in; a page only has to be drawn.)
    const slow = {
      town: 4000,
      talk: 3000,
      champion: 1500,
      inventory: 1500,
      inn: 1000,
      battle: 5000,
      mist: 5000,
    };
    await page.waitForTimeout(
      slow[name] || (START[name] ? 3000 : 0) || (/room|defense,/.test(name) ? 1500 : 500),
    );
    await page.screenshot({ path: fileOf(version, name), timeout: 120000 });
  }
  await ctx.close();
}

// ---------- The sheets ----------
const title = (/** @type {string} */ s) =>
    s === 'units' ? 'Champions' : s[0].toUpperCase() + s.slice(1),
  has = (/** @type {string} */ version) => fs.existsSync(fileOf(version, 'town')),
  nameOf = (/** @type {string} */ version) => {
    const [look, drawn] = version.split('-');
    return (LOOKS[look] || 'today') + (drawn ? ', drawn pictures' : '');
  };
/** Pictures side by side, a line under each. @param {string} name @param {string[][]} shown
 * version and screen of each @param {number} across @param {number} kb */
function sheet(name, shown, across, kb) {
  const file = path.join(ROOT, 'docs/looks', name + '.jpg');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync('montage', [
    ...['-background', '#161412', '-fill', '#eadfc8', '-pointsize', '17'],
    ...shown.flatMap(([v, s]) => ['-label', `${title(s)}: ${nameOf(v)}`, fileOf(v, s)]),
    ...['-resize', '560x', '-tile', across + 'x', '-geometry', '+6+5'],
    ...['-strip', '-define', `jpeg:extent=${kb}kb`, file],
  ]);
  console.log(file, Math.round(fs.statSync(file).size / 1024) + ' KB');
}
/** Pairs, today's on the left. @param {string} version @param {string[]} screens */
const pairs = (version, screens) =>
  screens.flatMap(s => [
    ['today', s],
    [version, s],
  ]);

// The three looks side by side on three screens, with names large enough to read on a phone.
function three() {
  const file = path.join(ROOT, 'docs/looks/looks-three.jpg'),
    looks = Object.keys(LOOKS),
    band = (/** @type {string} */ words, /** @type {number} */ w, /** @type {string} */ ink) => [
      ...['(', '-size', w + 'x120', '-background', '#161412', '-fill', ink],
      ...['-gravity', 'center', '-pointsize', '78', 'label:' + words, ')'],
    ],
    rows = [
      ['units', 'Champions'],
      ['battle', 'A fight'],
      ['the choice', 'The choice at the start'],
    ];
  execFileSync('convert', [
    ...['-background', '#161412'],
    ...['(', ...looks.flatMap(l => band(LOOKS[l], 860, '#ffd98a')), '+append', ')'],
    ...rows.flatMap(([screen, words]) => [
      ...band(words, 2580, '#eadfc8'),
      ...['(', ...looks.map(l => fileOf(l + '-drawn', screen))],
      ...['-bordercolor', '#161412', '-border', '10x6', '+append', ')'],
    ]),
    ...['-append', '-strip', '-define', 'jpeg:extent=1200kb', file],
  ]);
  console.log(file, Math.round(fs.statSync(file).size / 1024) + ' KB');
}

// Every drawn picture on its look's own ground: real size (14 and 20 pixels) and 80 beside it.
async function pictures(browser, port) {
  const page = await browser.newPage({ viewport: { width: 1640, height: 900 } });
  await page.goto(`http://localhost:${port}/package.json`);
  // (Read in the browser: js/pictos.js looks at the page's address as it loads.)
  const sections = await page.evaluate(async LOOKS => {
    const { pictoArt } = await import('/js/pictoart.js'),
      { drawPicto, pictoTone } = await import('/js/pictos.js'),
      art = Object.keys(pictoArt()),
      pic = (/** @type {string} */ name, /** @type {object} */ tone) => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 160;
        drawPicto(cv.getContext('2d'), name, tone, 80, 80, 160);
        return cv.toDataURL();
      },
      cell = (/** @type {string} */ src) =>
        `<div><img src="${src}" width="80"><span><img src="${src}" width="20"><img src="${src}" width="14"></span></div>`;
    return [
      ['iron', 'light', '#1b1d21', art.length],
      ['leather', 'dark', '#dfcfa9', 48],
      ['ember', 'light', '#262122', 48],
    ].map(
      ([look, tone, ground, n]) =>
        `<section style="background:${ground}"><h2>${LOOKS[look]}${n < art.length ? ' (the ones seen most)' : ''}</h2>${art
          .slice(0, n)

          .map(name => cell(pic(name, pictoTone(name, look, tone))))
          .join('')}</section>`,
    );
  }, LOOKS);
  await page.setContent(
    `<style>body{margin:0;font:18px sans-serif}section{padding:10px 14px;display:flow-root}h2{font-size:18px;margin:4px 0 8px;color:#a8844a}div{float:left;width:115px;height:92px;display:flex;align-items:center}span{display:grid;gap:8px;justify-items:center;margin-left:5px}</style>${sections.join('')}`,
  );
  await page.screenshot({
    path: path.join(ROOT, 'docs/looks/pictures.jpg'),
    type: 'jpeg',
    quality: 82,
    fullPage: true,
  });
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = serve(0, true),
    port = /** @type {import('net').AddressInfo} */ (server.address()).port,
    browser = await chromium.launch({
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    }),
    versions = only.length
      ? only
      : ['today', ...Object.keys(LOOKS).flatMap(l => [l, l + '-drawn'])];
  // (Three at a time: each draws the town in 3D.)
  for (let i = 0; process.env.SHOOT !== '0' && i < versions.length; i += 3)
    await Promise.all(versions.slice(i, i + 3).map(v => shoot(browser, port, v)));
  if (WHOLE && !ONLY) {
    if (versions.some(v => v.endsWith('-drawn'))) await pictures(browser, port);
    const main = Object.keys(MAIN),
      few = ['units', 'champion', 'store', 'inn', 'tax', 'talk', 'battle, a monster', 'mist'];
    if (has('today')) {
      for (const look of Object.keys(LOOKS))
        if (versions.includes(look)) sheet(look, pairs(look, main), 4, 390);
      if (versions.includes('iron-drawn')) {
        sheet('iron-drawn', pairs('iron-drawn', main), 4, 480);
        const more = ['talk', ...Object.keys(MORE)];
        sheet(
          'iron-drawn-more',
          pairs(
            'iron-drawn',
            more.filter(s => !FIGHT.test(s)),
          ),
          4,
          750,
        );
        sheet('iron-drawn-opening', pairs('iron-drawn', Object.keys(START)), 4, 480);
        sheet(
          'iron-drawn-fight',
          pairs(
            'iron-drawn',
            more.filter(s => FIGHT.test(s)),
          ),
          4,
          550,
        );
      }
    }
    if (has('leather-drawn') && has('ember-drawn') && has('iron-drawn')) three();
    if (has('leather-drawn') && has('ember-drawn'))
      sheet(
        'others-drawn',
        few.flatMap(s => ['leather-drawn', 'ember-drawn'].map(v => [v, s])),
        4,
        420,
      );
  }
  await browser.close();
  server.close();
})();
