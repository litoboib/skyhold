// Check the parts the game reads during startup, before migrations or promotion to backup.
// Legacy versions did not yet have a bench, plots, equipment or many of the town systems.
import { BASE, MULT, STAR } from './champions.js';
import { BLD } from './buildings.js';

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const list = (xs, valid) => Array.isArray(xs) && xs.every(valid);
const name = x => typeof x === 'string';
const item = x =>
  record(x) &&
  name(x.k) &&
  (x.saga == null ||
    (record(x.saga) && list(x.saga.bearers, name) && Number.isInteger(x.saga.victories)));
const slot = x => x == null || item(x);
const money = n => Number.isFinite(n) && n >= 0;
const level = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;

// (js/tax.js) A date, and what is left of the last day before it.
const lastDay = d =>
  record(d) &&
  Number.isFinite(d.at) &&
  ['told', 'hours'].every(k => d[k] == null || Number.isFinite(d[k]));

function champion(c) {
  return (
    record(c) &&
    name(c.name) &&
    (c.life == null ||
      (record(c.life) &&
        ['training', 'coin', 'trust'].every(k => Number.isFinite(c.life[k])) &&
        (c.life.quest == null ||
          (record(c.life.quest) && name(c.life.quest.goal) && name(c.life.quest.kind))))) &&
    (c.missedRuns == null || level(c.missedRuns, 3)) &&
    (c.restUntil == null || Number.isFinite(c.restUntil)) &&
    (c.tax == null || lastDay(c.tax)) &&
    (c.jail == null || (lastDay(c.jail) && money(c.jail.debt))) &&
    (c.memories == null ||
      (Array.isArray(c.memories) &&
        c.memories.length <= 6 &&
        list(
          c.memories,
          m =>
            record(m) &&
            (['win', 'loss'].includes(m.kind)
              ? level(m.floor, 100)
              : m.kind === 'wait' ||
                (['meal', 'grief', 'rescue', 'spar', 'feast', 'swore'].includes(m.kind) &&
                  name(m.who))) &&
            (m.who == null || name(m.who)),
        ))) &&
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
    (s.journal != null &&
      !(
        record(s.journal) &&
        Number.isFinite(s.journal.rep) &&
        record(s.journal.stock) &&
        Object.values(s.journal.stock).every(
          v =>
            record(v) &&
            Number.isInteger(v.day) &&
            Number.isInteger(v.left) &&
            v.left >= 0 &&
            v.left <= 16,
        ) &&
        list(s.journal.decor, name) &&
        list(
          s.journal.news,
          n => record(n) && name(n.line) && Number.isInteger(n.day) && Math.abs(n.day) < 100000000,
        ) &&
        list(s.journal.honors, h => record(h) && name(h.name))
      )) ||
    // (Gold was the town's money until version 5.)
    !['wood', 'stone', ...((s.v ?? 0) < 5 ? ['gold'] : [])].every(k => Number.isFinite(s.res[k])) ||
    (s.v >= 5 &&
      !(
        money(s.manaCrystals ?? 0) &&
        (s.portal == null || (record(s.portal) && money(s.portal.held)))
      )) ||
    !Object.values(s.res).every(Number.isFinite) ||
    !level(s.unlocked, 100) ||
    !list(s.champs, champion) ||
    !list(s.bench ?? [], champion) ||
    !list(s.stash ?? [], item) ||
    !list(s.plots ?? [], plot)
  )
    return false;
  const { lodge, def, exp, trip, tripReport, jailGone } = s;
  if (jailGone != null && !list(jailGone, name)) return false;
  if (trip != null && !(record(trip) && list(trip.team, name))) return false;
  if (
    tripReport != null &&
    !(
      record(tripReport) &&
      ['home', 'fallen', 'gear', 'notes'].every(k => list(tripReport[k], name))
    )
  )
    return false;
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
