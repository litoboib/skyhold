import { emit } from './hooks.js';
import { validIsland } from './savecheck.js';
import { keepDead, mendTrip, oneSkill, tripFits } from './mistpack.js';
import { handShields } from './oldtanks.js';
import { dropMana } from './oldmana.js';
import { relearn } from './relearn.js';
import { flag, newNumber, store } from './platform.js';
// The game's core, part of its rules (see docs/PORTING.md): the dice, the save and loading it,
// and resource checks. Screen state and page helpers are in js/dom.js.
// The game's dice: summons, drops, maps, fights and events roll rand(); purely visual touches
// (sparks, rain, idle animations) use Math.random, so they never change what happens.
// Repeatable randomness, for tests and bug hunting: when the page sets window.SKYHOLD_SEED
// before the game loads (tests/lib.js does with open({ seed })), rand() gives the same numbers
// every run, so the same steps give the same summons, drops and maps. Players never set it.
export let rand = Math.random;
// Which build this is: scripts/build.js fills in __BUILD__ (version, git commit, date) for the
// built file. Run from source (npm start), it is 'dev'. Shown in Settings and crash reports.
export const BUILD =
  typeof __BUILD__ !== 'undefined' ? __BUILD__ : { v: 'dev', commit: '', date: '' };
export const buildName = () =>
  BUILD.v + (BUILD.commit ? ' (' + BUILD.commit + (BUILD.date ? ', ' + BUILD.date : '') + ')' : '');
