// The shaders of a battle, all of them in one place. A phone builds a shader the first time
// something needs it, and the picture waits: so everything a battle can come to need is asked for
// at once, on the page before it (js/ahead.js), or, by a battle entered without that, as it opens
// (js/delve3dframe.js). Something new in battles with a shader of its own is added to askShaders().
import { goblinDress } from './goblinprops.js';
import { S, have } from './core.js';
import { famOf, mon } from './combat.js';
import { D3, d3Build, d3Dispose } from './delve3d.js';
import { d3MakeFig } from './delve3dfig.js';
import { RAID } from './dungeons.js';
import { R } from './raid.js';
import { levelMap } from './raidmap.js';
import { T3 } from './town3d.js';
import { t3Kept } from './town3dfree.js';

/**
 * Asks for every shader of the scene. (Which these are goes by all that stands in it, seen or not,
 * and by its lights.)
 * @param {Delve3D} view @param {any[]} party its champions' figures
 */
export function askShaders(view, party) {
  have(T3);
  const { ren } = T3,
    mats = party.flatMap(f => f.mats),
    solid = mats.map(m => [m.transparent, m.forceSinglePass]);
  // A champion has three looks, each with shaders of its own: solid; see-through, as one hidden is;
  // and see-through with their far side drawn first, as a shadow clone is.
  for (const once of [false, true]) {
    for (const m of mats) [m.transparent, m.forceSinglePass] = [true, once];
    for (const f of party) ren.compile(f.g, view.cam, view.scene);
  }
  mats.forEach((m, i) => ([m.transparent, m.forceSinglePass] = solid[i]));
  ren.compile(view.scene, view.cam);
}
/** The same as a battle opens, for one that was not made ready on the page before. */
export function battleShaders(/** @type {Delve3D} */ view) {
  // (One monster of every kind stands in it by now, the crowned boss too: js/delve3dready.js.)
  askShaders(
    view,
    R.units.flatMap(u => view.figs.get(u) || []),
  );
}

/** The scenes whose shaders have been asked for. @type {Set<string>} */
const asked = new Set();
// What of a map must be whole for it to be built at all.
const NEEDED = new Set(['camps', 'rooms', 'grid']);
/**
 * A stand-in for that battle: the map, and whose monsters are there.
 * @param {string} to @param {number} L the dungeon's level
 */
function standIn(to, L) {
  const map = /** @type {any} */ (levelMap(to === 'mist' ? 1 : L));
  // (One house has the shaders of twenty.)
  for (const k in map) if (Array.isArray(map[k]) && !NEEDED.has(k)) map[k] = map[k].slice(0, 2);
  if (to !== 'mist') return { battle: { mode: 'raid', map }, families: [mon(L).name] };
  // The field of js/raid.js and js/mist.js, half woods and half ice, with a tree or two in each and
  // one cache.
  map.divide = map.w;
  map.w *= 2;
  map.trees = [0.25, 0.5, 0.75].map(at => ({ x: map.w * at, y: map.h / 2, s: 1 }));
  return {
    battle: { mode: 'raid', map, mist: { region: 'woods' } },
    families: ['Thornbound', 'Frostborn'],
  };
}
/**
 * The steps that make such a battle ready on the page before it (js/ahead.js; one that gives true is
 * done again). The scene itself is built, with the party and a monster of every kind in it, and
 * thrown away again: nothing of it is drawn, or kept but the shaders. Then the pictures in it that
 * the game keeps for every battle go to the graphics chip, one at a time.
 * @param {'dungeon' | 'mist'} to @param {number} L @returns {(() => boolean)[]}
 */
export function sceneJobs(to, L) {
  const key = to === 'dungeon' && L !== RAID.level ? 'halls' : to;
  /** @type {Set<any> | undefined} */
  let pictures;
  if (asked.has(key)) return [];
  return [
    () => {
      asked.add(key);
      if (!pictures) pictures = sceneOnce(to, L);
      else
        for (const p of pictures) {
          pictures.delete(p);
          T3?.ren.initTexture(p);
          break;
        }
      return pictures.size > 0;
    },
  ];
}
/** Builds that scene once and asks for its shaders. Gives the pictures in it that are kept. */
function sceneOnce(/** @type {string} */ to, /** @type {number} */ L) {
  const { battle, families } = standIn(to, L),
    pictures = new Set(),
    monsters = families.flatMap(family => {
      const F = famOf(family);
      return [
        ...F.roster.map(([k]) => ({ k, family })),
        { k: F.boss, family, boss: true },
        ...(F.mini ? [{ k: F.mini, family, boss: true, mini: true }] : []),
      ];
    });
  try {
    d3Build(battle);
    goblinDress(D3); // (the goblin town's props, if they have come)
    const party = S.champs.map(c => d3MakeFig({ c, x: 0, y: 0 }, false));
    monsters.forEach(g => d3MakeFig({ ...g, x: 0, y: 0 }, true));
    have(T3);
    have(D3);
    askShaders(D3, party);
    const kept = t3Kept();
    D3.scene.traverse((/** @type {any} */ o) => {
      for (const m of [o.material].flat()) if (kept.has(m?.map)) pictures.add(m.map);
    });
  } catch (e) {
    console.warn('The shaders of a battle could not be made ahead:', e);
  }
  d3Dispose();
  return pictures;
}
