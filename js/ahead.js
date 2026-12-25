// What a battle needs, made ready on the page it is entered from: the party's portraits and the
// battle's shaders (which: js/delve3dshaders.js). Made in the battle, they hold up its first seconds; here nobody notices, for
// it is done in small steps, while no finger is on the screen and none was a moment ago. What is
// not ready in time the battle makes itself, as ever.
import { S } from './core.js';
import { UI } from './dom.js';
import { leaderOf } from './delve.js';
import { sceneJobs } from './delve3dshaders.js';
import { figJobs } from './fig3d.js';
import { portrait } from './hero.js';
import { R } from './raid.js';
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
