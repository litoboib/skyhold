import { flag, store } from './platform.js';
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
export const rnd = n => Math.floor(rand() * n);
export const pick = a => a[rnd(a.length)];
// For looks only (who walks where, idle chatter): never the game's dice, so animations running
// at a different speed cannot change what the dice roll.
export const vpick = a => a[Math.floor(Math.random() * a.length)];
// What is going on right now that is not saved: busy while a battle (or dungeon) runs. Screens
// see it as UI.busy (js/dom.js).
export const RUN = { busy: false };
/** The save: everything the player has (its shape: types/save.d.ts). @type {Save} */
export let S;
// Replaces the whole save (a new game, or a loaded one).
export function setS(v) {
  S = v;
}
/** @returns {Save} */
export function fresh() {
  return {
    res: { wood: 0, stone: 0, gold: 0, food: 40, herbs: 0, ore: 0, potion: 0 },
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
// can read it; they never give or take anything.
const SAVE_STEPS = [
  // 0 → 1: saves from before versions. The checks in main.js bring them up to date.
  s => s,
  // 1 → 2: champions from before starter clothes are marked as having had their chance, so
  // loading an old save does not dress them for free.
  s => {
    for (const c of (s.champs || []).concat(s.bench || [])) c.sc = 1;
    return s;
  },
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
// A save's text as a save, or null when it is not one.
function readSave(r) {
  try {
    const s = JSON.parse(r);
    return s && typeof s === 'object' && Array.isArray(s.champs) ? s : null;
  } catch (e) {
    return null;
  }
}
export function load() {
  const r = store.get('skyhold');
  if (!r) return null;
  let s = readSave(r);
  if (s) {
    // A copy of every save that loads well, kept out of sight. The player cannot choose to go
    // back to it: it only returns by itself, when the save is damaged.
    store.set('skyhold-good', r);
  } else {
    // Keep the unreadable save instead of overwriting it, and bring back the last good one.
    store.set('skyhold-broken', r);
    const good = store.get('skyhold-good');
    s = good && readSave(good);
    saveProblem = s ? 'restored' : 'broken';
    if (!s) return null;
  }
  if ((s.v || 0) > SAVE_V) {
    saveProblem = 'newer';
    return s;
  }
  return upgradeSave(s);
}
export function save() {
  if (saveProblem === 'newer') return;
  store.set('skyhold', JSON.stringify(S));
}
export const allC = () => S.champs.concat(S.bench || []);
export function dur(ms) {
  const m = Math.max(0, Math.round(ms / 6e4));
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
}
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
export const afford = c => Object.keys(c).every(r => S.res[r] >= c[r]);
