// The death notes. The moment a champion falls, one short line is written down: which town, which
// champion, how and where. Each time the game opens, the notes are read, and whoever is named in
// one but alive in the saved town is buried (js/burial.js). So the fallen stay dead even when the
// save itself was refused, came too late or was replaced by an older copy.
//
// The same line goes to two places (js/platform.js): room kept free beside the save, which works
// when the storage is full, and a second storage that answers once the line is on the disk.
//
// A living champion must never die by mistake. A note counts only for the one champion with the
// same number and name in the town with the same number; numbers are never given twice. A damaged
// note is ignored. When in doubt, the champion lives.
//
// A Normal town (js/mode.js) that becomes Hardcore is written down the same way, once, in a note
// that names nobody: an older copy of it is Hardcore too. A Normal town writes no other note.
//
// A note beside the save is crossed out only once the second place has it, or has refused it, and the
// save and its backup show what it says. A save that shows it may still be replaced by an older one.
//
// While neither place has taken the note, nor the save the death, the fight waits (RUN.hold).
import { RUN, S, allC, ownsTown } from './core.js';
import { emit, on } from './hooks.js';
import { second, store } from './platform.js';

/**
 * One note: the town, the champion (number and name), when, and how they died.
 * @typedef {{ t: string, c: string, n: string, at: number, how: Death }} DeathNote
 */
const KEY = 'skyhold-deaths',
  ROOM = 4096, // letters kept free beside the save: 15 notes or more, and a few are ever open
  KEEP = 36e5; // how long a note stays in the second place at least: the save may be on its way

// ---------- one line ----------
const sum = (/** @type {string} */ s) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h.toString(36);
};
const seal = (/** @type {DeathNote} */ d) => {
  const s = JSON.stringify(d);
  return s + '#' + sum(s);
};
/** The note in a line, or null when the line is damaged. @returns {DeathNote | null} */
function unseal(/** @type {string} */ line) {
  const i = line.lastIndexOf('#'),
    s = line.slice(0, i);
  if (i < 0 || sum(s) !== line.slice(i + 1)) return null;
  try {
    const d = JSON.parse(s);
    return typeof d.t === 'string' && typeof d.c === 'string' && typeof d.n === 'string' && d.how
      ? d
      : null;
  } catch {
    return null;
  }
}

// ---------- who is meant ----------
/** The living champion of this town the note names, if there is exactly one. */
export function named(/** @type {DeathNote} */ d) {
  if (!d.t || !d.c || S.id !== d.t) return null;
  const who = allC().filter(c => c.id === d.c && c.name === d.n);
  return who.length === 1 ? who[0] : null;
}
// Whether this town, in a save, still has them among the living (or is still Normal).
function livesIn(/** @type {Save | null} */ s, /** @type {DeathNote} */ d) {
  if (!s || s.id !== d.t) return false;
  if (!d.c) return s.mode === 'normal'; // (the note that the town is Hardcore)
  return (
    [...(s.champs || []), ...(s.bench || [])].some(c => c.id === d.c) &&
    !(s.slain || []).some(x => x.n === d.n && !x.soft)
  );
}

// ---------- the first place: beside the save ----------
/** The notes not crossed out yet. @type {DeathNote[]} */
let open = [];
let known = false; // they have been read
let room = false; // the free room is there
/** The notes neither place has taken yet, with the champion alive in the save. @type {DeathNote[]} */
let unkept = [];
let told = false; // the player knows of them
/** The notes the second place has not answered about yet. @type {Set<DeathNote>} */
const sent = new Set();
const same = (/** @type {DeathNote} */ a, /** @type {DeathNote} */ b) => a.t === b.t && a.c === b.c;
const wait = () => {
  RUN.hold = unkept.length > 0;
  if (!RUN.hold && told) {
    told = false;
    emit('death:unsaved', '');
  }
};
const writeRoom = () =>
  store.set(KEY, open.length ? open.map(seal).join('\n').padEnd(ROOM) : ''.padEnd(ROOM));
