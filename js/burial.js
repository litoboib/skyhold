// Every death passes through here: in a battle, defending the town, on a trip into the Mist (by a
// monster or by hunger) and in the promotion rite. The fallen never return.
//   die(c, how)       someone dies in the town itself (the promotion rite; later, the tax)
//   fellInBattle(r)   someone has fallen in a battle that is still going on: saved at once
//   bury(dead, how)   the burial itself, for the ends of battles and trips
//   buryLeft(), buryLater()   as the game opens: whoever is known to have fallen but is alive in
//                     the saved town (a battle the app was closed in, a save that was refused)
// Whoever calls die() or bury() saves the town afterwards.
import { ROLE } from './champions.js';
import { S, allC, rand, rnd, save } from './core.js';
import { laterNotes, named, noteDeath, readNotes } from './deathnote.js';
import { recordLoss } from './hold.js';
import { stashAdd } from './inventory.js';
import { R } from './raid.js';
import { griefFor } from './relationships.js';
import { trip } from './trip.js';

/** @typedef {import('./deathnote.js').Death} Death */

const isSlain = (/** @type {string} */ n) => !!S.slain?.some(s => s.n === n);

/**
 * The dead leave the party, the reserve and the trip, their names join the fallen, and the town
 * remembers them (recordLoss). Gives those who were still living: nobody is buried twice.
 * @param {Champion[]} dead @param {Death} how @returns {Champion[]}
 */
export function bury(dead, how) {
  // (A battle hands over copies: the town's own champions are the ones to bury.)
  const living = new Map(allC().map(c => [c.name, c])),
    now = dead.filter(c => living.has(c.name)),
    names = now.map(c => c.name),
    stays = (/** @type {string} */ n) => !names.includes(n);
  if (!now.length) return now;
  for (const n of names) noteDeath(/** @type {Champion} */ (living.get(n)), how, !isSlain(n));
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

/** How the dead of battle r fell. @param {any} r @returns {Death} */
export const fellHow = r =>
  r.mode === 'defense' ? { L: r.LS, town: 1, by: 'defence' } : { L: r.LS, by: 'fight' };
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
    noteDeath(u.c, fellHow(r));
    S.slain = (S.slain || []).concat({ n: u.c.name, ...fellHow(r) });
  }
  save();
}

// ---------- as the game opens ----------
/** Champion u of a battle or a trip was buried elsewhere: they lie down in it too. */
export function lieDown(/** @type {any} */ u) {
  u.hp = 0;
  u.dead = u.buried = u.told = true;
}
// Someone known to have fallen is buried now, as at the end of the battle they fell in. The rest
// of that battle never happened. (What someone on a trip wore may still be found at its end.)
function buryNow(/** @type {Champion} */ c, /** @type {Death} */ how) {
  const away = !!S.trip?.team.includes(c.name);
  bury([c], how);
  for (const r of new Set([R, trip()]))
    for (const u of r?.units || []) if (u.c && u.name === c.name && !u.dead) lieDown(u);
  if (['defence', 'rite', 'tax'].includes(how.by || '')) gearHome(c);
  else if (!away) gearFound(c);
  griefFor(c.name, 1);
  return c.name;
}
const buryNoted = (/** @type {import('./deathnote.js').DeathNote[]} */ notes) =>
  notes.flatMap(d => {
    const c = named(d);
    return c ? [buryNow(c, d.how)] : [];
  });
/**
 * The town as it was loaded: whoever fell in a battle that was cut short, or is named in a death
 * note beside the save, is buried. Gives their names.
 */
export function buryLeft() {
  const left = (S.slain || []).flatMap(({ n, ...how }) => {
    const c = allC().find(c => c.name === n);
    return c ? [buryNow(c, how)] : [];
  });
  delete S.slain;
  const names = left.concat(buryNoted(readNotes()));
  if (names.length) save();
  return names;
}
/** The same for the notes in the second place, which answers a moment later. */
export async function buryLater() {
  const names = buryNoted(await laterNotes());
  if (names.length) save();
  return names;
}
