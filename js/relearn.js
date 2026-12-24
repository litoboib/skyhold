// Which skills a class of damage dealer can learn, part of the game's rules (docs/PORTING.md), and
// the one time skills moved between the classes (SAVE_STEPS 7 → 8 in js/core.js).
import { DPS_SKILLS } from './skills.js';
import { seededRng } from './core.js';

/** The ids of every skill champions of class cls can learn. @param {string | undefined} cls */
export function skillsOf(cls) {
  const style = cls === 'Brawler' || cls === 'Assassin' ? 'melee' : 'ranged';
  return Object.keys(DPS_SKILLS).filter(
    id => DPS_SKILLS[id].for.includes(style) || DPS_SKILLS[id].for.includes(cls),
  );
}
/**
 * Every champion of an older save keeps the skills their class still has. One that left it becomes
 * a new one of theirs by chance, or is gone if they know all there are. The dice go by the
 * champion, so opening the same save again gives the same. s.relearned: what to tell the player.
 * @param {any} s
 */
export function relearn(s) {
  const told = [];
  for (const c of [...(s.champs || []), ...(s.bench || [])]) {
    if (c.role !== 'damage' || !c.cls || !Array.isArray(c.dskills)) continue;
    const own = skillsOf(c.cls),
      known = c.dskills.filter((/** @type {string} */ id) => own.includes(id)),
      dice = seededRng([...(c.name + c.dskills)].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
    if (known.length === c.dskills.length) continue;
    c.dskills = c.dskills.flatMap((/** @type {string} */ id) => {
      if (own.includes(id)) return [id];
      const free = own.filter(x => !known.includes(x)),
        now = free[Math.floor(dice() * free.length)];
      if (now) known.push(now);
      told.push({ n: c.name, was: id, ...(now ? { now } : {}) });
      return now ? [now] : [];
    });
  }
  if (told.length) s.relearned = told;
  return s;
}
