// ESLint checks the game's code for mistakes: names that do not exist (a typo in a function or
// table name), variables that are never used, and similar slips. Run: npm run lint
//
// The game's files are plain scripts that share one global scope, so every top-level name a game
// file declares is a global the other files may use. They are collected here from the files
// themselves, so nothing needs listing by hand.
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const globals = require('globals');

const files = fs
  .readdirSync(path.join(__dirname, 'js'))
  .filter(f => f.endsWith('.js') && f !== 'assets3d.js')
  .map(f => 'js/' + f);
// Top-level names declared in each game file.
const own = {};
for (const f of files) {
  const ast = espree.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'), {
    ecmaVersion: 'latest',
  });
  own[f] = new Set();
  for (const n of ast.body) {
    if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') own[f].add(n.id.name);
    if (n.type === 'VariableDeclaration')
      n.declarations.forEach(d => d.id.name && own[f].add(d.id.name));
  }
}
// Two files declaring the same name would quietly replace one with the other, so that is an error.
const seen = {};
for (const f of files)
  for (const n of own[f]) {
    if (seen[n]) throw new Error(`${n} is declared in both ${seen[n]} and ${f}`);
    seen[n] = f;
  }
const shared = { THREE: 'readonly', A3D: 'readonly' };
for (const f of files) for (const n of own[f]) shared[n] = 'writable';

module.exports = [
  // Each game file sees every other file's names as globals (but not its own, which it declares).
  ...files.map(f => ({
    files: [f],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...Object.fromEntries(Object.entries(shared).filter(([n]) => !own[f].has(n))),
      },
    },
    rules: {
      'no-undef': 'error',
      // Top-level names are used by other files, so only unused locals are reported.
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'warn',
      'no-self-assign': 'warn',
      'no-dupe-else-if': 'error',
      'no-unsafe-negation': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
    },
  })),
  {
    files: ['scripts/**/*.js', 'tests/**/*.js', 'eslint.config.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
    },
  },
  // The offline helper runs in the browser as a service worker.
  {
    files: ['scripts/sw.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker } },
  },
  // In tests, code inside page.evaluate() runs in the game page and uses the game's names.
  {
    files: ['tests/**/*.js', 'scripts/balance.js'],
    languageOptions: { globals: { ...globals.browser, ...shared } },
  },
  { ignores: ['dist/', 'vendor/', 'node_modules/', 'js/assets3d.js', 'art/', 'scripts/vendor/'] },
];
