// The lint rule that keeps the player's words in js/text.js (npm run lint, eslint.config.js): it
// stops at a sentence, or a name of several words, written in any other file, whether by itself or
// between the tags and in the labels of a piece of HTML. A single word by itself is let through (it
// may be a key: 'Resting'), but not in HTML, where it can only be something to read.
const LABELS = /\b(?:aria-label|title|alt|placeholder)="([^"]*)"/g;
// Text in HTML: anything with a word in it. (‹ stands for a part filled in.)
const WORD = /[A-Za-z][a-z’']+/;
// Text by itself: two words or more, the first with a capital letter or a full stop at the end.
const SENTENCE = /(?:^|[^\w-])[A-Z][a-z’']+[,.!?:]? [\w‹“(]|[a-z]{2,} [a-z ]*[a-z]{2,}[.!?]/;
// Code for the graphics chip.
const SHADER = /#include|\bvec[234]\b/;
// What is not for a player: errors, the console, colours and fonts, and what looks for elements.
const NOT_READ =
  /^(?:Error|TypeError|have|warn|error|log|querySelector|querySelectorAll|qs|closest)$/;

/** The words in s a player would read, or ''. @param {string} s */
function words(s) {
  if (SHADER.test(s) || /\bserif\b/.test(s)) return '';
  const labels = [...s.matchAll(LABELS)].map(m => m[1]);
  // (Only some attributes, or no HTML at all.)
  if (!/<\/?[a-z][^<>]*>|<[a-z]+ [^<>]*$|^[^<>]*"[^<>]*>/i.test(s)) {
    const plain = s.replace(/\[[^\]]*(\]|$)|[\w-]+="[^"]*"?/g, '');
    return [...labels.filter(x => WORD.test(x)), SENTENCE.test(plain) ? plain : '']
      .join(' ')
      .trim();
  }
  const // (Cut off mid-tag at either end: that end is no text.)
    text = s
      .replace(/^[^<>]*>/, '<>')
      .replace(/<[^<>]*$/, '')
      .split(/<[^<>]*>/);
  return [...labels, ...text]
    .filter(x => WORD.test(x.replace(/&\w+;/g, '')))
    .join(' ')
    .trim();
}

module.exports = {
  words,
  rule: {
    meta: { type: 'problem', schema: [] },
    create(context) {
      const called = (/** @type {any} */ node) => {
        let p = node.parent;
        while (p?.type === 'BinaryExpression') p = p.parent;
        const f = p && (p.type === 'CallExpression' || p.type === 'NewExpression') && p.callee;
        return f ? f.name || f.property?.name || '' : '';
      };
      const check = (/** @type {any} */ node, /** @type {string} */ s) => {
        const found = words(s);
        if (!found || NOT_READ.test(called(node))) return;
        const p = node.parent;
        if (/^(Import|Export)/.test(p?.type || '')) return;
        // (The key of a table, and what a 3D object is called.)
        if (p?.type === 'Property' && p.key === node) return;
        if (p?.type === 'AssignmentExpression' && p.left.property?.name === 'name') return;
        context.report({
          node,
          message: `Words for the player belong in js/text.js (t('key')): ${JSON.stringify(found.slice(0, 60))}`,
        });
      };
      return {
        Literal: node => void (typeof node.value === 'string' && check(node, node.value)),
        TemplateLiteral: node =>
          check(node, node.quasis.map((/** @type {any} */ q) => q.value.cooked).join('‹')),
      };
    },
  },
};
