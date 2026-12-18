// Core helpers and game state: random helpers, UI state variables, save/load, resource checks.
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
if (typeof window !== 'undefined' && window.SKYHOLD_SEED !== undefined) {
  let a = 0;
  for (const ch of String(window.SKYHOLD_SEED)) a = (Math.imul(a, 31) + ch.charCodeAt(0)) | 0;
  rand = seededRng(a);
}
export const rnd = n => Math.floor(rand() * n);
export const pick = a => a[rnd(a.length)];
// For looks only (who walks where, idle chatter): never the game's dice, so animations running
// at a different speed cannot change what the dice roll.
export const vpick = a => a[Math.floor(Math.random() * a.length)];
// The 3D views' scale: world units → 3D units (one kit block is 40 world units).
export const T3S = 1 / 40;
/** The save: everything the player has (its shape: types/save.d.ts). @type {Save} */
export let S;
// Replaces the whole save (a new game, or a loaded one).
export function setS(v) {
  S = v;
}
// What the screens show right now: the open tab, what is selected, messages, and whether a
// battle is running. One object, so any file can change it.
export const UI = {
  busy: false,
  sel: 1,
  tab: 'town',
  usel: 0,
  usw: false,
  /** the Units tab shows every champion's card (else the picked one's page) */
  ugrid: true,
  /** @type {{ src: 'inv' | 'st', i: number } | null} */
  isel: null,
  /** the Inventory screen shows the picked champion's bag, or the shared stash */
  /** @type {'bag' | 'stash'} */
  dbag: 'bag',
  imsg: '',
  view: 'lobby',
  /** @type {string | number | null} */
  msel: null,
  /** @type {string | null} */
  bk: null,
  utab: 'combat',
  sf: 'all',
  /** @type {string | null} */
  scf: null,
  smsg: '',
  /** @type {string[]} */
  syF: [],
  syc: false,
  sym: '',
  /** @type {string | null} */
  lsel: null,
  lmsg: '',
  /** @type {string | number | null} */
  wk: null,
  /** @type {number | null} */
  wsel: null,
  wmsg: '',
  /** @type {number | null} */
  esel: null,
  /** @type {string | null} */
  erune: null,
  emsg: '',
  /** @type {string[]} */
  wsT: [],
  wsD: 0,
  /** @type {number | null} */
  dsel: null,
  dmsg: '',
  // The town walk was left for a panel, and closing it goes back to the streets.
  twBack: false,
  // A promotion waiting for a second tap, and the last promotion's message.
  promoArm: false,
  promoMsg: '',
  // When the player last touched the screen (the battery saver in js/town3d.js).
  gfxTouched: performance.now(),
  // Auto graphics: steps down taken this visit because frames came too slowly (js/town3d.js),
  // and whether that watching is on (off under test automation, whose drawing is slow anyway).
  gfxDown: 0,
  gfxAdapt: !navigator.webdriver,
};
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
  /** @type {string | null} */
  let r = null;
  try {
    r = localStorage.getItem('skyhold');
  } catch (e) {}
  if (!r) return null;
  let s = readSave(r);
  if (s) {
    // A copy of every save that loads well, kept out of sight. The player cannot choose to go
    // back to it: it only returns by itself, when the save is damaged.
    try {
      localStorage.setItem('skyhold-good', r);
    } catch (e) {}
  } else {
    // Keep the unreadable save instead of overwriting it, and bring back the last good one.
    try {
      localStorage.setItem('skyhold-broken', r);
    } catch (e) {}
    /** @type {string | null} */
    let good = null;
    try {
      good = localStorage.getItem('skyhold-good');
    } catch (e) {}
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
  try {
    localStorage.setItem('skyhold', JSON.stringify(S));
  } catch (e) {}
}
export const allC = () => S.champs.concat(S.bench || []);
export function dur(ms) {
  const m = Math.max(0, Math.round(ms / 6e4));
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
}
// An element the page always has (index.html, or one a screen has just drawn), by its id.
/** @param {string} id */
export const byId = id => /** @type {HTMLElement} */ (document.getElementById(id));
// The same for an element inside root that a screen has just drawn, by a CSS selector.
/**
 * @param {HTMLElement} root
 * @param {string} sel
 * @returns {HTMLElement}
 */
export function qs(root, sel) {
  return /** @type {HTMLElement} */ (root.querySelector(sel));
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
// Gives canvas cv as many pixels as it shows on screen (W x H, at pixel ratio dpr), when it does
// not have them already: a drawn canvas stays sharp on every screen.
/** @param {HTMLCanvasElement} cv @param {number} W @param {number} H @param {number} dpr */
export function fitCanvas(cv, W, H, dpr) {
  if (cv.width === Math.round(W * dpr) && cv.height === Math.round(H * dpr)) return;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
}
// A canvas's 2D drawing surface (a canvas always has one unless it already draws in 3D).
/** @param {HTMLElement} cv a canvas */
export function ctx2d(cv) {
  const g = /** @type {HTMLCanvasElement} */ (cv).getContext('2d');
  have(g, 'a 2D drawing surface');
  return g;
}
export const afford = c => Object.keys(c).every(r => S.res[r] >= c[r]);
