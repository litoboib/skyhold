// The wording table (js/text.js): every line the code or the page asks for exists, and every line
// is used. That the page shows them is in tests/text.test.js.
const { withGame, eq } = require('./lib'),
  { keysUsed } = require('../textkeys');

module.exports = {
  'every line asked for exists, and every line is used': () =>
    withGame(async game => {
      const used = keysUsed(),
        r = await game.evaluate(used => {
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

  // (npm run lint runs it over the game's files: eslint.config.js.)
  'the check that keeps words in js/text.js sees them, and lets code be': () => {
    const { words } = require('../../scripts/wordrule');
    const read = [
        'Choose an item.',
        ' caught a chill and will rest for four hours.',
        '<p>No names carved yet.</p>',
        '<b>‹</b> Workers earn ‹ crystals',
        '<button aria-label="Close journal">✕</button>',
        '<h2>Quests</h2>',
      ],
      code = [
        'Resting',
        'journal.title',
        '<button class="cta" data-ia="‹">‹</button>',
        ' style="--tone:‹"',
        '[data-key="‹"]',
        '600 11px system-ui, sans-serif',
        '#include <common>',
      ];
    eq([read.filter(s => !words(s)), code.filter(words)], [[], []], 'missed, and wrongly caught');
  },

  'a new town starts as its first lines say: two champions join the hero, with a tank and a healer':
    () =>
      withGame(async game => {
        const got = await game.evaluate(() =>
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
