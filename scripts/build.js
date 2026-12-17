// Bundles index.html + css/ + js/ + assets/ into one self-contained file: dist/skyhold.html
const fs = require('fs'),
  path = require('path');
const root = path.resolve(__dirname, '..'),
  read = f => fs.readFileSync(path.join(root, f), 'utf8');
let html = read('index.html');
html = html.replace(
  /<link rel="stylesheet" href="(?!https?:)([^"]+)"\s*\/?>/g,
  (_, f) => `<style>\n${read(f).trimEnd()}\n</style>`,
);
const scripts = [];
html = html.replace(/<script src="([^"]+)"><\/script>\n?/g, (_, f) => {
  scripts.push(read(f).trimEnd());
  return scripts.length === 1 ? '@@SCRIPTS@@\n' : '';
});
let js = scripts.join('\n');
js = js.replace(
  /'assets\/([^']+)\.webp'/g,
  (_, n) =>
    `'data:image/webp;base64,${fs.readFileSync(path.join(root, 'assets', n + '.webp')).toString('base64')}'`,
);
html = html.replace('@@SCRIPTS@@', () => `<script>\n${js}\n</script>`);
// Every local file must be inlined: the single file has nothing beside it to load.
const left = html.match(/(?:href|src)="(?!https?:|data:)[^"]+\.(?:css|js)"/g);
if (left) throw new Error('Not inlined: ' + left.join(', '));
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'skyhold.html'), html);
console.log(`Built dist/skyhold.html (${(html.length / 1024).toFixed(0)} KB)`);
