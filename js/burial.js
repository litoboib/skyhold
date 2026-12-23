// Every death passes through here: in a battle, defending the town, on a trip into the Mist (by a
// monster or by hunger) and in the promotion rite. The fallen never return.
//   die(c, how)       someone dies in the town itself (the promotion rite; later, the tax)
//   fellInBattle(r)   someone has fallen in a battle that is still going on: saved at once
//   buryLeft()        at load: buries whoever fell in a battle the app was closed in
//   bury(dead, how)   the burial itself, for the ends of battles and trips
// Whoever calls die() or bury() saves the town afterwards. how: { L } is the dungeon level (0 in
// the town), and town: 1 marks those who fell defending it.
import { ROLE } from './champions.js';
import { S, allC, rand, rnd, save } from './core.js';
import { recordLoss } from './hold.js';
import { stashAdd } from './inventory.js';
import { griefFor } from './relationships.js';

/** @typedef {{ L: number, town?: number }} Death */

/**
 * The dead leave the party, the reserve and the trip, their names join the fallen, and the town
 * remembers them (recordLoss). Gives those who were still living: nobody is buried twice.
 * @param {Champion[]} dead @param {Death} how @returns {Champion[]}
 */
export function bury(dead, how) {
  const living = allC().map(c => c.name),
    now = dead.filter(c => living.includes(c.name)),
    names = now.map(c => c.name),
    stays = (/** @type {string} */ n) => !names.includes(n);
  if (!now.length) return now;
  S.fallen = (S.fallen || []).concat(
    now.map(c => ({ n: c.name, r: c.cls || ROLE[c.role], ...how })),
  );
  S.champs = S.champs.filter(c => stays(c.name));
  S.bench = (S.bench || []).filter(c => stays(c.name));
  if (S.trip) S.trip.team = S.trip.team.filter(stays);
  if (S.slain) S.slain = S.slain.filter(s => stays(s.n));
  if (!S.slain?.length) delete S.slain;
  now.forEach(recordLoss);
  return now;
}

/** What a champion wore and carried. @param {Champion} c @returns {Item[]} */
export const worn = c =>
  /** @type {Item[]} */ (
    Object.values(c.eq || {})
      .concat(c.inv || [])
      .filter(Boolean)
  );
/** Who fell at home left their gear there: all of it goes to the stash. @param {Champion} c */
export function gearHome(c) {
  for (const it of worn(c)) {
    if (it.saga) it.saga.heir = c.name;
    stashAdd(it);
  }
}
/** Who fell far away: one time in four, some of their gear is found. @param {Champion} c */
export function gearFound(c) {
  const all = worn(c);
  if (!all.length || rand() >= 0.25) return [];
  const got = all.sort(() => rand() - 0.5).slice(0, 1 + rnd(all.length));
  for (const it of got) if (it.saga) it.saga.heir = c.name;
  S.stash = (S.stash || []).concat(got);
  return got;
}

/**
 * Champion c dies in the town, whatever of. Their gear goes to the stash. Gives a line for each
 * friend who mourns them. The caller saves. @param {Champion} c @param {Death} how
 */
export function die(c, how) {
  if (!bury([c], how).length) return [];
  gearHome(c);
  return griefFor(c.name, 1);
}

/**
 * Whoever has just fallen in battle r, which is not over: the town is saved with their death in it
 * (S.slain) before the fight goes on. The end of the battle buries them with everything else it
 * brings; if the app is closed first, buryLeft does. (A trip buries its dead itself: js/trip.js.)
 * @param {any} r
 */
export function fellInBattle(r) {
  const now = r.units.filter((/** @type {any} */ u) => u.dead && !u.told);
  if (!now.length) return;
  for (const u of now) {
    u.told = true;
    S.slain = (S.slain || []).concat({
      n: u.c.name,
      L: r.LS,
      ...(r.mode === 'defense' ? { town: 1 } : {}),
    });
  }
  save();
}

/**
 * The town as it was loaded: whoever fell in a battle that was cut short is buried now, as at its
 * end. The rest of that battle never happened. Gives their names.
 */
export function buryLeft() {
  const names = [];
  for (const { n, ...how } of S.slain || []) {
    const c = allC().find(c => c.name === n);
    if (!c) continue;
    bury([c], how);
    if (how.town) gearHome(c);
    else gearFound(c);
    griefFor(n, 1);
    names.push(n);
  }
  if (S.slain) delete S.slain;
  if (names.length) save();
  return names;
}
