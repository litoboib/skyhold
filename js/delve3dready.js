// Dungeons in 3D: monsters' figures made before anyone can see them.
import { R, rdist } from './raid.js';

// A monster's figure takes a while to build, and the first of its kind (its shape, its shaders) far
// longer: built as it came into sight, it held up the very picture the fight began in. So the
// nearest of every kind stands ready before a battle's first picture (which then makes the shaders
// for all of them: js/delve3dframe.js), and the others are built before they can be seen.
const READY = 400; // so near the party (they see DELVE.sight, 250), one in each picture
/** The monsters to build now, though nobody sees them yet. @param {any} view @returns {any[]} */
function soonSeen(view) {
  const L = R.lead || R.units[0],
    left = R.gobs.filter(g => !g.dead && !g.breach && !view.figs.has(g));
  if (!left.length || !L) return [];
  const far = new Map(left.map(g => [g, rdist(g, L)]));
  if (view.warm) {
    const next = left.reduce((a, g) => (far.get(g) < far.get(a) ? g : a));
    return far.get(next) < READY ? [next] : [];
  }
  /** @type {Map<string, any>} */
  const first = new Map();
  for (const g of left) {
    const kind = [g.family, g.k, !!g.boss].join(),
      was = first.get(kind);
    if (!was || far.get(g) < far.get(was)) first.set(kind, g);
  }
  return [...first.values()];
}
/**
 * Builds the figures of those monsters (make: d3MakeFig in js/delve3dfig.js), out of sight until they
 * are posed, and gives the monsters they are for.
 * @param {any} view @param {(g: any, mon: boolean) => any} make
 */
export function standReady(view, make) {
  const list = soonSeen(view);
  for (const g of list) {
    const f = make(g, true);
    f.g.visible = false;
    view.figs.set(g, f);
  }
  return list;
}
