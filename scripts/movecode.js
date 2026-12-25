// Moves whole functions and constants from one file of js/ into a new one, unchanged, and mends every
// import (docs/MODULES.md, "How to cut"). The code is moved as text with the comments above it; nothing
// is rewritten. Then run prettier, lint, types and the proofs.
//   node scripts/movecode.js raid.js raidmap.js rules "// What the new file is." raidMap levelMap ...
// layer: rules, data or showing (rules and data are added to scripts/layers.js).
const fs = require('fs'),
  path = require('path'),
  espree = require('espree'),
  scopes = require('eslint-scope');
const JS = path.join(__dirname, '../js');
const [from, to, layer, head, ...names] = process.argv.slice(2);
if (!names.length || !/^(rules|data|showing)$/.test(layer)) {
  console.error('node scripts/movecode.js from.js to.js rules|data|showing "// header" name...');
  process.exit(1);
}
const read = f => fs.readFileSync(path.join(JS, f), 'utf8'),
  write = (f, s) => fs.writeFileSync(path.join(JS, f), s),
  parse = text =>
    espree.parse(text, { ecmaVersion: 'latest', sourceType: 'module', range: true, comment: true });
// The names a top-level statement declares.
const declared = n => {
  const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
  if (!d) return [];
  if (d.id) return [d.id.name];
  return (d.declarations || []).map(v => v.id.name).filter(Boolean);
};

const src = read(from),
  ast = parse(src),
  body = ast.body,
  // Each statement with the comments and blank lines above it.
  start = i => (i ? body[i - 1].range[1] : 0),
  moving = body.map(n => declared(n).some(k => names.includes(k)));
const missing = names.filter(k => !body.some(n => declared(n).includes(k)));
if (missing.length) throw new Error('not at the top of ' + from + ': ' + missing);
if (fs.existsSync(path.join(JS, to))) throw new Error(to + ' is there already');

// What each statement uses of the file's own top-level names and of its imports.
const manager = scopes.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' }),
  top = manager.globalScope.childScopes[0],
  imported = {}, // name -> [file, name there]
  own = new Set();
for (const n of body) {
  if (n.type === 'ImportDeclaration')
    for (const s of n.specifiers) imported[s.local.name] = [n.source.value, s.imported.name];
  else declared(n).forEach(k => own.add(k));
}
const uses = body.map(() => new Set());
for (const v of top.variables)
  for (const r of v.references) {
    const i = body.findIndex(
      n => r.identifier.range[0] >= n.range[0] && r.identifier.range[1] <= n.range[1],
    );
    if (i >= 0) uses[i].add(v.name);
  }
const usedBy = which => {
  const out = new Set();
  body.forEach((n, i) => {
    if (n.type !== 'ImportDeclaration' && moving[i] === which) uses[i].forEach(k => out.add(k));
  });
  return out;
};
const moved = new Set(body.flatMap((n, i) => (moving[i] ? declared(n) : []))),
  there = usedBy(true),
  here = usedBy(false),
  wasExported = new Set(body.filter(n => n.type === 'ExportNamedDeclaration').flatMap(declared)),
  // Moved names the old file still uses, or others imported: exported from the new file.
  outward = [...moved].filter(k => here.has(k) || wasExported.has(k)),
  // Names that stay and the moved code uses: the old file must export them.
  inward = [...there].filter(k => own.has(k) && !moved.has(k));

const exportIt = (text, n) =>
  n.type === 'ExportNamedDeclaration' || !declared(n).some(k => outward.includes(k))
    ? text
    : text.replace(
        /(^|\n)(async function|function|const|let|class) /,
        (m, a, b) => `${a}export ${b} `,
      );
let newBody = '',
  oldText = '';
