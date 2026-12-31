// ESLint checks the game's code for mistakes: names that do not exist (a typo, or a missing
// import), imports and variables that are never used, and similar slips. Run: npm run lint
//
// The game's files are ES modules: each imports what it uses from the others (js/game.js loads
// them all). The tests reach the game's names from the page (see js/game.js), so for them every
// name a game file exports is listed here as a global, collected from the files themselves.
const fs = require('fs');
const path = require('path');
const espree = require('espree');
const globals = require('globals');

const files = fs
  .readdirSync(path.join(__dirname, 'js'))
  .filter(f => f.endsWith('.js') && f !== 'assets3d.js')
  .map(f => 'js/' + f);
const shared = {};
for (const f of files) {
  const ast = espree.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'), {
    ecmaVersion: 'latest',
    sourceType: 'module',
  });
  for (const n of ast.body) {
    const d = n.type === 'ExportNamedDeclaration' && n.declaration;
    if (!d) continue;
    if (d.id) shared[d.id.name] = 'readonly';
    if (d.declarations) d.declarations.forEach(v => v.id.name && (shared[v.id.name] = 'readonly'));
  }
}

// The layers (scripts/layers.js): data and rules files, minus those still being untangled.
const layers = require('./scripts/layers.js'),
  pure = [...layers.data, ...layers.rules].filter(f => !(f in layers.todo)),
  views = files
    .map(f => f.slice(3))
    .filter(f => ![...layers.platform, ...layers.data, ...layers.rules].includes(f));

module.exports = [
  {
    files: ['js/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // three.js and the packed 3D art are plain scripts loaded before the game.
      globals: {
        ...globals.browser,
        THREE: 'readonly',
        A3D: 'readonly',
        __BUILD__: 'readonly',
        __DEV__: 'readonly',
      },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'warn',
      'no-self-assign': 'warn',
      'no-dupe-else-if': 'error',
      'no-unsafe-negation': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-import-assign': 'error',
      // The game's dice are rand() (js/core.js), so a seed replays a game. Math.random is only
      // for looks (sparks, walking paths, idle animations), in the files listed below.
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'Use rand() from core.js for anything that changes what happens (vpick for looks).',
        },
      ],
    },
  },
  // What a player reads is in js/text.js (scripts/wordrule.js), or a name or a description in one of
  // the tables of data (in Stonebridge's files: what its places and models are called in the code).
  // The crash report is for whoever mends the game; dev*.js never ships.
  {
    files: ['js/**/*.js'],
    ignores: [
      ...layers.data.map(f => 'js/' + f),
      'js/crash.js',
      'js/dev*.js',
      'js/gatehome.js',
      'js/stonebridge.js',
      'js/stonebridgeground.js',
      'js/square3dworks.js',
    ],
    plugins: { skyhold: { rules: { words: require('./scripts/wordrule.js').rule } } },
    rules: { 'skyhold/words': 'error' },
  },
  // No file grows into several things at once (scripts/sizes.js, docs/MODULES.md).
  {
    files: ['js/**/*.js'],
    plugins: { sizes: { rules: { size: require('./scripts/sizes.js').rule } } },
    rules: { 'sizes/size': 'error' },
  },
  // Looks only: these may use Math.random (nothing here changes what happens in the game).
  {
    files: [
      'js/core.js',
      'js/anim.js',
      'js/fx.js',
      'js/*3d*.js',
      'js/interior*.js',
      'js/townsfolk.js',
      'js/wanderview.js',
    ],
    rules: { 'no-restricted-properties': 'off' },
  },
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
  // No test gives up sooner than a slow machine needs.
  {
    files: ['tests/**/*.js'],
    plugins: { skyhold: { rules: { waits: require('./scripts/waitrule.js').rule } } },
    rules: { 'skyhold/waits': 'error' },
  },
  // The offline helper runs in the browser as a service worker.
  {
    files: ['scripts/sw.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.serviceworker } },
  },
  // In tests, code inside page.evaluate() runs in the game page and uses the game's names.
  {
    files: [
      'tests/**/*.js',
      'scripts/answers.js',
      'scripts/appdownloads.js',
      'scripts/balance*.js',
      'scripts/mistdanger.js',
      'scripts/supportuse.js',
      'scripts/oldsave.js',
      'scripts/openingplay.js',
      'scripts/openingjourney.js',
      'scripts/parties.js',
      'scripts/healsources.js',
      'scripts/perf.js',
      'scripts/lookscreens.js',
      'scripts/potionworth.js',
      'scripts/perffight.js',
      'scripts/road.js',
      'scripts/paths.js',
      'scripts/trips.js',
      'scripts/tripodds.js',
      'scripts/townlife.js',
    ],
    languageOptions: {
      globals: { ...globals.browser, ...shared, THREE: 'readonly', A3D: 'readonly' },
    },
  },
  // The game's data and rules (scripts/layers.js, docs/PORTING.md) never touch the page, sounds
  // or 3D: no browser names, no imports from screen files, no screen state (UI), no HTML. They
  // tell the screens what happened through signals (js/hooks.js).
  {
    files: pure.map(f => 'js/' + f),
    languageOptions: {
      globals: {
        ...Object.fromEntries(Object.keys(globals.browser).map(k => [k, 'off'])),
        console: 'readonly',
        THREE: 'off',
        A3D: 'off',
        __BUILD__: 'readonly',
        __DEV__: 'readonly',
      },
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: views.map(f => './' + f),
              message: 'Rules and data must not use screen files: send a signal (js/hooks.js).',
            },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[object.name='UI']",
          message: 'Rules and data must not use screen state (UI): take it as an argument.',
        },
        {
          selector:
            'TemplateElement[value.raw=/<\\/?(div|span|button|p|b|i|img|h[1-6]|em|small|ul|li|section)[\\s>]/]',
          message:
            'Rules and data must not build HTML: return the facts and let a screen show them.',
        },
      ],
    },
  },
  // (.claude/worktrees/: copies of the project the coding assistant's helpers work in.)
  {
    ignores: [
      '.claude/',
      'dist/',
      'vendor/',
      'node_modules/',
      'js/assets3d.js',
      'art/',
      'scripts/vendor/',
    ],
  },
];
