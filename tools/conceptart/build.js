// Draws the concept sheets of the three Guardian paths of Stonebridge and saves them as pictures
// (docs/proposals/THREE_GUARDIANS.md). They are drawings made of shapes in code, one file a sheet;
// nothing here is part of the game.
//   node tools/conceptart/build.js                all four, as docs/looks/guardian-*.jpg
//   node tools/conceptart/build.js oathsworn      one of them
//   node tools/conceptart/build.js --draft out    quick PNGs at screen size, in the folder named
// Needs Playwright, as the tests do (tests/lib.js).
const fs = require('fs'),
  path = require('path');
const { chromium } = require('playwright');

const SHEETS = ['lamplighter', 'gatekeeper', 'oathsworn', 'allthree'];
const args = process.argv.slice(2),
  at = args.indexOf('--draft'),
  draft = at < 0 ? null : args.splice(at, 2)[1];
if (at >= 0 && !draft) throw new Error('--draft needs a folder for the PNGs');
const names = args.length ? args : SHEETS,
  out = draft || path.join(__dirname, '..', '..', 'docs', 'looks');
for (const n of names) if (!SHEETS.includes(n)) throw new Error(`No sheet "${n}": ${SHEETS.join(', ')}`);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const n of names) {
    const svg = require('./' + n + '.js')(),
      m = svg.match(/viewBox="0 0 (\d+) (\d+)"/),
      w = +m[1],
      h = +m[2];
    // A sheet is 1200 wide and saved at twice that; the wide picture is 2400 already.
    const page = await browser.newPage({
      viewport: { width: w, height: h },
      deviceScaleFactor: draft || w > 2000 ? 1 : 2,
    });
    await page.setContent(`<html><body style="margin:0;background:#000">${svg}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const file = path.join(out, draft ? n + '.png' : `guardian-${n}.jpg`);
    if (draft) await page.screenshot({ path: file });
    else await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
    await page.close();
    console.log(file);
  }
  await browser.close();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