body.forEach((n, i) => {
  let text = src.slice(start(i), n.range[1]);
  if (n.type === 'ImportDeclaration') {
    // The old file keeps only what it still uses.
    const keep = n.specifiers.filter(s => here.has(s.local.name));
    if (!n.specifiers.length) oldText += text;
    else if (keep.length) {
      const lead = src.slice(start(i), n.range[0]);
      oldText += `${lead}import { ${keep.map(s => (s.imported.name === s.local.name ? s.local.name : `${s.imported.name} as ${s.local.name}`)).join(', ')} } from '${n.source.value}';`;
    } else oldText += src.slice(start(i), n.range[0]).replace(/\n\s*$/, '');
  } else if (moving[i]) newBody += exportIt(text, n);
  else {
    if (n.type !== 'ExportNamedDeclaration' && declared(n).some(k => inward.includes(k)))
      text = text.replace(
        /(^|\n)(async function|function|const|let|class) /,
        (m, a, b) => `${a}export ${b} `,
      );
    oldText += text;
  }
});
oldText += src.slice(body[body.length - 1].range[1]);
// The new file's imports: what the moved code used of the old file's imports, and of the old file.
const need = {};
for (const k of there) {
  if (imported[k])
    (need[imported[k][0]] ||= []).push(imported[k][1] === k ? k : `${imported[k][1]} as ${k}`);
  else if (inward.includes(k)) (need['./' + from] ||= []).push(k);
}
const lines = Object.entries(need).map(
  ([f, ks]) => `import { ${ks.sort().join(', ')} } from '${f}';`,
);
write(to, `${head}\n${lines.join('\n')}\n${newBody}\n`);
// The old file imports back what it still uses.
const back = outward.filter(k => here.has(k));
const lastImport = [...oldText.matchAll(/^import [^;]*;$/gms)].pop();
if (back.length) {
  const at = lastImport ? lastImport.index + lastImport[0].length : 0;
  oldText = `${oldText.slice(0, at)}\nimport { ${back.sort().join(', ')} } from './${to}';${oldText.slice(at)}`;
}
write(from, oldText);

// Every other file: a moved name is imported from the new file.
for (const f of fs
  .readdirSync(JS)
  .filter(f => f.endsWith('.js') && ![from, to, 'assets3d.js'].includes(f))) {
  const text = read(f);
  if (!text.includes(`'./${from}'`)) continue;
  let out = text,
    took = [];
  for (const n of parse(text).body.reverse()) {
    if (n.type !== 'ImportDeclaration' || n.source.value !== './' + from || !n.specifiers.length)
      continue;
    if (n.specifiers.some(s => s.type !== 'ImportSpecifier')) continue; // (import * as: js/game.js)
    const spell = s =>
        s.imported.name === s.local.name ? s.local.name : `${s.imported.name} as ${s.local.name}`,
      go = n.specifiers.filter(s => moved.has(s.imported.name)),
      stay = n.specifiers.filter(s => !moved.has(s.imported.name));
    if (!go.length) continue;
    took = took.concat(go.map(spell));
    const fresh =
      (stay.length ? `import { ${stay.map(spell).join(', ')} } from './${from}';\n` : '') +
      `import { ${go.map(spell).join(', ')} } from './${to}';`;
    out = out.slice(0, n.range[0]) + fresh + out.slice(n.range[1]);
  }
  if (took.length) write(f, out);
}
// The loader, after the old file; and the layers.
const tag = f => 'm_' + f.replace(/\.js$/, '');
let game = read('game.js');
game = game
  .replace(
    `import * as ${tag(from)} from './${from}';`,
    m => `${m}\nimport * as ${tag(to)} from './${to}';`,
  )
  .replace(new RegExp(`(\\n\\s*)${tag(from)},`), (m, a) => `${m}${a}${tag(to)},`);
if (!game.includes(tag(to) + ',')) throw new Error('js/game.js: could not add ' + to);
write('game.js', game);
if (layer !== 'showing') {
  const file = path.join(__dirname, 'layers.js'),
    text = fs.readFileSync(file, 'utf8');
  if (!text.includes(`'${from}',`)) throw new Error(from + ' is not in scripts/layers.js');
  fs.writeFileSync(file, text.replace(`'${from}',`, `'${from}',\n    '${to}',`));
}
console.log(
  `${to}: ${[...moved].join(', ')}\n  exported: ${outward.join(', ') || '-'}\n  ${from} now exports too: ${inward.join(', ') || '-'}`,
);
