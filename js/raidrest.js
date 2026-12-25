// Resting after a fight, part of the game's rules (docs/PORTING.md). A party left standing gets its
// health and mana back once it is out of combat (RAID.calm, hpRest and manaRest in js/dungeons.js,
// at work in calmStep below). Resting changes none of that: it says how long it will take, keeps
// everyone where they are, and ends when all are full, when something wakes or when the player
// moves on. The button and the sitting figures: js/restview.js.
import { RAID } from './dungeons.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { R, rdist } from './raid.js';
import { raidAlive, raidToast, reachOf } from './raidfight.js';
import { dClear } from './delvewalk.js';
import { teach } from './raidcasts.js';

// Whether champion u stands where awake monster g could attack them: within its reach (close by
// for a melee monster, its shooting range for archers and casters) with a clear line to them.
const inReachOf = (g, u) =>
  !g.dead && rdist(g, u) <= reachOf(g) + RAID.calmReach && (!R.ex || dClear(g, u));
// Whether awake monster g is after one of the party: then the party has a fight on.
const hunts = g => !!g.tgt && !g.tgt.dead;
/** In combat or out of it, once in every step for each champion standing. Out of combat: for
 * RAID.calm seconds they have not attacked, cast a spell (spent mana), been hit or stood in an
 * awake monster's reach, and no awake monster (aggro) was after any of the party (the owner, 25
 * December 2026: nobody rests while the party has a fight on, however far behind it they stand).
 * Only then do their health and mana slowly refill; in combat, health comes back only from a
 * healer's spells, potions and what their own skill or gear gives (js/selfheal.js), and mana only
 * from a mana potion. */
export function calmStep(u, aggro, dt) {
  if (u.mp < (u.mpWas ?? u.mp) || aggro.some(g => hunts(g) || inReachOf(g, u))) u.calm = 0;
  u.calm = (u.calm || 0) + dt;
  if (u.calm >= RAID.calm) {
    u.mp = Math.min(u.mmax, u.mp + RAID.manaRest[u.beh] * dt);
    u.hp = Math.min(u.max, u.hp + u.max * RAID.hpRest * dt);
  }
  u.mpWas = u.mp;
}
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
