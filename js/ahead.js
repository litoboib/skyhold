// What a battle needs, made ready on the page it is entered from: the party's portraits and the
// battle's shaders. Made in the battle, they hold up its first seconds; here nobody notices, for
// it is done in small steps, while no finger is on the screen and none was a moment ago. What is
// not ready in time the battle makes itself, as ever.
import { S, have } from './core.js';
import { UI } from './dom.js';
import { famOf, mon } from './combat.js';
import { D3, d3Build, d3Dispose } from './delve3d.js';
import { d3MakeFig } from './delve3dfig.js';
import { leaderOf } from './delve.js';
import { RAID } from './dungeons.js';
import { figJobs } from './fig3d.js';
import { portrait } from './hero.js';
import { R, levelMap } from './raid.js';
import { T3, t3Kept, t3Want } from './town3d.js';
import { trip } from './trip.js';

const AHEAD = {
  gap: 120, // ms from one step to the next, for the page to answer a tap
  still: 500, // how long no finger must have touched the screen
};
/** The fingers (or mouse buttons) down now. @type {Set<number>} */
const down = new Set();
let touched = 0, // when the last one went up, or the page last moved under it
  timer = 0;
const lift = (/** @type {PointerEvent} */ e) => {
  down.delete(e.pointerId);
  touched = performance.now();
};
document.addEventListener('pointerdown', e => void down.add(e.pointerId), true);
document.addEventListener('pointerup', lift, true);
document.addEventListener('pointercancel', lift, true);
document.addEventListener('scroll', () => void (touched = performance.now()), true);

// Which battle is entered from the page that is open, if any: from the dungeon portal's or from the
// Explorers' Guild's.
/** @returns {'' | 'dungeon' | 'mist'} */
function door() {
  if (R || UI.view === 'lobby') return '';
  if (UI.tab === 'wild') return trip() ? '' : 'mist';
  return UI.tab === 'town' && UI.msel === 'portal' ? 'dungeon' : '';
}
/** The page has been drawn: if a battle is entered from it, what that needs is made ready. */
export function battleAhead() {
  clearTimeout(timer);
  const to = door();
  if (!to || !T3?.ready || !t3Want() || !S.champs.length) return;
  const lead = leaderOf(S.champs),
    // (those who show their 3D figure's face, not a picture of their own: js/hero.js)
    faces = [lead, ...S.champs.filter(c => c !== lead)].filter(
      c => !portrait(c, true).includes('<img'),
    ),
    jobs = [...figJobs(faces), ...sceneJobs(to, UI.sel || 1)],
    next = () => {
      if (door() !== to) return;
      if (!down.size && performance.now() - touched >= AHEAD.still && !jobs[0]()) jobs.shift();
      if (jobs.length) timer = window.setTimeout(next, AHEAD.gap);
    };
  if (jobs.length) timer = window.setTimeout(next, AHEAD.gap);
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
// Asks for the shaders of that battle. Which these are goes by all that stands in the scene and by
// its lights, so the scene itself is built, with the party and a monster of every kind in it, and
// thrown away again: nothing of it is drawn, or kept but the shaders. Then the pictures in it that
// the game keeps for every battle go to the graphics chip, one at a time.
/** @param {string} to @param {number} L @returns {(() => boolean)[]} */
function sceneJobs(to, L) {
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
      return [...F.roster.map(([k]) => ({ k, family })), { k: F.boss, family, boss: true }];
    });
  try {
    d3Build(battle);
    S.champs.forEach(c => d3MakeFig({ c, x: 0, y: 0 }, false));
    monsters.forEach(g => d3MakeFig({ ...g, x: 0, y: 0 }, true));
    have(T3);
    have(D3);
    T3.ren.compile(D3.scene, D3.cam);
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