// A seeded random generator (mulberry32: small, fast and well spread): the same seed gives the
// same numbers, from 0 up to 1. Used for the dice with SKYHOLD_SEED and for fixed map layouts.
/** @param {number} seed */
export function seededRng(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
if (flag('SKYHOLD_SEED') !== undefined) {
  let a = 0;
  for (const ch of String(flag('SKYHOLD_SEED'))) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
  rand = seededRng(a);
}
/**
 * What fn makes with dice of its own, always the same for this seed; the game's dice are left as
 * they were. @template T @param {number} seed @param {() => T} fn @returns {T}
 */
export function withDice(seed, fn) {
  const own = rand;
  rand = seededRng(seed);
  try {
    return fn();
  } finally {
    rand = own;
  }
}
export const rnd = n => Math.floor(rand() * n);
export const pick = a => a[rnd(a.length)];
/**
 * Mixes a list by the dice, in place, the same way on any engine: each piece goes in among those
 * before it, its place found by halving. Not an even mix: the first of a list come out first more
 * often (a healer's Mend 31 times in 100, where even would be 22). It is what sorting by the dice
 * gave in Chrome on a page just opened, roll for roll, for lists under 16 (Node's and Safari's own
 * sorts mix in other ways). The game is balanced on it: an even mix costs a 1★ party about 5 wins
 * in 100 (docs/proposals/GODOT_MOVE.md, section 5).
 * @template T @param {T[]} list @returns {T[]}
 */
export function shuffle(list) {
  for (let i = 1; i < list.length; i++) {
    let lo = 0,
      hi = i;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (rand() < 0.5) hi = mid;
      else lo = mid + 1;
    }
    list.splice(lo, 0, list.splice(i, 1)[0]);
  }
  return list;
}
// For looks only (who walks where, idle chatter): never the game's dice, so animations running
// at a different speed cannot change what the dice roll.
export const vpick = a => a[Math.floor(Math.random() * a.length)];
// What is going on right now that is not saved: busy while a battle (or dungeon) runs. Screens
// see it as UI.busy (js/dom.js). hold: the fight waits until a death is written down
// (js/deathnote.js). closed: the game goes on in another window (js/onewindow.js).
export const RUN = { busy: false, hold: false, closed: false };
/** The save: everything the player has (its shape: types/save.d.ts). @type {Save} */
export let S;
// Replaces the whole save (a new game, or a loaded one).
export function setS(v) {
  S = v;
}
/** @returns {Save} */
export function fresh() {
  return {
    res: { wood: 0, stone: 0, food: 40, herbs: 0, ore: 0, potion: 0 },
    champs: [],
    b: { forge: 0, barracks: 0, workshop: 0 },
    gear: 0,
    unlocked: 1,
    clearedAt: 0,
    pop: 10,
    report: '',
    used: [],
    bench: [],
    stash: [],
    skins: [],
    plots: Array(8).fill(null),
    climbV: 1,
    v: SAVE_V,
  };
}
// ---------- saves ----------
// Every save carries the version of its layout (S.v). When a change to the game needs old saves
// changed too, add a step to SAVE_STEPS: step i upgrades a save from version i to i + 1, and
// loading runs every step a save has not had yet, in order. Steps only reshape data so the game
// can read it; they never give anything but what the owner decided (11 → 12), nor take (5 → 6).
const SAVE_STEPS = [
  // 0 → 1: saves from before versions. The checks in main.js bring them up to date.
  s => s,
  // 1 → 2: champions from before starter clothes are marked as having had their chance, so
  // loading an old save does not dress them for free.
  s => {
    for (const c of (s.champs || []).concat(s.bench || [])) c.sc = 1;
    return s;
  },
  // 2 → 3: parties went from 5 champions to 3. The first three stay; the rest wait in the
  // reserve (all of them, even past its usual 10).
  s => {
    const extra = (s.champs || []).splice(3);
    if (extra.length) s.bench = (s.bench || []).concat(extra);
    return s;
  },
  // 3 → 4: trips into the Mist last a week, with the party away from the town meanwhile (s.trip).
  // A trip of 90 or 180 seconds that was under way took the whole party; it finishes at its own
  // length (js/mistrecovery.js).
  s => {
    if (s.mistRun) s.trip = { team: (s.champs || []).map(c => c.name) };
    return s;
  },
  // 4 → 5: a death in a battle is saved at once (S.slain, js/burial.js). Nothing to reshape: the
  // new version is there so that an older copy of the game, which would not read it, leaves the
  // town alone.
  s => s,
  // 5 → 6: mana crystals became the only money (docs/proposals/ECONOMY.md). 2 gold become 5
  // crystals, rounded down, for the town to spend. Crystals from before do not carry over (nor
  // what a trip under way had gathered: js/mistrecovery.js) and the portal starts empty.
  // Champions' purses stay one for one. A town that had fallen, with nobody left and too little
  // gold (60) to call anyone, stays fallen: towns no longer fall, but that must not raise one.
  // Whoever fell in a battle the app was closed in (S.slain) is no longer living either.
  s => {
    const { gold } = s.res,
      dead = (s.slain || []).map(d => d.n),
      left = [...(s.champs || []), ...(s.bench || [])].some(c => !dead.includes(c.name));
    s.manaCrystals = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(gold * 2.5)));
    s.portal = { held: 0 };
    delete s.fell;
    if (s.started && !left && gold < 60) s.fell = true;
    // Gold is gone from everywhere it was kept or told of.
    delete s.res.gold;
    if (s.def?.found) delete s.def.found.gold;
    if (s.wlog) s.wlog = s.wlog.filter(e => e?.e !== '🪙');
    if (s.tripReport) s.tripReport.crystals = 0;
    // The trader's stock of the day: the market is open now (js/market.js) and starts afresh.
    if (s.journal) delete s.journal.stock;
    delete s.market;
    return s;
  },
  // 6 → 7: potions come in three sizes and are all kept in the town's store. The healing potions
  // and mana tonics of before are the Regular ones, as strong as they were; those in the stash go
  // to the store. The Apothecary brews only what is ordered and paid for (js/potions.js), so work
  // it had done ahead does not count.
  s => {
    const old = (/** @type {any} */ it) => it?.k === 'potion' || it?.k === 'tonic';
    for (const it of (s.stash || []).filter(old)) s.res[it.k] = (s.res[it.k] || 0) + (it.q ?? 1);
    if (s.stash) s.stash = s.stash.filter((/** @type {any} */ it) => !old(it));
    for (const p of s.plots || []) if (p?.k === 'apoth') delete p.prog;
    return s;
  },
  // 7 → 8: every class got skills of its own. A skill that left a champion's class becomes a new
  // one of theirs, by chance, once.
  s => relearn(s),
  // 8 → 9: enhancers and sabotagers know up to 4 skills (c.sskills). Those of before keep the one
  // they had and are given none: they learn their next with the next star they earn (js/units.js).
  s => {
    (s.champs || []).concat(s.bench || []).forEach(oneSkill);
    return s;
  },
  // 9 → 10: tanks can learn Second Wind (TANK_SKILLS). Those from before keep the skills they have,
  // and learn it with their next star. (It needs no other step: it may stand anywhere from here on.)
  s => {
    for (const c of (s.champs || []).concat(s.bench || [])) if (c.role === 'tank') c.tskills ||= [];
    return s;
  },
  // 10 → 11: a party in the Mist stops and asks (js/finds.js). Nothing to reshape: a trip under way
  // has no finds and goes to the far edge, as it did. The new version is there so that an older
  // copy of the game, which would not know the question or the strongboxes, leaves the town alone.
  s => s,
  // 11 → 12: Shield Bash needs a shield, and tanks start with one. Those from before are handed the
  // plainest, once: the owner decided it (31 December 2026), though else no step gives anything.
  s => handShields(s),
  // 12 → 13: a Guardian can choose a path (c.path, js/guardpath.js). Nothing to reshape and nothing
  // given: those from before have none, and fight as they did, until the player chooses. The new
  // version is there so that an older copy of the game, which would not read it, leaves the town alone.
  s => s,
  // 13 → 14: towns have a mode (js/mode.js). Every town that was founded lived by the rule that the
  // fallen never return, and keeps it: it is Hardcore. One not founded yet may still choose.
  s => {
    const lived = s.started || s.champs?.length || s.bench?.length || s.fallen?.length;
    if (lived) s.mode = 'hardcore';
    else {
      delete s.mode;
      // (Already at the five: back to the bells, where the mode is asked first.)
      if (s.opening?.step === 'choose') s.opening.step = 'bells';
    }
    return s;
  },
  // 14 → 15: a Mage can choose a path as well (js/pathtables.js). As with 12 → 13 nobody is given one;
  // the new version is there so that an older copy of the game leaves the town alone.
  s => s,
  // 15 → 16: there is no mana any more (the owner, 1 January 2027), nor potions for it.
  s => dropMana(s),
  // 16 → 17: a healer can choose a path as well. As with 14 → 15 nobody is given one.
  s => s,
];
export const SAVE_V = SAVE_STEPS.length;
// Set when the save cannot be used as it is: 'newer' (made by a newer version of the game, so
// this copy must not overwrite it), 'broken' (unreadable; set aside as skyhold-broken) or
// 'restored' (unreadable, and the last save that loaded well was brought back instead).
/** @type {null | 'broken' | 'restored' | 'newer'} */
export let saveProblem = null;
function upgradeSave(s) {
  for (let v = s.v || 0; v < SAVE_V; v++) s = SAVE_STEPS[v](s) || s;
  s.v = SAVE_V;
  return s;
}
// Never let a read error look like an empty slot. Keep the last observed primary
// so a stale tab can detect a change before it writes its older world back.
/** @type {string | null | undefined} */
let primary;
/** Damaged text that still needs a safe place before it can be replaced.
 * @type {string | null} */
