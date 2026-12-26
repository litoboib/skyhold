// Writes the map of Stonebridge (js/sbmap.js) as one picture for Godot: godot/ui/made/townmap.webp, two
// dots for each point of the page; and the parchment people's words stand on (css/square.css): parchment.png. Run it again when the town's layout or the names on its map change.
//   node tools/godot-check/ui/townmap.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { open, newGame, closeBrowser } = require('../../../tests/lib');
const { MAIN } = require('../../../scripts/lookscreens.js');
const page = await open({
  seed: 'pictos',
  calm: true,
  viewport: { width: 844, height: 390 },
  init: () => localStorage.setItem('skyhold-settings', JSON.stringify({ t3d: false })),
});
await newGame(page, 0);
await page.evaluate(MAIN.town[0], MAIN.town[1]);
const url = await page.evaluate(async () => {
  const svg = document.querySelector('.sbsvg').cloneNode(true),
    was = [...document.querySelector('.sbsvg').querySelectorAll('*')];
  // (Its colours stand in the page's style sheets: written into the drawing itself.)
  [...svg.querySelectorAll('*')].forEach((el, i) => {
    if (!el.getAttribute('class')) return;
    const s = getComputedStyle(was[i]);
    for (const k of [
      'fill',
      'stroke',
      'stroke-width',
      'stroke-dasharray',
      'font',
      'text-anchor',
      'paint-order',
      'stroke-linejoin',
    ])
      el.style.setProperty(k, s.getPropertyValue(k));
  });
  const fonts = [];
  for (const sheet of document.styleSheets)
    for (const r of sheet.cssRules)
      if (r instanceof CSSFontFaceRule) {
        const src = /url\("?([^")]+)"?\)/.exec(r.cssText);
        if (!src) continue;
        const bytes = new Uint8Array(
          await (await fetch(new URL(src[1], sheet.href || location.href))).arrayBuffer(),
        );
        let s = '';
        for (const b of bytes) s += String.fromCharCode(b);
        fonts.push(r.cssText.replace(src[0], `url(data:font/woff2;base64,${btoa(s)})`));
      }
  const wide = Math.round(130 * 8.5) * 2;
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.setAttribute('width', wide);
  svg.setAttribute('height', wide);
  const st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
  st.textContent = fonts.join('\n');
  svg.prepend(st);
  const img = new Image();
  img.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  await new Promise(r => setTimeout(r, 500));
  const cv = document.createElement('canvas');
  cv.width = cv.height = wide;
  cv.getContext('2d').drawImage(img, 0, 0, wide, wide);
  return cv.toDataURL('image/webp', 0.86);
});
await page.evaluate(() => {
  const d = document.createElement('div');
  d.id = 'parchment';
  d.className = 'tk-page';
  Object.assign(d.style, {
    position: 'fixed',
    left: 0,
    top: 0,
    width: '700px',
    height: '110px',
    zIndex: 999,
    boxSizing: 'border-box',
  });
  document.body.append(d);
});
const sheet = await page.locator('#parchment').screenshot();
await page.done();
await closeBrowser();
writeFileSync(
  new URL('../../../godot/ui/made/townmap.webp', import.meta.url),
  Buffer.from(url.split(',')[1], 'base64'),
);
writeFileSync(new URL('../../../godot/ui/made/parchment.png', import.meta.url), sheet);