/** Reads the notes beside the save, as the game opens. @returns {DeathNote[]} */
export function readNotes() {
  const text = store.get(KEY);
  known = true;
  room = (text?.length || 0) >= ROOM;
  unkept = [];
  wait();
  open = (text || '')
    .split('\n')
    .map(l => unseal(l.trimEnd()))
    .filter(d => d !== null);
  // (Closed before the second place answered, it may not have them.)
  open.forEach(keep);
  return [...open];
}
// Crossed out once the save and its backup both show the death (or have no such town any more), and
// the second place has answered: until then, at a later save.
on('save:done', () => {
  unkept = [];
  wait();
  const good = open.length ? store.read('skyhold-good') : null;
  // (The backup is the same text, or gone: anything else is an older town.)
  if (good !== null && good !== store.read('skyhold')) return;
  const left = open.filter(d => livesIn(S, d) || [...sent].some(o => same(o, d)));
  if (left.length === open.length && room) return;
  open = left;
  room = writeRoom();
});

// ---------- the second place ----------
async function keep(/** @type {DeathNote} */ d) {
  sent.add(d);
  const kept = await second.set(d.t + ' ' + d.c, seal(d));
  sent.delete(d);
  if (kept) unkept = unkept.filter(o => !same(o, d));
  else if (unkept.length) {
    told = true;
    emit('death:unsaved', unkept.map(o => o.n).join(', '));
  }
  wait();
}
/**
 * The notes in the second place, a moment after the game opened. Those that no saved copy of the
 * town needs any more are crossed out. (Not at once: a save may reach the disk minutes later.)
 * @returns {Promise<DeathNote[]>}
 */
export async function laterNotes() {
  const all = (await second.lines()).map(unseal).filter(d => d !== null);
  if (!all.length || !ownsTown()) return [];
  const copies = ['skyhold', 'skyhold-good'].map(k => {
    try {
      return JSON.parse(store.get(k) || 'null');
    } catch {
      return null;
    }
  });
  for (const d of all)
    if (Date.now() - d.at > KEEP && !named(d) && !copies.some(s => livesIn(s, d)))
      second.remove(d.t + ' ' + d.c);
  return all;
}

// ---------- writing ----------
/**
 * Champion c has died: the note is written before anything else happens. again: they have a note
 * already, and only the second place's is renewed. A window whose town is no longer the saved one
 * writes nothing. Where no town was ever saved there is nothing to go back to: the fight goes on.
 * @param {Champion} c @param {Death} how @param {boolean} [again]
 */
export function noteDeath(c, how, again = false) {
  if (!S.id || !c.id || !ownsTown()) return;
  if (!known) readNotes(); // (an error stopped the start before that: never write over them)
  // (A short line: of a whole town defending itself, two names will do.)
  const short = { ...how, with: how.with?.slice(0, 2) },
    d = { t: S.id, c: c.id, n: c.name, at: Date.now(), how: short };
  if (!again) {
    if (!open.some(o => same(o, d))) open.push(d);
    room = writeRoom();
    if (!room && store.read('skyhold') !== null) unkept.push(d);
  }
  wait();
  keep(d);
}
/**
 * This town is Hardcore from now on: written down before the save says so. (Refused by both places
 * and by the save, it never happened, and the first death says it again.)
 */
export function noteHard() {
  if (!S.id || !ownsTown()) return;
  if (!known) readNotes();
  const d = { t: S.id, c: '', n: '', at: Date.now(), how: { L: 0 } };
  open.push(d);
  room = writeRoom();
  keep(d);
}
/** The player has made room: tries the notes that were refused again. */
export function retryNotes() {
  if (!unkept.length) return;
  room = writeRoom();
  if (room) unkept = [];
  unkept.forEach(keep);
  wait();
}