let archivePending = null;
let loading = false;
let dirty = false;
/** @type {string | null} */
let warning = null;
function warn(reason) {
  if (warning !== reason) {
    warning = reason;
    emit('save:warning', reason);
  }
  return !reason;
}
function parseIsland(raw) {
  try {
    const s = JSON.parse(raw);
    // The next format might have no fields in common with this one.
    if (s?.v > SAVE_V) {
      saveProblem = 'newer';
      return null;
    }
    if (!validIsland(s)) return null;
    const town = upgradeSave(s);
    if (numbers(town, 'old' + sum(raw))) dirty = true;
    return town;
  } catch {
    return null;
  }
}
function fromNewer(/** @type {string} */ raw) {
  try {
    return JSON.parse(raw)?.v > SAVE_V;
  } catch {
    return false;
  }
}
function archiveDamage() {
  if (archivePending === null) return true;
  if (!store.set('skyhold-broken', archivePending)) return false;
  archivePending = null;
  return true;
}
export function load() {
  loading = true;
  saveProblem = null;
  dirty = false;
  archivePending = null;
  primary = store.read('skyhold');
  if (primary === undefined) {
    warn('read');
    return null;
  }
  const current = parseIsland(primary);
  if (saveProblem === 'newer') return null;
  const backup = store.read('skyhold-good');
  // First of all: a copy from a newer version may know of deaths this town does not, and playing
  // on, or mending the trip, would write over it: that is for the newest version to settle.
  if (current && backup && backup !== primary && fromNewer(backup)) {
    saveProblem = 'newer';
    return null;
  }
  // The town may be sound and its trip into the Mist not: then the backup is asked first too,
  // before either copy is written over.
  if (current && tripFits(current)) return current;
  if (backup === undefined) {
    primary = undefined;
    warn('read');
    return null;
  }
  if (primary === null && backup === null) return null;
  const recovered = parseIsland(backup);
  if (saveProblem === 'newer') return null;
  if (current && !(recovered && tripFits(recovered))) {
    // No copy is better: the newest town, with what can be saved of its trip.
    archivePending = primary;
    if (!archiveDamage()) warn('write');
    mendTrip(current);
    numbers(current);
    dirty = true;
    return current;
  }
  if (recovered) {
    if (current) keepDead(current, recovered);
    if (!tripFits(recovered)) mendTrip(recovered);
    numbers(recovered);
  }
  saveProblem = recovered ? 'restored' : 'broken';
  archivePending = primary ?? (recovered ? null : backup);
  if (!archiveDamage()) warn('write');
  return recovered;
}

