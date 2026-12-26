// Writes the game's wording (js/text.js, the one place it is kept) for Godot: godot/ui/made/words.gd.
//   node tools/godot-check/ui/words.mjs            write it
//   node tools/godot-check/ui/words.mjs --check    only say whether it is up to date
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('../../../', import.meta.url);
registerHooks({
  load: (url, ctx, next) =>
    next(url, url.startsWith(root.href + 'js/') ? { ...ctx, format: 'module' } : ctx),
});
const { TEXT } = await import(new URL('js/text.js', root).href);
const file = new URL('godot/ui/made/words.gd', root);
const made =
  '# Made from js/text.js by tools/godot-check/ui/words.mjs: change a line there, not here.\n' +
  'const TEXT := {\n' +
  Object.entries(TEXT)
    .map(([k, v]) => `\t${JSON.stringify(k)}: ${JSON.stringify(v)},\n`)
    .join('') +
  '}\n';
if (process.argv[2] === '--check') {
  let now = '';
  try {
    now = readFileSync(file, 'utf8');
  } catch {}
  if (now !== made) {
    console.log('godot/ui/made/words.gd is old: run node tools/godot-check/ui/words.mjs');
    process.exit(1);
  }
} else writeFileSync(file, made);
console.log(Object.keys(TEXT).length + ' wordings');
