// The lint rule that keeps short time limits out of the tests (npm run lint, eslint.config.js). A limit
// says how long a tap or a wait may take before it counts as failed. GitHub's machines are slow now and
// then: one picture alone has taken 11 seconds there, and a tap 29. So a limit shorter than the usual
// minute (newContext in tests/lib.js) finds no fault in the game; it only fails a good update by bad
// luck. Leave the limit out, or give a longer one.
// Where a wait is meant to run out (nothing has to happen, or it is tried again), say so:
//   // eslint-disable-next-line skyhold/waits -- why
const SHORTEST = 60000;

/**
 * What a piece of code comes to, if it is a number written out, a sum of such, or the name of one.
 * @param {any} node @param {(name: string) => any} named what a name was set to
 * @param {number} [deep] how many names may still stand for others
 * @returns {number | undefined}
 */
function worth(node, named, deep = 5) {
  if (node?.type === 'Literal') return typeof node.value === 'number' ? node.value : undefined;
  if (node?.type === 'Identifier')
    return deep ? worth(named(node.name), named, deep - 1) : undefined;
  if (node?.type !== 'BinaryExpression') return undefined;
  const a = worth(node.left, named, deep),
    b = worth(node.right, named, deep);
  if (a === undefined || b === undefined) return undefined;
  return { '*': a * b, '+': a + b, '-': a - b, '/': a / b }[/** @type {'*'} */ (node.operator)];
}

module.exports = {
  SHORTEST,
  rule: {
    meta: { type: 'problem', schema: [] },
    create(/** @type {any} */ context) {
      const check = (/** @type {any} */ node) => {
        // The nearest `const name = ...` this name can mean.
        const named = (/** @type {string} */ name) => {
          for (let s = context.sourceCode.getScope(node); s; s = s.upper) {
            const def = s.set.get(name)?.defs[0]?.node;
            if (def) return def.type === 'VariableDeclarator' ? def.init : undefined;
          }
        };
        const ms = worth(node, named);
        // (0 is no limit at all.)
        if (ms === undefined || ms === 0 || ms >= SHORTEST) return;
        context.report({
          node,
          message: `A limit of ${ms / 1000} seconds fails by itself on a slow machine: leave it out (a minute is the usual), see scripts/waitrule.js.`,
        });
      };
      return {
        Property(/** @type {any} */ node) {
          if (!node.computed && (node.key.name ?? node.key.value) === 'timeout') check(node.value);
        },
        CallExpression(/** @type {any} */ node) {
          if (/^setDefault(Navigation)?Timeout$/.test(node.callee.property?.name || ''))
            check(node.arguments[0]);
        },
      };
    },
  },
};
