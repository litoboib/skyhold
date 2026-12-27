// Changing gear on a trip into the Mist, with what the party carries: a champion's own bag and the
// gear found on the way (r.mist.gear), which nobody owns until the party is home. Only between
// fights. Each returns what to tell the player, or ''. Whatever they put on or take off counts in
// the battle at once, but it never heals: health only falls, when what gave it comes off.
import { save } from './core.js';
import { ensureInv, equip, isCon, rangedOf, runeFx, unequip, useWhy } from './inventory.js';
import { bondMul } from './relationships.js';
import { t } from './text.js';
import { stats } from './units.js';
import { wearOff, wearOn } from './wear.js';

/** Whether a monster is after the party. */
export const hunted = (/** @type {any} */ r) =>
  r.gobs.some((/** @type {any} */ g) => g.aggro && !g.dead);
/** The party stands still while its pack is open, so that it does not walk into a fight unseen. */
export function packWait(/** @type {any} */ r, /** @type {boolean} */ open) {
  if (!r?.mist || !!r.packing === open) return;
  r.packing = open;
  r.mist.think = 0; // (it notices at once)
  if (open) r.dest = null;
}
/** Why champion u's gear must stay as it is now, or ''. */
export function changeWhy(/** @type {any} */ r, /** @type {any} */ u) {
  if (!r.mist || r.over) return t('field.unavailable');
  if (u.dead) return t('packui.fell', { name: u.name });
  return hunted(r) || u.cast ? t('packui.fight') : '';
}
// Does the change, then brings the fighter up to date with what they now wear.
function refit(/** @type {any} */ r, /** @type {any} */ u, /** @type {() => string} */ change) {
  const why = changeWhy(r, u);
  if (why) return why;
  ensureInv(u.c);
  const was = stats(u.c),
    speed = 1 + runeFx(u.c).spd,
    before = new Set(Object.values(u.c.eq)),
    said = change(),
    after = new Set(Object.values(u.c.eq));
  for (const it of before) if (it && !after.has(it)) wearOff(r, it);
  for (const it of after) if (it && !before.has(it)) wearOn(r, it);
  const now = stats(u.c),
    bond = bondMul(
      u.c,
      r.units.map((/** @type {any} */ x) => x.c),
    );
  // (Each side rounded by itself: a piece taken off and put back on changes nothing.)
  u.max += Math.round(now.hp * bond) - Math.round(was.hp * bond);
  u.hp = Math.min(u.hp, u.max);
  u.atk += (now.atk - was.atk) * bond;
  u.def += now.def - was.def;
  u.rune = runeFx(u.c);
  u.spd *= (1 + u.rune.spd) / speed;
  u.rw = rangedOf(u.c);
  save();
  return said;
}
/** Bag slot i's piece goes on; what it replaces goes into the bag. */
export const tripEquip = (/** @type {any} */ r, /** @type {any} */ u, /** @type {number} */ i) =>
  refit(r, u, () => equip(u.c, i));
export const tripUnequip = (
  /** @type {any} */ r,
  /** @type {any} */ u,
  /** @type {string} */ slot,
) => refit(r, u, () => unequip(u.c, slot));
/** Piece i of what was found goes into u's bag, and on at once if wear is set. */
export function takeFound(
  /** @type {any} */ r,
  /** @type {any} */ u,
  /** @type {number} */ i,
  wear = false,
) {
  return refit(r, u, () => {
    const it = r.mist.gear[i],
      free = u.c.inv.indexOf(null);
    if (!it) return '';
    if (wear && useWhy(u.c, it)) return useWhy(u.c, it);
    if (free < 0) return t('inv.full');
    u.c.inv[free] = it;
    r.mist.gear.splice(i, 1);
    // (One that cannot go on, a second weapon in full hands, stays in the bag.)
    return wear ? equip(u.c, free) : '';
  });
}
/** Bag slot i's piece goes with the gear found, for anyone to take. Potions stay with their owner. */
export function leaveFound(/** @type {any} */ r, /** @type {any} */ u, /** @type {number} */ i) {
  return refit(r, u, () => {
    const it = u.c.inv[i];
    if (!it || isCon(it)) return '';
    r.mist.gear.push(it);
    u.c.inv[i] = null;
    return '';
  });
}
