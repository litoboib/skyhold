// What the furniture of a building's room tells a champion who walks up to it: one sentence
// ('room.' in js/text.js) with the town's own numbers of that moment, so it cannot go stale.
import { t } from './text.js';
import { JOB } from './jobtables.js';
import { TOWER } from './buildings.js';
import { WORKS } from './works.js';
import { BREAK } from './dungeons.js';
import { S, allC } from './core.js';
import { dmul, gSlots, left } from './defenses.js';
import { POTION } from './gear.js';
import { potionsAll } from './potions.js';
import { INN, wishes } from './lodge.js';
import { atSpot } from './wander.js';
import { isOut } from './wildgate.js';

const pct = (/** @type {number} */ share) => Math.round(100 * share),
  whole = (/** @type {number | undefined} */ n) => Math.floor(n || 0),
  // Some names, or the key of the sentence for nobody.
  who = (/** @type {Champion[]} */ list, /** @type {string} */ none) =>
    list.length ? { names: list.map(c => c.name).join(', ') } : none,
  // What a building does for each of its levels, and does now.
  does = (/** @type {'forge' | 'barracks' | 'workshop'} */ k) => ({
    each: pct(WORKS[k]),
    now: pct(WORKS[k] * (S.b[k] || 0)),
  });
/**
 * The numbers for each sentence that has some; a key: that sentence instead. p: the plot
 * whose room it is, if it is one.
 * @type {Record<string, (p: Plot | null) => Record<string, any> | string>}
 */
const FACTS = {
  'room.forge.anvil': () => does('forge'),
  'room.barracks.dummy': () => does('barracks'),
  'room.barracks.armor': () =>
    who(
      S.champs.filter(c => !isOut(c.name)),
      'room.barracks.armor.none',
    ),
  'room.workshop.bench': () => does('workshop'),
  'room.workshop.tinker': () => ({ wood: whole(S.res.wood), stone: whole(S.res.stone) }),
  'room.farm.hay': () => ({ n: whole(S.res.food) }),
  'room.farm.stall': p => ({ n: whole(p?.made) }),
  'room.garden.shelf': () => ({
    minor: POTION.potionS.cost.herbs,
    large: POTION.potionL.cost.herbs,
  }),
  'room.garden.bench': () => ({ n: whole(S.res.herbs) }),
  'room.quarry.bin': () => ({ n: whole(S.res.ore), ore: WORKS.gear.ore }),
  'room.quarry.crates': p => ({ n: whole(p?.made) }),
  'room.quarry.bench': () => ({ n: JOB.quarry.steady }),
  'room.smithy.fire': p => ({ n: whole(p?.made) }),
  'room.smithy.bin': () => WORKS.gear,
  'room.apoth.shelf': () => ({ n: potionsAll() }),
  'room.apoth.desk': () => POTION.potionS.cost,
  'room.watch.bows': () => ({ each: WORKS.towerPosts, n: gSlots() }),
  'room.watch.brazier': () => ({ n: pct(1 - dmul()) }),
  'room.memorial.bench': () =>
    who(
      allC().filter(c => c.grief),
      'room.memorial.bench.none',
    ),
  'room.tower.circle': () => ({ n: pct(TOWER.spellPow) }),
  'room.lodge.fire': () => who(atSpot('lodge'), 'room.lodge.fire.none'),
  'room.lodge.couch': () => {
    const rooms = S.lodge?.rooms || [];
    return { n: rooms.filter(Boolean).length, max: rooms.length };
  },
  'room.lodge.rooms': () => ({ n: INN.night }),
  'room.guard.armor': () => ({ n: S.def?.guards.length || 0, max: gSlots() }),
  'room.guard.rack': () => ({ n: pct(BREAK.guard) }),
  'room.guard.table': () =>
    S.clearedAt ? { left: left(), level: S.unlocked } : 'room.guard.table.none',
};
/**
 * What piece q in room key says, or '' (then it has a button instead: propUse in
 * js/interiorroom.js). key: a plot's number, 'lodge' or 'guard'.
 * @param {any} q @param {number | string} key
 */
export function roomSay(q, key) {
  /** @type {Record<string, any> | string | undefined} */
  let facts;
  if (q.decor)
    // (Wishes not chosen yet are left alone: choosing them throws the dice.)
    facts = who(
      allC().filter(c => c.wish && wishes(c).some(w => w.k === key && w.f === q.decor.f)),
      'room.own.none',
    );
  else if (q.say) facts = FACTS[q.say]?.(typeof key === 'number' ? S.plots[key] : null);
  else return '';
  if (typeof facts === 'string') return t(facts);
  return t(q.decor ? 'room.own' : q.say, facts);
}
