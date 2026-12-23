// Save the trip into the Mist (js/trip.js) in the same atomic write as town resources. Targets,
// threat tables and spells point to live actors, so preserve shared references.
import { on } from './hooks.js';
import { TRIP } from './dungeons.js';
import { S, allC, save } from './core.js';
import { trip, tripResume } from './trip.js';
import { giveCrystals } from './mist.js';
import { lieDown } from './burial.js';

const transient = new Set('raf last dk vp fxLast info pv fx txt press aimed sel'.split(' '));
function encode(r) {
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
function decode(data) {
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
let last = 0,
  fought = false;
on('save:prepare', () => {
  const r = trip();
  if (!r) return void delete S.mistRun;
  S.mistRun = encode(r);
  last = r.t;
});
// Every couple of seconds in a fight, and as one begins, so closing the game takes back little of
// it; a death is saved at once (buryFallen in js/trip.js). A calm party is saved less often.
on('mist:step', () => {
  const r = trip();
  if (!r) return;
  const fight = r.gobs.some(g => g.aggro && !g.dead);
  if ((fight && !fought) || r.t - last >= (fight ? TRIP.save.fight : TRIP.save.calm)) save();
  fought = fight;
});
// A trip that set out before trips lasted days had 90 or 180 seconds, and 24 hours in every 90.
// It finishes on that clock and by those rules: its own recall, its hunters every 14 seconds, a
// nap of 4. Nobody is hungry by its end, and nobody has to rest afterwards.
function shortTrip(run) {
  const m = run.mist;
  Object.assign(m, { short: true, hour: 90 / 24, meal: 25, nap: 4 });
  m.duration ||= 90;
  m.log = [];
  delete m.hunger;
}
// The trip in the save, if there is one, carries on where it stood; nothing is paid for twice.
export function recoverMist() {
  if (!S.mistRun) return void delete S.trip;
  const run = decode(S.mistRun);
  if (!run.mist.hour) shortTrip(run);
  // One that set out before trips found herbs and ore.
  run.mist.herbs ??= 0;
  run.mist.ore ??= 0;
  // A trip from before crystals were the only money: what it had gathered does not carry over, as
  // the town's own did not (SAVE_STEPS in js/core.js), and the monsters left carry today's.
  if (!run.mist.carry) {
    run.mist.crystals = 0;
    giveCrystals(run);
  }
  for (const u of run.units) {
    // The dead keep the copy in the trip: they are gone from the town.
    const c = allC().find(c => c.name === u.name);
    if (c) u.c = c;
    // Buried since that save (js/deathnote.js): the party goes on without them.
    else if (!u.dead) lieDown(u);
  }
  Object.assign(run, { fx: [], txt: [], sel: null });
  last = run.t;
  tripResume(run);
}
