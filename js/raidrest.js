// Resting after a fight, part of the game's rules (docs/PORTING.md). A party left standing gets its
// health and mana back once it is out of combat (RAID.calm, hpRest and manaRest in js/dungeons.js,
// at work in js/raidfight.js). Resting changes none of that: it says how long it will take, keeps
// everyone where they are, and ends when all are full, when something wakes or when the player
// moves on. The button and the sitting figures: js/restview.js.
import { RAID } from './dungeons.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { R } from './raid.js';
import { raidAlive, raidToast } from './raidfight.js';
import { teach } from './raidcasts.js';

/** Seconds until everyone living is at full health and mana, if nothing disturbs them. */
export const restSecs = () =>
  Math.max(
    0,
    ...raidAlive().map(u => {
      const need = Math.max(
        (u.max - u.hp) / (u.max * RAID.hpRest),
        (u.mmax - u.mp) / RAID.manaRest[u.beh],
      );
      return need > 0.01 ? need + Math.max(0, RAID.calm - (u.calm || 0)) : 0;
    }),
  );
const awake = () => R.gobs.some(g => g.aggro && !g.dead);
/** Whether the party can sit down now: it is the player's to lead, nothing is awake and somebody
 * is not at full health and mana. */
export const canRest = () =>
  !!R?.ex &&
  R.mode !== 'street' &&
  !R.auto &&
  !R.over &&
  !R.mist?.auto &&
  !R.mist?.sleepUntil &&
  !awake() &&
  restSecs() > 0;
/** The Rest button: sit down, or get up again. */
export function raidRest() {
  if (R.rest) R.rest = false;
  else if (canRest()) {
    R.rest = true;
    R.dest = null;
    for (const u of R.units) u.order = u.cast = null;
    emit('sound', 'tap');
  }
}
/** Once in every step of a battle. */
export function restStep() {
  if (!R.rest) {
    // Taught when it first matters: somebody came out of a fight well short of full.
    if (raidAlive().some(u => u.hp < u.max * 0.7) && canRest()) teach('raid.teach.rest');
    return;
  }
  if (awake()) raidToast(t('raid.rest.noise'));
  else if (!restSecs()) raidToast(t('raid.rest.done'));
  else if (canRest() && !R.dest && !R.units.some(u => u.order || u.dash)) return;
  R.rest = false;
}
