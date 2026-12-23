// Equipment condition belongs to the item and follows it into bags and the stash.
import { RUN } from './core.js';
import { COST } from './economy.js';
import { townPay } from './money.js';
import { durability, eqBonus, isCon } from './inventory.js';
import { bondMul } from './relationships.js';
export { durability };

const gear = items => items.filter(it => it && !isCon(it));
const equipped = u => gear(Object.values(u.c.eq || {}));

export function wearParty(r) {
  const elapsed = Math.max(0, Math.min(r.t, r.mist.duration || r.t) - (r.mist.lastRepairAt || 0));
  const loss = Math.min(20, Math.ceil(elapsed / 10));
  if (!loss) return;
  for (const u of r.units)
    for (const it of equipped(u)) it.durability = Math.max(0, durability(it) - loss);
}

export function hasWear(r) {
  return r.units.some(u => !u.dead && equipped(u).some(it => durability(it) < 100));
}

export function repairField(r) {
  if (!hasWear(r)) return false;
  const party = r.units.map(u => u.c);
  for (const u of r.units) {
    if (u.dead) continue;
    const old = eqBonus(u.c);
    for (const it of equipped(u)) it.durability = 100;
    const next = eqBonus(u.c);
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
