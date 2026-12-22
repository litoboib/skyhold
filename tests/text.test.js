// The wording table (js/text.js): every line the code or the page asks for exists, every line is
// used, and the page shows the table's wording.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, eq, ROOT } = require('./lib');

// Keys written in the code ('tip.hurry', ...) and in index.html (data-t, data-t-label). A key
// ending in a dot ('walk.why.' + kind) stands for the family of lines that start with it.
const PREFIX =
  /^(tip|lobby|tab|set|save|crash|load|map|bar|panel|mats|bld|portal|wx|wild|units|skin|skills|synth|promo|lost|say|hero|walk|raid|in|lodge|work|ench|def|inv|row|soc|rel|store|wander|duty|sbm|mon|near|look|sq|field|job|board|packtown|packui|wear)\.[\w.]*$/;
function keysUsed() {
  const code = fs
    .readdirSync(path.join(ROOT, 'js'))
    .filter(f => f !== 'text.js' && f !== 'assets3d.js')
    .flatMap(f =>
      [...fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').matchAll(/'([\w.]+)'/g)].map(m => m[1]),
    )
    .filter(k => PREFIX.test(k));
  const page = [
    ...fs
      .readFileSync(path.join(ROOT, 'index.html'), 'utf8')
      .matchAll(/data-t(?:-label)?="([^"]+)"/g),
  ].map(m => m[1]);
  return [...new Set([...code, ...page])];
}

module.exports = {
  'every line asked for exists, and every line is used': () =>
    withPage(async page => {
      const used = keysUsed(),
        r = await page.evaluate(used => {
          const have = Object.keys(TEXT),
            families = used.filter(k => k.endsWith('.'));
          return {
            missing: used.filter(k =>
              k.endsWith('.') ? !have.some(h => h.startsWith(k)) : !(k in TEXT),
            ),
            unused: have.filter(k => !used.includes(k) && !families.some(f => k.startsWith(f))),
          };
        }, used);
      eq(r, { missing: [], unused: [] }, 'wording table');
    }),
  'the page shows the wording table': () =>
    withPage(async page => {
      const wrong = await page.evaluate(() =>
        [...document.querySelectorAll('[data-t]')]
          .filter(e => e.textContent !== TEXT[e.dataset.t])
          .map(e => e.dataset.t),
      );
      eq(wrong, [], 'elements whose text is not the table line');
      const r = await page.evaluate(() => [
        t('tip.hurry', { left: '2h', level: 4 }),
        t('no.such.line'),
        document.getElementById('lsay').textContent.includes('{'),
      ]);
      eq(
        r,
        ['Hurry! The dungeon breaks in 2h. Clear level 4 now.', 'no.such.line', false],
        'lines',
      );
    }),
  'the screens show lines, not keys or unfilled parts': () =>
    withPage(async page => {
      await newGame(page);
      const bad = await page.evaluate(src => {
        const prefix = new RegExp(src),
          out = [],
          look = (where, html) => {
            const m = html.match(/\b[a-z]+\.[a-z][\w.]*[A-Za-z]\b|\{\w+\}/g);
            const k = (m || []).filter(x => prefix.test(x) || x.startsWith('{'));
            if (k.length) out.push(where + ': ' + k.join(', '));
          };
        for (const k of ['chamber', 'weather', 'guard', 'wild', 'lodge', 'synth', 'portal', 0, 1]) {
          UI.msel = k;
          if (k === 1) UI.bk = 'farm';
          look('panel ' + k, panelHtml('r') + barHtml());
        }
        UI.msel = null;
        look('map', mapHtml());
        look('wildgate', wildHtml());
        look('synthesizer', synthHtml());
        for (const ut of ['combat', 'social', 'skills', 'gear', 'skins']) {
          UI.utab = ut;
          look('units ' + ut, unitsHtml());
        }
        return out;
      }, PREFIX.source);
      eq(bad, [], 'keys or {parts} on screen');
    }),
  'a new town starts as its first lines say: two champions join the hero, with a tank and a healer':
    () =>
      withPage(async page => {
        const got = await page.evaluate(() =>
          Object.keys(ROLE).map(role => {
            summon({ name: 'Ada', role, star: 3, tier: 3, v: 1, hero: true, crest: '🦁' });
            const roles = S.champs.map(c => c.role);
            return [roles.length, roles.includes('tank'), roles.includes('healer')];
          }),
        );
        eq(
          got,
          got.map(() => [3, true, true]),
          'the first party for every role of hero',
        );
      }),
};
