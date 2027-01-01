// Every death passes through here: in a battle, defending the town, on a trip into the Mist (by a
// monster or by hunger) and in the promotion rite. In a Hardcore town the fallen never return.
// This is also the one gate where a Normal town (js/mode.js) differs: bury() sends whoever fell
// there to their bed instead (js/hurt.js), and gives only those who are truly dead.
//   die(c, how)       someone dies in the town itself (the promotion rite)
//   fellInBattle(r)   someone has fallen in a battle that is still going on: saved at once
//   bury(dead, how)   the burial itself, for the ends of battles and trips
//   buryLeft(), buryLater()   as the game opens: whoever is known to have fallen but is alive in
//                     the saved town (a battle the app was closed in, a save that was refused)
// Whoever calls die() or bury() saves the town afterwards.
import { t } from './text.js';
import { ROLE } from './champions.js';
import { S, allC, rand, rnd, save, shuffle } from './core.js';
import { laterNotes, named, noteDeath, readNotes } from './deathnote.js';
import { recordLoss } from './hold.js';
import { carryHome } from './hurt.js';
import { stashAdd } from './inventory.js';
import { hardened, isNormal } from './mode.js';
import { R } from './raid.js';
import { griefFor, relV } from './relationships.js';
import { trip } from './trip.js';

/**
 * Who champion c was, for the memorial: what the town forgets once they are gone from it.
 * @param {Champion} c @returns {Remembered}
 */
function remembered(c) {
  const bonds = allC()
      .filter(o => o.name !== c.name)
      .map(o => ({ n: o.name, v: relV(c.name, o.name) }))
      .sort((a, b) => b.v - a.v),
    names = (/** @type {typeof bonds} */ l) => (l.length ? l.slice(0, 4).map(b => b.n) : undefined);
  const { id, role, star, pers, hero, legend, el, model, skin, look, memories } = c;
  return {
    ...{ id, role, star, pers, hero, legend, el, model, skin, look, memories },
    partner: c.life?.partner,
    married: c.life?.married,
    friends: names(bonds.filter(b => b.v >= 30)),
    rivals: names(bonds.filter(b => b.v <= -30).reverse()),
  };
}

/**
 * The dead leave the party, the reserve and the trip, their names join the fallen with who they
 * were, and the town mourns them (recordLoss). Gives those who were still living and are now dead:
 * nobody is buried twice, and in a Normal town nobody is: they wake at the inn, hurt. how: the same
 * for all of them, or a function of each; of someone who fell in a battle it is known since then (S.slain).
 * @param {Champion[]} dead @param {Death | ((c: Champion) => Death)} how @returns {Champion[]}
 */
export function bury(dead, how) {
  // (A battle hands over copies: the town's own champions are the ones to bury.)
  const living = new Map(allC().map(c => [c.name, c])),
    down = dead.filter(c => living.has(c.name)),
    names = down.map(c => c.name),
    stays = (/** @type {string} */ n) => !names.includes(n),
    hows = (/** @type {Champion} */ c) => (typeof how === 'function' ? how(c) : how),
    note = (/** @type {Champion} */ c) => S.slain?.find(s => s.n === c.name);
  if (!down.length) return down;
  // (Of someone who fell in a battle it is known since then whether they live.)
  const lives = (/** @type {Champion} */ c) => {
      const s = note(c);
      return s ? !!s.soft : isNormal();
    },
    hurt = down.filter(lives),
    now = down.filter(c => !hurt.includes(c));
  if (hurt.length)
    carryHome(
      hurt.map(c => ({
        c: /** @type {Champion} */ (living.get(c.name)),
        at: note(c)?.at || hows(c).at,
      })),
    );
  const graves = now.map(c => {
    const own = /** @type {Champion} */ (living.get(c.name)),
      { n, ...slain } = note(c) || { n: '' },
      fell = { at: S.wt, ...hows(c), ...slain };
    noteDeath(own, fell, !!n);
    return { n: c.name, r: c.cls || ROLE[c.role], ...fell, who: remembered(own) };
  });
  if (now.length) {
    const gone = now.map(c => c.name);
    S.fallen = (S.fallen || []).concat(graves);
    S.champs = S.champs.filter(c => !gone.includes(c.name));
    S.bench = (S.bench || []).filter(c => !gone.includes(c.name));
  }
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
  const got = shuffle(all).slice(0, 1 + rnd(all.length));
  for (const it of got) if (it.saga) it.saga.heir = c.name;
  got.forEach(stashAdd);
  return got;
}

