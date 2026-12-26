// Writes the game's drawn pictures (js/pictoart.js) for pictures.py, which makes a font of them:
// which signs of the wording each stands for, its layers, and the colours for dark ground and for pale.
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
// (js/pictos.js works on the page: only its colours are wanted here, so they are read from its text.)
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url);
registerHooks({
  load: (url, ctx, next) =>
    next(url, url.startsWith(root.href + 'js/') ? { ...ctx, format: 'module' } : ctx),
});
const { pictoArt } = await import(new URL('js/pictoart.js', root).href);
const { PICTO_OF } = await import(new URL('js/pictomap.js', root).href);
const text = readFileSync(new URL('js/pictos.js', root), 'utf8');
const table = name => {
  const from = text.indexOf('const ' + name + ' = ') + `const ${name} = `.length;
  return new Function('return ' + text.slice(from, text.indexOf('\n};', from) + 2))();
};
writeFileSync(
  process.argv[2],
  JSON.stringify({
    of: PICTO_OF,
    art: pictoArt(),
    palette: table('PALETTE'),
    kept: table('KEPT'),
  }),
);
