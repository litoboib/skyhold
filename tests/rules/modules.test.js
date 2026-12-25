// The game's modules (js/*.js, loaded by js/game.js). Two modules that import each other, even by
// way of others, run in an order that can change as imports change; so while it loads (outside
// any function), neither may use the other's names. Such code belongs in a function that runs
// later, or the name in a module both can import safely.
const fs = require('fs'),
  path = require('path'),
  espree = require('espree'),
  scope = require('eslint-scope');
const { eq, ROOT } = require('./lib');

const JS = path.join(ROOT, 'js');
const mods = {};
for (const f of fs.readdirSync(JS).filter(f => f.endsWith('.js') && f !== 'assets3d.js')) {
  const ast = espree.parse(fs.readFileSync(path.join(JS, f), 'utf8'), {
    ecmaVersion: 'latest',
    sourceType: 'module',
    loc: true,
    range: true,
  });
  mods[f] = {
    ast,
    imps: ast.body
      .filter(n => n.type === 'ImportDeclaration')
      .map(n => [n.source.value.slice(2), n.specifiers.map(s => s.local.name)]),
  };
}
// Whether module a imports module b, directly or by way of others.
const reaches = (a, b, seen = new Set()) =>
  a === b || (!seen.has(a) && seen.add(a) && mods[a].imps.some(([d]) => reaches(d, b, seen)));

module.exports = {
  'every module imports only modules that exist': () => {
    const bad = [];
    for (const f in mods)
      for (const [d] of mods[f].imps) if (!mods[d]) bad.push(`${f} imports ${d}`);
    eq(bad, [], 'missing modules');
  },
  'no module uses another while loading when the two import each other': () => {
    const bad = [];
    for (const f in mods) {
      const from = {};
      for (const [d, names] of mods[f].imps) for (const n of names) from[n] = d;
      const sm = scope.analyze(mods[f].ast, { ecmaVersion: 2022, sourceType: 'module' });
      for (const sc of sm.scopes) {
        let s = sc,
          inFn = false;
        while (s && s.type !== 'module') {
          if (s.type === 'function') inFn = true;
          s = s.upper;
        }
        if (inFn || !s) continue;
        for (const r of sc.references) {
          const d = from[r.identifier.name];
          if (d && reaches(d, f))
            bad.push(`${f}:${r.identifier.loc.start.line} uses ${r.identifier.name} from ${d}`);
        }
      }
    }
    eq(bad, [], 'uses while loading');
  },
  // (npm run lint runs it over the tests: eslint.config.js.)
  'the check that keeps short time limits out of the tests sees them, however they are written':
    () => {
      const { Linter } = require('eslint'),
        { rule } = require('../../scripts/waitrule'),
        caught = code =>
          new Linter().verify(code, {
            plugins: { own: { rules: { waits: rule } } },
            rules: { 'own/waits': 'error' },
          }).length;
      const short = [
          "page.tap('#go', { timeout: 15000 })",
          'page.waitForFunction(f, null, { timeout: 59 * 1000 })',
          'const SOON = 5000; page.waitForFunction(f, null, { timeout: SOON })',
          'const S = 1000, L = 20 * S; function f() { page.reload({ timeout: L }) }',
          "page.tap('#go', { 'timeout': 3e4 })",
          'ctx.setDefaultTimeout(30000)',
        ],
        fine = [
          "page.tap('#go')",
          "page.tap('#go', { timeout: 60000 })",
          'const LONG = 90000; page.waitForFunction(f, null, { timeout: LONG })',
          'const LONG = 90000; function f(LONG) { page.reload({ timeout: LONG }) }',
          'page.reload({ timeout: 0 })', // (no limit at all)
          'ctx.setDefaultTimeout(60000)',
          'page.waitForTimeout(300)', // (a pause, not a limit)
        ];
      eq([short.map(caught), fine.map(caught)], [short.map(() => 1), fine.map(() => 0)]);
    },
  // (npm run lint runs it over js/: eslint.config.js. The plan for the long files: docs/MODULES.md.)
  'the check that keeps files short stops one that grows, and one whose ceiling is no longer true':
    () => {
      const { Linter } = require('eslint'),
        { ruleFor, judge, linesOf, CEILINGS, TABLES, LIMIT } = require('../../scripts/sizes'),
        by = { limit: 3, ceilings: { 'long.js': 5 }, tables: ['table.js'] },
        said = (name, lines) =>
          new Linter()
            .verify(
              'a();\n'.repeat(lines),
              {
                plugins: { own: { rules: { size: ruleFor(by) } } },
                rules: { 'own/size': 'error' },
              },
              { filename: 'js/' + name },
            )
            .map(m => m.message.replace(/^\S+ (has|is) /, '').split(/[:,]/)[0])
            .join();
      eq(
        [
          said('small.js', 3),
          said('small.js', 4),
          said('table.js', 40),
          said('long.js', 5),
          said('long.js', 6),
          said('long.js', 4),
          said('long.js', 3),
        ],
        ['', '4 lines', '', '', 'grown to 6 lines', 'down to 4 lines', 'down to 3 lines'],
      );
      eq([linesOf('a\nb\n'), linesOf('a\nb'), linesOf('')], [2, 2, 0], 'lines counted');
      eq(
        linesOf("import { a } from './a.js';\nimport {\n  b,\n  c,\n} from './b.js';\n\nb(c);\n"),
        2,
        'imports apart',
      );
      // The written list is true of the game as it is: every file listed is there, still too long,
      // and exactly as long as its ceiling; no other is over the limit.
      const dir = path.join(__dirname, '../../js'),
        wrong = fs
          .readdirSync(dir)
          .filter(f => f.endsWith('.js') && f !== 'assets3d.js')
          .map(f => judge(f, linesOf(fs.readFileSync(path.join(dir, f), 'utf8'))))
          .filter(Boolean),
        stale = Object.keys(CEILINGS).filter(
          f => !fs.existsSync(path.join(dir, f)) || TABLES.includes(f) || CEILINGS[f] <= LIMIT,
        );
      eq([wrong, stale], [[], []], 'the list of long files');
    },
};
