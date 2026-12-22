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
};
