// Aiming an area skill at a spot, part of the game's rules (docs/PORTING.md). A skill's button can
// be held and slid when the skill's own row says so (DPS_SKILLS, MAGE_SPELLS and SUPPORT_USE in js/skills.js):
//   aim: true       the area (`range`, or `r`) goes on monsters: with none in it, nothing is spent
//   aim: 'ground'   it may be put on empty ground too (a trap, a banner)
//   aim: 'one'      no area: the monster nearest the spot is the one it takes
//   aim: 'line'     it flies that way, as far as it goes
//   aim: 'way'      the champion goes there, or as far that way as there is room
// (The last three find what they take in js/classpick.js.)
// Nothing else is needed for its button, its rings and its key. The code that carries the skill out
// asks aimedAt(u) for the spot. It is null for a quick tap, and for one who casts by themselves:
// then the skill finds its own target as ever. The thumb and the look of it: js/aimview.js.
import { RAID } from './dungeons.js';
import { t } from './text.js';
import { R, rdist } from './raid.js';
import { delveShown } from './delve.js';
import { raidAbilities, raidCantCast, raidCast } from './raidorders.js';

/** What a skill's row adds to the ring its button shows: `spot`, that it can be aimed. */
export const aimRing = row =>
  row.aim && (row.range || row.r || 'one line way'.includes(row.aim)) ? { spot: row.aim } : {};
/** The spot off (x, y) from champion u, never further away than r. */
export function aimSpot(u, off, r) {
  const d = Math.hypot(off.x, off.y),
    k = d > r ? r / d : 1;
  return { x: u.x + off.x * k, y: u.y + off.y * k };
}
/** The monsters an area of r round spot p would hit. (Sleeping ones too, if they can be seen.) */
export const inArea = (p, r) =>
  R.gobs.filter(g => !g.dead && R.t >= g.spawnAt && delveShown(g) && rdist(g, p) < r);
/** The spot the player aims champion u's skill at while it is cast, or null. */
export const aimedAt = u => u.aimAt || null;
/** Casts u's ability id at spot p (no further than it reaches). Returns '' or why it could not be. */
export function castAt(u, id, p) {
  const a = raidAbilities(u).find(x => x.id === id);
  if (!a?.ring?.spot) return raidCast(u, id);
  const no = raidCantCast(u, a);
  if (no !== '') return no || '';
  u.aimAt = aimSpot(u, { x: p.x - u.x, y: p.y - u.y }, a.ring.r || RAID.shootRange);
  const { spot, look, area } = a.ring,
    on = spot === 'one' || spot === 'line' ? look(u.aimAt)?.hit : area && inArea(u.aimAt, area);
  if (spot !== 'ground' && spot !== 'way' && !on?.length) {
    u.aimAt = null;
    return t('raid.aim.none');
  }
  u.face = Math.atan2(u.aimAt.y - u.y, u.aimAt.x - u.x);
  const why = raidCast(u, id);
  u.aimAt = null;
  return why;
}
