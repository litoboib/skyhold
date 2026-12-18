// The stricter type check: like npm run types, but a value that may be missing (null or
// undefined) must be checked before it is used. Turning that on for every file at once would mean
// hundreds of changes in one go, so it covers the files listed in STRICT, and fails if any of them
// has a problem. To add a file: fix what `npx tsc --noEmit --strictNullChecks` reports for it, then
// add it here. Run by npm run types.
const { execFileSync } = require('child_process'),
  path = require('path');

const STRICT = [
  'anim',
  'buildings',
  'champions',
  'combat',
  'core',
  'crash',
  'delve',
  'delve3d',
  'delve3dfig',
  'delve3dframe',
  'dev',
  'dungeons',
  'fx',
  'game',
  'gear',
  'hero',
  'ingredients',
  'inside3d',
  'inside3dframe',
  'keys',
  'life',
  'main',
  'monsters',
  'raidcontrol',
  'raiddraw',
  'raidfight',
  'relationships',
  'skills',
  'store',
  'text',
  'town3d',
  'town3dbuild',
  'town3dfig',
  'town3dframe',
  'townfx',
  'wander',
  'weather',
].map(f => `js/${f}.js`);

let out = '';
try {
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      '--noEmit',
      '--strictNullChecks',
      '-p',
      'tsconfig.json',
    ],
    { cwd: path.resolve(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'] },
  );
} catch (e) {
  out = String(e.stdout);
}
const bad = out
  .split('\n')
  .filter(l => STRICT.some(f => l.startsWith(f + '(')))
  .join('\n');
if (bad) {
  console.error(bad + '\n\nThese files are on the strict list (scripts/strict.js).');
  process.exit(1);
}
const files = new Set(out.match(/^js\/\w+\.js(?=\()/gm) || []);
console.log(`Strict check: ${STRICT.length} files clean; ${files.size} still to do.`);