/** What is found of the gear of these who fell far away, in words. @param {Champion[]} fell */
export function gearFoundLine(fell) {
  const rec = [];
  let had = false;
  for (const d of fell) {
    const n = worn(d).length;
    if (!n) continue;
    had = true;
    const got = gearFound(d).length;
    if (got)
      rec.push(
        got === n && n > 1
          ? t('raid.allGear', { name: d.name })
          : t(n > 1 ? 'raid.someItems' : 'raid.someItem', { got, name: d.name, n }),
      );
  }
  if (rec.length) return t('raid.recovered', { items: rec.join(t('raid.and')) });
  return had ? t('raid.gearLost') : '';
}

/**
 * Champion c dies in the town, whatever of. Their gear goes to the stash. Gives a line for each
 * friend who mourns them. In a Normal town they are hurt instead. The caller saves. @param {Champion} c @param {Death} how
 */
export function die(c, how) {
  if (!bury([c], how).length) return [];
  gearHome(c);
  return griefFor(c.name, 1);
}

// Fights in Stonebridge itself.
const atHome = (/** @type {any} */ r) => r.mode === 'defense' || r.mode === 'street';
/** How champion u of battle or trip r fell. @param {any} r @param {any} [u] @returns {Death} */
export const fellHow = (r, u) => ({
  L: r.mist ? 1 : r.LS,
  ...(atHome(r) ? { town: 1 } : {}),
  by: atHome(r) ? 'defence' : !r.mist ? 'fight' : u?.hunger <= 0 ? 'hunger' : 'trip',
  foe: u?.foe,
  zone: r.mist?.region,
  with: r.units.filter((/** @type {any} */ o) => o !== u).map((/** @type {any} */ o) => o.name),
  at: S.wt,
});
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
    // (A death note is for the dead alone: whoever wakes hurt is only in the save.)
    const soft = isNormal() ? { soft: 1 } : {};
    if (!soft.soft) noteDeath(u.c, fellHow(r, u));
    S.slain = (S.slain || []).concat({ n: u.c.name, ...fellHow(r, u), ...soft });
  }
  save();
}

// ---------- as the game opens ----------
/** Champion u of a battle or a trip was buried elsewhere: they lie down in it too. */
export function lieDown(/** @type {any} */ u) {
  u.hp = 0;
  u.dead = u.buried = u.told = true;
}
// Those known to have fallen are buried now, together, as at the end of the battle they fell in.
// The rest of that battle never happened. (What someone on a trip wore may still be found at its
// end.) Gives their names.
function buryNow(/** @type {[Champion | null | undefined, Death][]} */ list) {
  /** @type {Map<Champion, Death>} */
  const hows = new Map();
  for (const [c, how] of list) if (c && !hows.has(c)) hows.set(c, how);
  const away = new Set(S.trip?.team);
  const dead = bury([...hows.keys()], c => /** @type {Death} */ (hows.get(c)));
  for (const [c, how] of hows) {
    for (const r of new Set([R, trip()]))
      for (const u of r?.units || []) if (u.c && u.name === c.name && !u.dead) lieDown(u);
    if (!dead.includes(c)) continue; // (hurt: what they wore is still theirs)
    // (Level 0 is the town itself.)
    if (!how.L || how.by === 'defence' || how.by === 'rite') gearHome(c);
    else if (!away.has(c.name)) gearFound(c);
  }
  for (const c of dead) griefFor(c.name, 1);
  if (hows.size) save();
  return [...hows.keys()].map(c => c.name);
}
// A note about this town is only ever written in a Hardcore one: a Normal copy of it is an older one.
function heed(/** @type {import('./deathnote.js').DeathNote[]} */ notes) {
  if (isNormal() && notes.some(d => d.t === S.id)) {
    hardened();
    save();
  }
  return notes;
}
/**
 * The town as it was loaded: whoever fell in a battle that was cut short, or is named in a death
 * note beside the save, is buried (or hurt, in a Normal town). Gives their names.
 */
export function buryLeft() {
  const notes = heed(readNotes()),
    dead = notes.map(d => named(d)?.name),
    // (An older copy, from when the town was Normal, may only know that they were hurt.)
    slain = (S.slain = (S.slain || []).filter(s => !(s.soft && dead.includes(s.n)))),
    names = buryNow([
      ...slain.map(
        ({ n, ...how }) => /** @type {[any, Death]} */ ([allC().find(c => c.name === n), how]),
      ),
      ...notes.map(d => /** @type {[any, Death]} */ ([named(d), d.how])),
    ]);
  delete S.slain;
  return names;
}
/** The same for the notes in the second place, which answers a moment later. */
export const buryLater = async () => buryNow(heed(await laterNotes()).map(d => [named(d), d.how]));
