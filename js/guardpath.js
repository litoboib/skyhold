// A champion's path and the skills they bring to a fight, part of the game's rules (docs/PORTING.md):
// whose paths are whose (the Guardian's are the first: PATH_CLASSES), what is open at which level, which
// skill may stand in which place, and changing any of it. The tables are js/pathtables.js; what the
// skills do, js/pathskills.js.
//
// In the save a champion has c.path = { id, slots, mastery }: slots are the first five places (the
// basic attack, the path's own signature skill and three the player chooses). The sixth follows from the
// level: what they had there (a Guardian's Second Wind), then the ultimate. No c.path: today's champion,
// with today's skills.
import { PATHS, PATH_CLASSES, PATH_LV, PATH_SKILLS, pathOfSkill } from './pathtables.js';
import { RUN, save } from './core.js';
import { isOut } from './wildgate.js';

/** @typedef {{ id: string, slots: string[], mastery?: string }} PathPick */

/** The class whose paths champion c can walk (a key of PATH_CLASSES), or ''. @param {any} c */
export const pathClass = c =>
  Object.keys(PATH_CLASSES).find(k => {
    const { role, cls } = PATH_CLASSES[k];
    return role === c?.role && (!cls || cls === c.cls);
  }) || '';
/** The ids of the paths champion c could take, whatever their level. @param {any} c */
export const pathsFor = c => {
  const k = pathClass(c);
  return k ? Object.keys(PATHS).filter(id => PATHS[id].of === k) : [];
};
/** The level that counts for a path. @param {Champion} c */
export const pathLevel = c => (c.lv || 1) + (c.star - 1) * PATH_LV.star;
/** The table row of a champion's path, or null (another class's is none). @param {any} c */
export const pathOf = c => {
  const P = c?.path && PATHS[c.path.id];
  return P && P.of === pathClass(c) ? P : null;
};
/** Whether they may choose a path. @param {Champion} c */
export const pathOpen = c => pathsFor(c).length > 0 && pathLevel(c) >= PATH_LV.path;
/** How strong the passive is: 0 with no path, then 1 and 2. @param {Champion} c */
export const pathRank = c => (!pathOf(c) ? 0 : pathLevel(c) >= PATH_LV.rank2 ? 2 : 1);
/** Every skill of a path, in the order of the table. @param {string} path */
export const pathSkills = path => Object.keys(PATH_SKILLS).filter(id => pathOfSkill(id) === path);
/** The bar a path begins with. @param {string} path */
export const pathStart = path =>
  [1, 2, 3, 4, 5].map(n => pathSkills(path).find(id => PATH_SKILLS[id].slot === n) || '');
/** The ultimate of a champion who has reached it, or ''. @param {Champion} c */
export const ultimateOf = c =>
  pathOf(c) && pathLevel(c) >= PATH_LV.ultimate
    ? pathSkills(c.path?.id || '').find(id => PATH_SKILLS[id].bank === 'ultimate') || ''
    : '';
// Which places (1 to 5) a skill may stand in.
const PLACES = /** @type {Record<string, number[]>} */ ({
  primary: [1],
  signature: [2],
  flex: [3, 4, 5],
  ultimate: [],
});
export const placesOf = (/** @type {string} */ id) => PLACES[PATH_SKILLS[id]?.bank] || [];

/**
 * Whether these choices are allowed for champion c, and what is worth telling about them.
 * error: '' or 'closed', 'path', 'places', 'duplicate', 'foreign', 'locked', 'place',
 * 'masteryLocked', 'masteryForeign'. warnings: no_guard, no_interrupt, choose_mastery,
 * inactive_mastery. active: the mastery works.
 * @param {Champion} c @param {any} pick
 */