// Once the primary is committed, an older recovery copy could resurrect a
// fallen champion. Retire it if the browser cannot replace it (e.g. quota).
function mirror(raw) {
  if (store.set('skyhold-good', raw)) return warn(null);
  if (store.read('skyhold') === raw) store.remove('skyhold-good');
  warn('backup');
}

// The town and everyone in it have a number of their own, never given twice (a name may come back):
// js/deathnote.js goes by it. A town from an older version gets them as it is read, made from its
// own saved text (from): should the start fail before they are saved, the next one gives the same,
// and a death in between is still known. Gives whether one was missing.
/** @param {Save} s @param {string} [from] */
function numbers(s, from) {
  const all = [s, ...s.champs, ...(s.bench || [])].filter(x => typeof x.id !== 'string');
  all.forEach((x, i) => (x.id = from ? from + '-' + i : newNumber()));
  return all.length > 0;
}
// Two sums of 32 bits and the length: no two towns come out the same.
function sum(/** @type {string} */ text) {
  let a = 7,
    b = 11;
  for (let i = 0; i < text.length; i++) {
    a = (Math.imul(a, 31) + text.charCodeAt(i)) | 0;
    b = Math.imul(b ^ text.charCodeAt(i), 16777619);
  }
  return [a, b, text.length].map(n => (n >>> 0).toString(36)).join('-');
}
// Whether the town in this window is the one in the storage: not when another window has saved
// since, nor while the storage or its save cannot be used.
export function ownsTown() {
  const now = store.read('skyhold');
  return (
    !RUN.closed &&
    saveProblem !== 'newer' &&
    primary !== undefined &&
    (now === undefined || now === primary)
  );
}

// This window plays no longer: what it holds is never saved again.
export function closeTown() {
  RUN.closed = true;
  warn('changed');
}

// Initialization can trigger several autosaves (production, breaks).
// Commit only after migration, catch-up and the first draw have all succeeded.
export function finishLoad() {
  loading = false;
  // A phone that keeps nothing (some private windows) says so before the town is founded.
  if (primary === null && !store.set('skyhold-try', '')) warn('none');
  store.remove('skyhold-try');
  if (dirty || saveProblem === 'restored') save();
  else if (!saveProblem && primary != null && store.get('skyhold-good') !== primary) {
    if (store.read('skyhold') !== primary) warn('changed');
    else mirror(primary);
  }
}

// The player plays on after an error stopped the start: finishLoad() never came, so nothing is
// saved (the fallen are still written down: js/deathnote.js), and they are told.
export const halfStarted = () => loading && !warn('start');

export function save() {
  if (saveProblem === 'newer') return false;
  if (RUN.closed) return warn('changed');
  if (loading) {
    dirty = true;
    return false;
  }
  if (primary === undefined) return warn('read');
  const actual = store.read('skyhold');
  if (actual === undefined) return warn('write');
  if (actual !== primary) return warn('changed');
  if (!archiveDamage()) return warn('write');
  numbers(S);
  emit('save:prepare');
  if (!validIsland(S)) return warn('invalid');
  const raw = JSON.stringify(S);
  if (raw !== primary && !store.set('skyhold', raw)) return warn(primary ? 'write' : 'none');
  const changed = raw !== primary;
  primary = raw;
  // Mirror successful saves, including deaths and deliberate resets. A failed
  // primary write must never displace the previous recovery copy.
  if (changed || store.get('skyhold-good') !== raw) mirror(raw);
  else warn(null);
  emit('save:done');
  return true;
}
export const allC = () => S.champs.concat(S.bench || []);
// Stops with an error if v is missing (null or undefined); after the call, the type checker knows
// it is there. For values that are always there when the code runs (the 3D view while it draws,
// the lodge once loaded): a missing one is a bug, and the crash screen says which.
/**
 * @param {unknown} v
 * @param {string} [what]
 * @returns {asserts v}
 */
export function have(v, what = 'a value') {
  if (v == null) throw new Error(what + ' is missing');
}
/** Whether the town has all of a price: { wood: 20, crystals: 3 }. (js/money.js pays it: spend.) */
export const afford = c =>
  Object.keys(c).every(r => (r === 'crystals' ? S.manaCrystals || 0 : S.res[r]) >= c[r]);
