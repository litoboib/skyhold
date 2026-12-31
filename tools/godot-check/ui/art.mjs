// Writes the game's drawings (items, skills, finds, buildings, the frames of a fight, the first
// screen's land) for Godot: godot/ui/made/drawings.gd, each as SVG under a name. Godot draws them at
// the size they are shown in, so they are sharp on every phone.
//   node tools/godot-check/ui/art.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
const root = new URL('../../../', import.meta.url);
registerHooks({
  load: (url, ctx, next) =>
    next(url, url.startsWith(root.href + 'js/') ? { ...ctx, format: 'module' } : ctx),
});
const from = f => import(new URL('js/' + f, root).href);
const read = f => readFileSync(new URL(f, root), 'utf8');
const { BASES, CONSUMABLE, GEAR, SLOTS } = await from('gear.js');
const { itemPic, slotPic } = await from('itemart.js');
const { skillSrc, skillGlow, PAINTED } = await from('skillart.js');
const { findPic } = await from('findart.js');
const { PATCH, ART } = await from('mapart.js');
const plain = src => decodeURIComponent(src.replace(/^data:image\/svg\+xml,/, ''));
const inImg = html => plain(html.match(/src="([^"]+)"/)[1]);
const out = {};
for (const [b, v] of Object.entries(BASES)) out['item:' + b] = inImg(itemPic({ ...v, b, k: v.k }));
for (const k of new Set([
  ...Object.keys(CONSUMABLE),
  ...Object.keys(GEAR),
  ...Object.values(BASES).map(v => v.k),
]))
  if (k) out['kind:' + k] = inImg(itemPic({ k }));
for (const [s] of SLOTS) out['slot:' + s] = inImg(slotPic(s));
// (A Guardian's paths, js/pathart.js: their names open a table on the next line.)
const drawn = [read('js/skillart.js'), read('js/classskillart.js'), read('js/pathart.js')].join(
  '\n',
);
for (const [, a, b] of drawn.matchAll(/^ {2}(?:'([^']+)'|(\w+)): \[$/gm)) {
  const src = skillSrc(a || b);
  if (src && !PAINTED[a || b]) out['skill:' + (a || b)] = plain(src);
}
// Painted pictures are Godot's own, larger copies under the same names (godot/ui/icons/skills/): art.gd shows them.
const painted = {};
for (const [id, file] of Object.entries(PAINTED)) {
  const name = file.split('/').pop();
  if (!existsSync(new URL('godot/ui/icons/skills/' + name, root)))
    throw new Error('No painted picture for Godot: godot/ui/icons/skills/' + name);
  painted['skill:' + id] = name;
}
for (const [, k] of read('js/findart.js').matchAll(/^ {2}(\w+): \(\) =>/gm))
  out['find:' + k] = findPic(k).replace(
    /<svg [^>]*>/,
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">',
  );
for (const [k, d] of Object.entries(ART))
  out['bld:' + k] =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -4 100 94">${PATCH}${d}</svg>`;
for (const f of ['bar-casing', 'fill-health', 'fill-mana', 'portrait-frame'])
  out['hud:' + f] = read(`assets/hud/${f}.svg`);
out['lobby'] = read('index.html')
  .match(/<svg\s+class="lart"[\s\S]*?<\/svg>/)[0]
  .replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 1000 568">');
// (The same drawing under several names is written once.)
const once = new Map(),
  names = {};
for (const [k, raw] of Object.entries(out)) {
  const s = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
  if (!once.has(s)) once.set(s, once.size);
  names[k] = once.get(s);
}
// What each skill's round button glows in behind its picture.
const glow = {};
for (const k of [...Object.keys(names), ...Object.keys(painted)])
  if (k.startsWith('skill:') && skillGlow(k.slice(6))) glow[k] = skillGlow(k.slice(6));
writeFileSync(
  new URL('godot/ui/made/drawings.gd', root),
  '# Made from the drawings in js/ by tools/godot-check/ui/art.mjs: change them there, not here.\n' +
    'const NAMES := ' +
    JSON.stringify(names, null, '\t') +
    '\n' +
    'const PAINTED := ' +
    JSON.stringify(painted, null, '\t') +
    '\n' +
    'const GLOW := ' +
    JSON.stringify(glow, null, '\t') +
    '\n' +
    'const SVG := [\n' +
    [...once.keys()].map(s => '\t' + JSON.stringify(s) + ',\n').join('') +
    ']\n',
);
console.log(Object.keys(names).length + ' names, ' + once.size + ' drawings');