export function judgePath(c, pick) {
  const no = (/** @type {string} */ error) => ({
      error,
      warnings: /** @type {string[]} */ ([]),
      active: false,
    }),
    P = PATHS[pick?.id],
    lv = pathLevel(c);
  if (!pathOpen(c)) return no('closed');
  if (!P || !pathsFor(c).includes(pick.id)) return no('path');
  const slots = pick.slots;
  if (!Array.isArray(slots) || slots.length !== 5) return no('places');
  if (new Set(slots).size !== 5) return no('duplicate');
  for (const [i, id] of slots.entries()) {
    if (!Object.hasOwn(PATH_SKILLS, id) || pathOfSkill(id) !== pick.id) return no('foreign');
    if (PATH_SKILLS[id].lv > lv) return no('locked');
    if (!placesOf(id).includes(i + 1)) return no('place');
  }
  const jobs = slots.map((/** @type {string} */ id) => PATH_SKILLS[id].job),
    warnings = Object.entries(PATH_CLASSES[P.of].wants)
      .filter(([job]) => !jobs.includes(job))
      .map(([, warning]) => warning);
  let active = false;
  if (pick.mastery) {
    if (lv < PATH_LV.mastery) return no('masteryLocked');
    if (!Object.hasOwn(P.masteries, pick.mastery)) return no('masteryForeign');
    const { needs } = P.masteries[pick.mastery];
    active = !needs || slots.includes(needs) || PATH_SKILLS[needs].bank === 'ultimate';
    if (!active) warnings.push('inactive_mastery');
  } else if (lv >= PATH_LV.mastery) warnings.push('choose_mastery');
  return { error: '', warnings, active };
}
/** The five skills champion c goes into a fight with (a damaged choice: the path's first ones).
 * @param {Champion} c @returns {string[]} */
export const pathSlots = c =>
  !pathOf(c) ? [] : judgePath(c, c.path).error ? pathStart(c.path?.id || '') : c.path?.slots || [];
/** The mastery that works for them now (its table row), or null. @param {Champion} c */
export const masteryOf = c =>
  pathOf(c) && judgePath(c, c.path).active
    ? { id: c.path?.mastery || '', ...pathOf(c).masteries[c.path?.mastery || ''] }
    : null;
/**
 * Puts skill id in place n (1 to 5). One that is in the bar already changes places with whoever stands
 * there; a new one takes the place, and the longer wait of the two, so that a change never makes a
 * skill ready sooner. waits: seconds left by skill (js/pathskills.js: u.hcd).
 * @param {Champion} c @param {string} id @param {number} n @param {Record<string, number>} [waits]
 * @returns {{ error: string, pick?: PathPick, waits?: Record<string, number>, warnings?: string[] }}
 */
export function placeSkill(c, id, n, waits = {}) {
  const now = c.path;
  if (!now || !pathOf(c)) return { error: 'path' };
  if (!Number.isInteger(n) || n < 1 || n > 5) return { error: 'place' };
  const slots = [...pathSlots(c)],
    was = slots.indexOf(id),
    out = slots[n - 1];
  if (was >= 0) slots[was] = out;
  slots[n - 1] = id;
  const pick = { ...now, slots },
    { error, warnings } = judgePath(c, pick);
  if (error) return { error };
  const left = { ...waits };
  if (was < 0) left[id] = Math.max(left[out] ?? 0, left[id] ?? 0);
  return { error: '', pick, waits: left, warnings };
}

// ---------- the player's choices, at home ----------
/** Whether champion c can change path and skills now: at home, with no battle on. @param {Champion} c */
export const mayTrain = c => pathsFor(c).length > 0 && !RUN.busy && !isOut(c.name);
/** Champion c takes a path (or changes it): its first skills, and no mastery yet. False if they cannot.
 * @param {Champion} c @param {string} path */
export function choosePath(c, path) {
  if (!mayTrain(c) || c.path?.id === path) return false;
  const pick = { id: path, slots: pathStart(path) };
  if (judgePath(c, pick).error) return false;
  c.path = pick;
  save();
  return true;
}
/** Puts skill id in place n of champion c's bar. Returns '' or why not. @param {Champion} c
 * @param {string} id @param {number} n */
export function equipSkill(c, id, n) {
  if (!mayTrain(c)) return 'busy';
  const r = placeSkill(c, id, n);
  if (r.pick) {
    c.path = r.pick;
    save();
  }
  return r.error;
}
/** Champion c takes one of the path's two masteries. False if they cannot. @param {Champion} c
 * @param {string} mastery */
export function chooseMastery(c, mastery) {
  if (!mayTrain(c) || !c.path || !mastery) return false;
  const pick = { ...c.path, slots: pathSlots(c), mastery };
  if (judgePath(c, pick).error) return false;
  c.path = pick;
  save();
  return true;
}
