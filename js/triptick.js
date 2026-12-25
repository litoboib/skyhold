// What a Mist trip does at every step of a battle besides the fight itself, in this order: the
// camp, what they come upon on the way, and what the party decides for itself. Part of the game's
// rules (docs/PORTING.md); called once from raidStep (js/raidfight.js).
import { tickCamp } from './camping.js';
import { tickFinds } from './finds.js';
import { tickMore } from './findmore.js';
import { tripMind } from './tripmind.js';

/** @param {any} r the battle @param {number} dt seconds */
export function tripTick(r, dt) {
  tickCamp(r, dt);
  tickFinds(r, dt);
  tickMore(r);
  tripMind(r, dt);
}
