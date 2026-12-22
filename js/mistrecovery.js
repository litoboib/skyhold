// Save the current encounter in the same atomic write as town resources. Targets,
// threat tables and spells point to live actors, so preserve shared references.
import { t } from './text.js';
import { on } from './hooks.js';
import { S, save } from './core.js';
import { R, resumeMist } from './raid.js';

const transient = new Set(['raf', 'last', 'dk', 'vp', 'fxLast', 'info', 'pv', 'fx', 'txt']);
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
  fallen = 0;
on('save:prepare', () => {
  if (!R?.mist) return;
  if (R.over) {
    delete S.mistRun;
    return;
  }
  S.mistRun = encode(R);
  last = R.t;
  fallen = R.units.filter(u => u.dead).length;
});
on('mist:step', () => {
  if (R.over) return;
  if (R.t - last >= 2 || R.units.filter(u => u.dead).length !== fallen) save();
});
export function recoverMist() {
  if (!S.mistRun) return;
  const run = decode(S.mistRun);
  for (const u of run.units) {
    const c = S.champs.find(c => c.name === u.name);
    if (!c) throw new Error('Missing expedition champion');
    u.c = c;
  }
  Object.assign(run, {
    fx: [],
    txt: [],
    speed: 0,
    msg: t('raid.mist.recovered'),
    msgT: 4,
  });
  last = run.t;
  fallen = run.units.filter(u => u.dead).length;
  resumeMist(run);
}
