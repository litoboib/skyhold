// The wording table (js/text.js) on the page: it shows the table's lines, with no keys or unfilled
// parts. That every line exists and is used is checked in tests/rules/text.test.js.
const { withPage, newGame, eq } = require('./lib'),
  { PREFIX } = require('./textkeys');

module.exports = {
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
