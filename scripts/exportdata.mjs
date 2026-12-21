// Writes the game's data tables (the "data" files in scripts/layers.js) to JSON, one file per
// table file, for a game engine to load (docs/PORTING.md). Run: npm run export-data [out dir]
// Exits with an error if a table holds something JSON cannot carry (a function, a Map, NaN,
// Infinity), so data files stay plain data. It also loads every rules file here in Node, with
// no browser, so a rules file that starts needing the page fails at once.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const layers = createRequire(import.meta.url)('./layers.js');
const out = process.argv[2] || join(root, 'dist', 'data');

const problems = [];
const helpers = [];

// Turns a value into plain JSON, noting anything that would not survive.
function plain(v, where) {
  if (typeof v === 'function') {
    problems.push(`${where} is a function`);
    return null;
  }
  if (typeof v === 'number' && !Number.isFinite(v)) {
    problems.push(`${where} is ${v}`);
    return null;
  }
  if (v === undefined) return null;
  if (v instanceof Set) return [...v].map((x, i) => plain(x, `${where}[${i}]`));
  if (v instanceof Map) {
    problems.push(`${where} is a Map`);
    return null;
  }
  if (Array.isArray(v)) return v.map((x, i) => plain(x, `${where}[${i}]`));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = plain(x, `${where}.${k}`);
    return o;
  }
  return v;
}

mkdirSync(out, { recursive: true });
let count = 0;
for (const file of layers.data) {
  const mod = await import(pathToFileURL(join(root, 'js', file)).href);
  const tables = {};
  for (const [name, v] of Object.entries(mod)) {
    // A top-level function is a helper (t(), byName()), not a table: the engine writes its own.
    if (typeof v === 'function') {
      helpers.push(`${file}: ${name}()`);
      continue;
    }
    tables[name] = plain(v, `${file}: ${name}`);
  }
  writeFileSync(join(out, file.replace(/\.js$/, '.json')), JSON.stringify(tables, null, 1) + '\n');
  count += Object.keys(tables).length;
}

for (const file of [...layers.platform, ...layers.rules]) {
  try {
    await import(pathToFileURL(join(root, 'js', file)).href);
  } catch (e) {
    problems.push(`${file} does not load without a browser: ${e instanceof Error ? e.message : e}`);
  }
}

if (problems.length) {
  console.error(
    `Data or rules an engine could not take (docs/PORTING.md):\n  ${problems.join('\n  ')}`,
  );
  process.exit(1);
}
console.log(`Wrote ${count} tables from ${layers.data.length} files to ${out}`);
console.log(
  `All ${layers.rules.length + layers.platform.length} rules files load without a browser`,
);
console.log(`Helpers left for the engine to write: ${helpers.join(', ') || 'none'}`);
