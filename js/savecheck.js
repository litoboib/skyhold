// Check the parts the game reads during startup, before migrations or promotion to backup.
// Legacy versions did not yet have a bench, plots, equipment or many of the town systems.
import { BASE, MULT, STAR } from './champions.js';
import { BLD } from './buildings.js';
import { BREW, POTION } from './gear.js';
import { MANA_POTIONS } from './oldmana.js';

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

export function champion(c) {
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
    (c.hurtUntil == null || Number.isFinite(c.hurtUntil)) &&
    (c.tax == null || lastDay(c.tax)) &&
    (c.jail == null || (record(c.jail) && Number.isFinite(c.jail.at) && money(c.jail.debt))) &&
    (c.owes == null || money(c.owes)) &&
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
    (c.path == null ||
      (record(c.path) &&
        name(c.path.id) &&
        list(c.path.slots, name) &&
        (c.path.mastery == null || name(c.path.mastery)))) &&
    ['heals', 'dskills', 'sskills', 'tskills', 'wish'].every(k => c[k] == null || list(c[k], name))
  );
}

// An order at the Apothecary (js/potions.js).
const brewing = (b, v) =>
  record(b) &&
  // (Version 16 takes mana potions out of an order: js/oldmana.js.)
  (Object.hasOwn(POTION, b.k) || (v < 16 && Object.hasOwn(MANA_POTIONS, b.k))) &&
  level(b.n, BREW.most) &&
  b.h >= 0 &&
  b.h < Infinity &&
  record(b.paid) &&
  Object.values(b.paid).every(money);
function plot(p, v) {
  return (
    p === null ||
    (record(p) &&
      Object.hasOwn(BLD, p.k) &&
      level(p.l, 10) &&
      (p.w == null || list(p.w, name)) &&
      (p.brew == null || brewing(p.brew, v)))
  );
}

export function validIsland(s) {
  if (
    !record(s) ||
    !Number.isInteger(s.v ?? 0) ||
    s.v < 0 ||
    (s.mode != null && !['normal', 'hardcore'].includes(s.mode)) ||
    !record(s.res) ||
    (s.journal != null &&
      !(
        record(s.journal) &&
        Number.isFinite(s.journal.rep) &&
        list(s.journal.decor, name) &&
        list(
          s.journal.news,
          n => record(n) && name(n.line) && Number.isInteger(n.day) && Math.abs(n.day) < 100000000,
        ) &&
        list(s.journal.honors, h => record(h) && name(h.name))
      )) ||
    (s.dayWins != null &&
      !(record(s.dayWins) && [s.dayWins.day, s.dayWins.n].every(Number.isSafeInteger))) ||
    (s.market != null &&
      !(
        record(s.market) &&
        Object.values(s.market).every(
          m => record(m) && Number.isFinite(m.at) && m.level >= 0 && m.level <= 1,
        )
      )) ||
    // (Gold was the town's money until version 6.)
    !['wood', 'stone', ...((s.v ?? 0) < 6 ? ['gold'] : [])].every(k => Number.isFinite(s.res[k])) ||
    (s.v >= 6 &&
      !(
        money(s.manaCrystals ?? 0) &&
        (s.portal == null || (record(s.portal) && money(s.portal.held)))
      )) ||
    !Object.values(s.res).every(Number.isFinite) ||
    !level(s.unlocked, 100) ||
    !list(s.champs, champion) ||
    !list(s.bench ?? [], champion) ||
    !list(s.stash ?? [], item) ||
    !list(s.plots ?? [], p => plot(p, s.v ?? 0))
  )
    return false;
  const { lodge, def, exp, trip, tripReport, slain, quarter } = s;
  if (slain != null && !list(slain, d => record(d) && name(d.n) && Number.isInteger(d.L)))
    return false;
  if (trip != null && !(record(trip) && list(trip.team, name))) return false;
  if (
    tripReport != null &&
    !(
      record(tripReport) &&
      ['home', 'fallen', 'gear', 'notes'].every(k => list(tripReport[k], name)) &&
      list(tripReport.hurt ?? [], name)
    )
  )
    return false;
  if (
    lodge != null &&
    !(level(lodge.lv, 5) && Array.isArray(lodge.rooms) && Array.isArray(lodge.chefs))
  )
    return false;
  if (
    quarter != null &&
    !(record(quarter) && list(quarter.homes, h => h === null || (record(h) && list(h.who, name))))
  )
    return false;
  if (def != null && !list(def.guards, g => record(g) && name(g.n))) return false;
  if (s.posts != null && !list(s.posts, p => record(p) && name(p.n) && name(p.at))) return false;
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
