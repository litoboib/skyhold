// Check the parts the game reads during startup, before migrations or promotion to backup.
// Legacy versions did not yet have a bench, plots, equipment or many of the town systems.
import { BASE, MULT, STAR } from './champions.js';
import { BLD } from './buildings.js';

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = (xs, valid) => Array.isArray(xs) && xs.every(valid);
const name = x => typeof x === 'string';
const item = x => record(x) && name(x.k);
const slot = x => x == null || item(x);
const level = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;

function champion(c) {
  return (
    record(c) &&
    name(c.name) &&
    Object.hasOwn(BASE, c.role) &&
    level(c.star, STAR.length - 1) &&
    Number.isInteger(c.tier) &&
    c.tier >= 0 &&
    c.tier < MULT.length &&
    (c.inv == null || list(c.inv, slot)) &&
    (c.eq == null || (record(c.eq) && Object.values(c.eq).every(slot))) &&
    ['heals', 'dskills', 'wish'].every(k => c[k] == null || list(c[k], name))
  );
}

function plot(p) {
  return (
    p === null ||
    (record(p) && Object.hasOwn(BLD, p.k) && level(p.l, 10) && (p.w == null || list(p.w, name)))
  );
}

export function validIsland(s) {
  if (
    !record(s) ||
    !Number.isInteger(s.v ?? 0) ||
    s.v < 0 ||
    !record(s.res) ||
    !['wood', 'stone', 'gold'].every(k => Number.isFinite(s.res[k])) ||
    !Object.values(s.res).every(Number.isFinite) ||
    !level(s.unlocked, 100) ||
    !list(s.champs, champion) ||
    !list(s.bench ?? [], champion) ||
    !list(s.stash ?? [], item) ||
    !list(s.plots ?? [], plot)
  )
    return false;
  const { lodge, def, exp } = s;
  if (
    lodge != null &&
    !(level(lodge.lv, 5) && Array.isArray(lodge.rooms) && Array.isArray(lodge.chefs))
  )
    return false;
  if (def != null && !list(def.guards, g => record(g) && name(g.n))) return false;
  if (
    exp != null &&
    !(list(exp.team, name) && name(exp.z) && Number.isFinite(exp.start) && Number.isFinite(exp.end))
  )
    return false;
  return (
    ['used', 'skins', 'firstDone', 'towns', 'fallen', 'evts', 'wlog'].every(
      k => s[k] == null || Array.isArray(s[k]),
    ) &&
    ['b', 'seen', 'rel', 'relics', 'ing', 'mats', 'decor', 'furn'].every(
      k => s[k] == null || record(s[k]),
    )
  );
}
