// Equipment condition belongs to the item and follows it into bags and the stash.
import { RUN } from './core.js';
import { COST } from './economy.js';
import { townPay } from './money.js';
import { durability, isCon } from './inventory.js';
import { bondMul } from './relationships.js';
import { stats } from './units.js';
export { durability };

const gear = items => items.filter(it => it && !isCon(it));
const equipped = u => gear(Object.values(u.c.eq || {}));

// A piece wears for the time it was worn on a trip, since the last mending if that is later: at
// most 20 points, however often it goes on and off. A piece put on out there notes when (on), one
// taken off what it has lost (lost), until the party is home.
function wearItem(r, it) {
  const from = Math.max(r.mist.lastRepairAt || 0, it.on || 0),
    elapsed = Math.max(0, Math.min(r.t, r.mist.duration || r.t) - from),
    loss = Math.min(20 - (it.lost || 0), Math.ceil(elapsed / 10));
  if (loss <= 0) return;
  it.durability = Math.max(0, durability(it) - loss);
  it.lost = (it.lost || 0) + loss;
}
export const wearOn = (r, it) => void (it.on = r.t);
export function wearOff(r, it) {
  wearItem(r, it);
  delete it.on;
}
/** Champion u is carried home from the trip, alive (a Normal town, js/hurt.js): what they wear is worn
 * until now, and nothing they put on at home wears with it. */
export function wearHome(r, u) {
  for (const it of equipped(u)) wearOff(r, it);
  for (const it of equipped(u)) delete it.lost;
  u.wentHome = true;
}
/** The trip is over: what the party wears is worn, and the notes about it go. */
export function wearParty(r) {
  for (const u of r.units) if (!u.wentHome) for (const it of equipped(u)) wearItem(r, it);
  const all = r.units.flatMap(u => [...Object.values(u.c.eq || {}), ...(u.c.inv || [])]);
  for (const it of all.concat(r.mist.gear || []))
    if (it) {
      delete it.on;
      delete it.lost;
    }
}

export function hasWear(r) {
  return r.units.some(u => !u.dead && equipped(u).some(it => durability(it) < 100));
}

export function repairField(r) {
  if (!hasWear(r)) return false;
  const party = r.units.map(u => u.c);
  for (const u of r.units) {
    if (u.dead) continue;
    const old = stats(u.c);
    for (const it of equipped(u)) {
      it.durability = 100;
      delete it.lost;
    }
    const next = stats(u.c);
    const bond = bondMul(u.c, party);
    // Repairing armour can raise the health ceiling, never heal a wound.
    u.max += Math.round((next.hp - old.hp) * bond);
    u.atk += (next.atk - old.atk) * bond;
    u.def += next.def - old.def;
  }
  r.mist.lastRepairAt = r.t;
  return true;
}

export function repairCost(items) {
  return COST.repair * Math.ceil(gear(items).reduce((n, it) => n + 100 - durability(it), 0) / 25);
}

export function townRepair(items) {
  const cost = repairCost(items);
  if (RUN.busy || !cost || !townPay(cost)) return false;
  for (const it of gear(items)) it.durability = 100;
  return true;
}
