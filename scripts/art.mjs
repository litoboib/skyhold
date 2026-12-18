// Rebuilds all the 3D art in order: the village, props and character packs into art/, then
// packs art/ into js/assets3d.js. Give the folder the Quaternius packs are unzipped in (the
// art-quaternius release on GitHub); a pack that is not there is skipped and its art/ folder kept.
//   npm i --no-save three@0.170.0 sharp meshoptimizer @gltf-transform/core@4 \
//     @gltf-transform/functions@4 @gltf-transform/extensions@4
//   npm run art -- <folder>
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url)),
  dir = process.argv[2];
if (!dir) throw new Error('Give the folder the packs are unzipped in: npm run art -- <folder>');
// The first folder (this one or one below it, two levels deep) that holds every part named.
function find(...parts) {
  const look = (d, depth) => {
    if (parts.every(p => fs.existsSync(path.join(d, p)))) return d;
    if (!depth) return null;
    for (const e of fs.readdirSync(d, { withFileTypes: true }))
      if (e.isDirectory()) {
        const f = look(path.join(d, e.name), depth - 1);
        if (f) return f;
      }
    return null;
  };
  return look(path.resolve(dir), 2);
}
const run = (script, ...args) =>
  execFileSync(process.execPath, [path.join(here, script), ...args], { stdio: 'inherit' });
const steps = [
  ['village3d.mjs', find('glTF/Wall_Plaster_Straight.gltf')],
  ['props3d.mjs', find('Exports/glTF/Anvil.gltf')],
  ['chars3d.mjs', find('Universal Base Characters[Standard]')],
];
for (const [script, from] of steps)
  if (from) run(script, from);
  else console.log(`${script}: its pack is not in ${dir}, so its art is kept as it is`);
run('pack3d.mjs');
