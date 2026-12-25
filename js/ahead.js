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
import { T3, t3Want } from './town3d.js';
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

// A page a battle is entered from is open: the dungeon portal's, or the Explorers' Guild's.
const atDoor = () =>
  !R &&
  UI.view !== 'lobby' &&
  ((UI.tab === 'town' && UI.msel === 'portal') || (UI.tab === 'wild' && !trip()));
/** The page has been drawn: if a battle is entered from it, what that needs is made ready. */
export function battleAhead() {
  clearTimeout(timer);
  if (!atDoor() || !T3?.ready || !t3Want() || !S.champs.length) return;
  const lead = leaderOf(S.champs),
    // (those who show their 3D figure's face, not a picture of their own: js/hero.js)
    faces = [lead, ...S.champs.filter(c => c !== lead)].filter(
      c => !portrait(c, true).includes('<img'),
    ),
    jobs = [...figJobs(faces), ...shaderJobs(UI.tab === 'wild' ? 1 : UI.sel || 1)],
    next = () => {
      if (!atDoor()) return;
      if (!down.size && performance.now() - touched >= AHEAD.still && !jobs[0]()) jobs.shift();
      if (jobs.length) timer = window.setTimeout(next, AHEAD.gap);
    };
  if (jobs.length) timer = window.setTimeout(next, AHEAD.gap);
}

/** The levels whose shaders have been asked for. @type {Set<string>} */
const asked = new Set();
// Asks for the shaders of a battle on level L. Which these are goes by all that stands in the scene
// and by its lights, so the scene itself is built, with the party and a monster of every kind in
// it, and thrown away again: nothing of it is drawn, or kept but the shaders.
/** @param {number} L @returns {(() => boolean)[]} */
function shaderJobs(L) {
  const key = L === RAID.level ? 'town' : 'halls';
  if (asked.has(key)) return [];
  return [
    () => {
      asked.add(key);
      const family = mon(L).name,
        F = famOf(family),
        monsters = [...F.roster.map(([k]) => ({ k })), { k: F.boss, boss: true }];
      try {
        d3Build({ mode: 'raid', map: levelMap(L) });
        S.champs.forEach(c => d3MakeFig({ c, x: 0, y: 0 }, false));
        monsters.forEach(g => d3MakeFig({ ...g, family, x: 0, y: 0 }, true));
        have(T3);
        have(D3);
        T3.ren.compile(D3.scene, D3.cam);
      } catch (e) {
        console.warn('The shaders of a battle could not be made ahead:', e);
      }
      d3Dispose();
      return false;
    },
  ];
}
