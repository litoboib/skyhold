// The trip into the Mist as it lies in the save. Targets, threat tables and spells point to live
// actors, so shared references are preserved.
//
// The town and the trip in one save must belong together: js/core.js asks here before it takes a
// copy or writes over the other one.
import { dropMana } from './oldmana.js';
import { PARTY_MAX } from './champions.js';
import { relearnOne } from './relearn.js';
import { champion } from './savecheck.js';

const transient = new Set(
  'raf last dk vp fxLast info pv fx txt press aimed sel packing loot'.split(' '),
);
/** The trip r as plain data for the save. @param {any} r */
export function packTrip(r) {
  const ids = new Map();
  function pack(v) {
    if (!v || typeof v !== 'object') return v;
    if (ids.has(v)) return { ref: ids.get(v) };
    const id = ids.size;
    ids.set(v, id);
    if (v instanceof Uint8Array) return { id, bytes: Array.from(v) };
    if (v instanceof Map) return { id, pairs: [...v].map(([k, x]) => [pack(k), pack(x)]) };
    if (Array.isArray(v)) return { id, list: v.map(pack) };
    const entries = [];
    for (const k of Object.keys(v)) {
      if (v === r && transient.has(k)) continue;
      if (v[k] !== undefined && typeof v[k] !== 'function') entries.push([k, pack(v[k])]);
    }
    return { id, entries };
  }
  return pack(r);
}
/** The trip in such data. @param {any} data @returns {any} */
export function unpackTrip(data) {
  const refs = [];
  function unpack(v) {
    if (!v || typeof v !== 'object') return v;
    if ('ref' in v) return refs[v.ref];
    const obj = v.bytes ? Uint8Array.from(v.bytes) : v.pairs ? new Map() : v.list ? [] : {};
    refs[v.id] = obj;
    if (v.pairs) for (const [k, x] of v.pairs) obj.set(unpack(k), unpack(x));
    if (v.list) for (const x of v.list) obj.push(unpack(x));
    if (v.entries) for (const [k, x] of v.entries) if (k !== '__proto__') obj[k] = unpack(x);
    return obj;
  }
  return unpack(data);
}

/** An enhancer or a sabotager from before they could know several skills: they keep their one.
 * @param {Champion} c */
export function oneSkill(c) {
  if (!c.skill) return;
  c.sskills = [c.skill];
  delete c.skill;
}

// ---------- does the trip fit the town? ----------
const record = (/** @type {any} */ x) => x !== null && typeof x === 'object' && !Array.isArray(x);
/** The trip in a save, or null when it cannot carry on: missing or damaged. @param {Save} s */
function whole(s) {
  let r;
  try {
    r = unpackTrip(s.mistRun);
  } catch {
    return null;
  }
  const at = (/** @type {any} */ o) => record(o) && [o.x, o.y, o.hp].every(Number.isFinite),
    sound =
      record(r) &&
      Number.isFinite(r.t) &&
      record(r.mist) &&
      record(r.map) &&
      Array.isArray(r.gobs) &&
      r.gobs.every(at) &&
      Array.isArray(r.units) &&
      r.units.length > 0 &&
      r.units.every((/** @type {any} */ u) => at(u) && champion(u.c) && u.name === u.c.name);
  return sound ? r : null;
}
// Who is alive on the trip but nowhere in the town, neither living nor among its dead.
function lost(/** @type {Save} */ s, /** @type {any} */ r) {
  const home = s.champs.concat(s.bench || []);
  return r.units.filter(
    (/** @type {any} */ u) =>
      !u.dead &&
      !home.some(c => c.name === u.name) &&
      !(s.slain || []).some(d => d.n === u.name) &&
      // (A name may come back: the number tells who is meant, where both have one.)
      !(s.fallen || []).some(f => f.n === u.name && (!f.who?.id || !u.c.id || f.who.id === u.c.id)),
  );
}
/** Whether a save's trip, if there is one, is whole and its party is this town's. */
export function tripFits(/** @type {Save} */ s) {
  if (!s.trip && !s.mistRun) return true;
  const r = whole(s);
  if (!r || lost(s, r).length) return false;
  const out = r.units.map((/** @type {any} */ u) => u.name);
  return !s.trip || s.trip.team.every(n => out.includes(n));
}
/**
 * The same for a town with no better copy. Whoever is missing from it alone comes back as they
 * are on the trip (before the death notes are read: those still count). A trip that cannot carry
 * on is over, with nothing for it, and nobody dies of that.
 */
export function mendTrip(/** @type {Save} */ s) {
  const r = whole(s);
  if (!r) {
    delete s.trip;
    delete s.mistRun;
    return;
  }
  for (const u of lost(s, r)) {
    const c = JSON.parse(JSON.stringify(u.c));
    // (As on the trip: with the skills of when it set out, SAVE_STEPS in js/core.js.)
    const told = relearnOne(c);
    if (told.length) s.relearned = (s.relearned || []).concat(told);
    oneSkill(c);
    if (c.role === 'tank') c.tskills ||= [];
    if (s.champs.length < PARTY_MAX) s.champs.push(c);
    else s.bench = (s.bench || []).concat(c);
  }
  dropMana(s); // (theirs, if they set out with any: paid for as the town's were)
}
/**
 * An older copy of the town takes the place of one that shows deaths since: they count in it too
 * (as fallen in a battle that was cut short: buryLeft in js/burial.js).
 * @param {Save} newer @param {Save} older
 */
export function keepDead(newer, older) {
  const alive = (/** @type {Save} */ s, /** @type {string} */ n) =>
      s.champs.concat(s.bench || []).some(c => c.name === n),
    graves = (/** @type {Save} */ s, /** @type {string} */ n) =>
      (s.fallen || []).filter(f => f.n === n).length;
  // (A town from before towns had numbers was given one from its text, so each copy another.)
  if (newer.id !== older.id && !older.id?.startsWith('old-')) return;
  // (A Normal town that has become Hardcore since: js/mode.js.)
  if (older.mode === 'normal' && newer.mode !== 'normal') {
    older.mode = 'hardcore';
    older.hardened = newer.hardened;
  }
  // (And whoever is in bed since then is in this copy too.)
  for (const c of newer.champs.concat(newer.bench || [])) {
    const o = older.champs.concat(older.bench || []).find(o => o.id === c.id);
    if (!o || !c.hurtUntil || c.hurtUntil <= (o.hurtUntil || 0)) continue;
    o.hurtUntil = c.hurtUntil;
    older.champs = older.champs.filter(x => x !== o);
    older.bench = (older.bench || []).filter(x => x !== o).concat(o);
    if (older.trip) older.trip.team = older.trip.team.filter(n => n !== o.name);
  }
  const dead = (newer.slain || []).slice();
  for (const f of newer.fallen || [])
    if (!alive(newer, f.n) && graves(newer, f.n) > graves(older, f.n)) {
      const how = { ...f, L: Number.isInteger(f.L) ? f.L : 1 };
      delete how.who; // (the burial writes down anew who they were)
      dead.push(how);
    }
  for (const d of dead)
    if (alive(older, d.n) && !(older.slain || []).some(o => o.n === d.n && (d.soft || !o.soft)))
      older.slain = (older.slain || []).filter(o => o.n !== d.n).concat(d);
}
