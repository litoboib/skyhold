// The Wildgate is closed for good (the owner's decision, docs/proposals/NEXT_DECISIONS.md, 5):
// trips into the Mist, the herb garden and the quarry took its place. Here is what old saves still
// need of it: a team that was out comes home with what it found, and the rare materials it once
// brought keep their names in the stores.
import { t } from './text.js';
import { RESI, RESN } from './life.js';
import { INGREDIENTS } from './ingredients.js';
import { S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { reportTown } from './hold.js';
import { HR, ingFind } from './wildgate.js';

// What one champion brought back for each hour out there: [skill, what, how much].
const LAND = /** @type {Record<string, [string, string, number][]>} */ ({
  forest: [
    ['wood', 'wood', 5],
    ['forage', 'herbs', 3],
  ],
  cave: [
    ['mine', 'stone', 5],
    ['mine', 'ore', 2.5],
  ],
  plains: [
    ['hunt', 'wood', 6],
    ['forage', 'herbs', 2],
  ],
});
const RARE = 0.4, // of the area's rare material, for each hour
  FOUND = 0.3, // ingredients, for each hour and skill
  LONGEST = 3; // hours: the gate never stayed open longer
// Who was good at what (by class, or by role).
const AFF = /** @type {Record<string, Record<string, number>>} */ ({
  forage: { healer: 1.4, enhancer: 1.2 },
  wood: { tank: 1.3, Brawler: 1.3 },
  mine: { tank: 1.4, Brawler: 1.4 },
  hunt: { Archer: 1.5, Assassin: 1.4, sabotager: 1.2 },
});
// The areas: name, season, land, and the rare material (its key, icon and name, and the skill that
// finds it).
export const AREAS = /** @type {Record<string, string[]>} */ ({
  sp1: ['Blossom Grove', 'Spring', 'forest', 'dewpetal', '🌸', 'Dewpetal', 'forage'],
  sp2: ['Mossy Grotto', 'Spring', 'cave', 'glowcap', '🍄', 'Glowcap', 'mine'],
  sp3: ['Rainmeadow', 'Spring', 'plains', 'antler', '🦌', 'Stag antler', 'hunt'],
  su1: ['Sunpine Forest', 'Summer', 'forest', 'amber', '🍯', 'Amber sap', 'wood'],
  su2: ['Ember Caverns', 'Summer', 'cave', 'opal', '🔶', 'Fire opal', 'mine'],
  su3: ['Golden Savanna', 'Summer', 'plains', 'sunhide', '🦁', 'Sunhide', 'hunt'],
  au1: ['Emberleaf Woods', 'Autumn', 'forest', 'emberbark', '🍁', 'Emberbark', 'wood'],
  au2: ['Echoing Hollows', 'Autumn', 'cave', 'quartz', '🔮', 'Shadow quartz', 'mine'],
  au3: ['Harvest Fields', 'Autumn', 'plains', 'gourd', '🎃', 'Harvest gourd', 'forage'],
  wi1: ['Frostpine Forest', 'Winter', 'forest', 'frostwood', '❄️', 'Frostwood', 'wood'],
  wi2: ['Ice Caverns', 'Winter', 'cave', 'crystal', '💠', 'Frost crystal', 'mine'],
  wi3: ['Snowfield', 'Winter', 'plains', 'pelt', '🐺', 'Winter pelt', 'hunt'],
});
/** The rare materials (S.mats): icon and name, by key. */
export const RARES = Object.fromEntries(
  Object.values(AREAS).map(([, , , key, e, n]) => [key, { e, n }]),
);

/** @param {Champion} c @param {string} skill how much more than usual they bring back */
const knack = (c, skill) => AFF[skill][c.cls || ''] || AFF[skill][c.role] || 1;
// The gathering skill a champion had learned: a level for every 6 hours out there, up to 10.
/** @param {Champion} c @param {string} skill */
const learned = (c, skill) => 1 + Math.min(9, Math.floor((c.gs?.[skill] || 0) / 6));

// Puts what the team found until now in the stores, and says what it was.
/** @param {Expedition} e */
function bringHome(e) {
  const [name, season, land, rare, , , by] = AREAS[e.z] || AREAS.sp1,
    team = allC().filter(c => e.team.includes(c.name)),
    hours = Math.max(0, Math.min(LONGEST, (Math.min(worldNow(), e.end) - e.start) / HR)),
    skills = new Set([...LAND[land].map(x => x[0]), by]),
    list = [];
  /** @param {string} skill @param {number} much */
  const total = (skill, much) =>
    team.reduce(
      (n, c) =>
        n +
        much *
          hours *
          knack(c, skill) *
          (1 + 0.1 * (learned(c, skill) - 1)) *
          (1 + 0.05 * (c.star - 1)),
      0,
    );
  for (const [skill, what, much] of LAND[land]) {
    const n = Math.round(total(skill, much));
    if (!n) continue;
    S.res[what] = (S.res[what] || 0) + n;
    list.push(`${RESI[what]} ${n} ${RESN[what].toLowerCase()}`);
  }
  const n = Math.round(total(by, RARE));
  if (n) {
    (S.mats ||= {})[rare] = (S.mats[rare] || 0) + n;
    list.push(`${RARES[rare].e} ${n} ${RARES[rare].n}`);
  }
  for (const skill of skills) {
    const keen = team.reduce((n, c) => n + knack(c, skill), 0),
      got = ingFind(skill, land, season, FOUND * hours * keen);
    for (const k in got) list.push(`${INGREDIENTS[k].e} ${got[k]} ${INGREDIENTS[k].n}`);
  }
  return team.length
    ? t(list.length ? 'gate.home' : 'gate.homeEmpty', {
        team: team.map(c => c.name).join(', '),
        area: name,
        found: list.join(', '),
      })
    : '';
}
/**
 * As a save from before the gate closed is loaded: whoever is still out comes home, once. Gives
 * back what to tell the player, or '' if this town never sent anyone out.
 */
export function gateHome() {
  const { exp, lastExp, expNew } = S;
  delete S.exp;
  delete S.lastExp;
  delete S.expNew;
  if (!exp && !lastExp) return '';
  // (A report from before that nobody has read yet is still told.)
  const news = exp ? bringHome(exp) : expNew && lastExp,
    told = reportTown([news, t('gate.closed')].filter(Boolean).join(' '));
  save();
  return told;
}
