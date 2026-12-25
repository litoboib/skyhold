// A shared expedition pack. Unit weights are game units, not kilograms.
// Capacity is fixed at departure so a death cannot delete existing loot.
import { save } from './core.js';
import { COST } from './economy.js';
import { FINDS } from './findkinds.js';
import { BASES, GEAR } from './gear.js';
import { t } from './text.js';
import { repairField, hasWear } from './wear.js';

export function itemWeight(item) {
  if (!item) return 0;
  if (item.q) return item.q;
  const armor = BASES[item.b]?.wt;
  if (armor) return armor === 'heavy' ? 3 : armor === 'medium' ? 2 : 1;
  if (GEAR[item.k]?.hands === 2) return 4;
  if (['shield', 'chest', 'weapon1h'].includes(item.k)) return 3;
  return 1;
}
/** What the party gathered weighs: a wood or a stone 1 each, herbs and ore 1 for every two. */
export const fieldWeight = m =>
  (m.wood || 0) + (m.stone || 0) + Math.ceil(((m.herbs || 0) + (m.ore || 0)) / 2);
function measure(team, m) {
  let weight = (m.rations ?? m.food) + m.kits * 2 + Number(!!m.lantern) + fieldWeight(m);
  weight += (m.boxes?.length || 0) * FINDS.box.weighs;
  for (const c of team) {
    for (const it of Object.values(c.eq || {})) weight += itemWeight(it);
    for (const it of c.inv || []) weight += itemWeight(it);
  }
  for (const it of m.gear || []) weight += itemWeight(it);
  const capacity = 8 + 26 * team.length + (m.frame ? 12 : 0);
  return {
    weight,
    capacity,
    heavy: weight > capacity * 0.75,
    free: Math.max(0, capacity - weight),
  };
}
export const previewLoad = (s, p) => measure(s.champs, p);
export const loadInfo = r =>
  measure(
    r.units.map(u => u.c),
    r.mist,
  );

/** @type {[string, number, number, number][]} */
const recipes = [
  ['kits', 3, 1, 0],
  ['mend', 1, 3, 0],
  ['torch', 2, 2, COST.torch],
  ['dropWood', 1, 0, 0],
  ['dropStone', 0, 1, 0],
];
function available(r, id, w, s, c) {
  const m = r.mist;
  if (!r.speed || r.over || m.sleepUntil || m.wood < w || m.stone < s || m.crystals < c)
    return false;
  if (id === 'dropWood' || id === 'dropStone') return true;
  if (r.gobs.some(g => g.aggro && !g.dead) || r.units.some(u => !u.dead && u.cast)) return false;
  if (id === 'mend') return hasWear(r);
  return id !== 'torch' || !m.lantern;
}
/** The most camp kits the wood and stone in the pack make (a kit weighs less than they do). */
export function kitsMost(r) {
  const [, w, s] = recipes[0];
  return Math.max(0, Math.floor(Math.min(r.mist.wood / w, r.mist.stone / s)));
}
/** What can be made; kits: how many camp kits at once, for their price together. */
export function fieldRecipes(r, kits = 1) {
  return recipes.map(([id, w, s, c]) => {
    const n = id === 'kits' ? kits : 1;
    return {
      id,
      n,
      label: t(n > 1 ? 'field.make.kitsMany' : 'field.make.' + id, { n }),
      cost: t('field.cost.' + id, { n: c, wood: w * n, stone: s * n }),
      enabled: available(r, id, w * n, s * n, c * n),
    };
  });
}
/** Makes n at once (only camp kits come in more than one): all of them, or none. */
export function craft(r, id, n = 1) {
  const row = recipes.find(a => a[0] === id),
    many = Number.isInteger(n) && (n === 1 || (n > 1 && id === 'kits'));
  if (!r?.mist || !row || !many) return t('field.unavailable');
  const [w, s, c] = row.slice(1).map(x => Number(x) * n),
    m = r.mist;
  if (!available(r, id, w, s, c)) return t('field.unavailable');
  if (id === 'mend' && !repairField(r)) return t('field.unavailable');
  m.wood -= w;
  m.stone -= s;
  m.crystals -= c;
  if (id === 'kits') m.kits += n;
  if (id === 'torch') m.lantern = true;
  save();
  return t(n > 1 ? 'field.done.kitsMany' : 'field.done.' + id, { n });
}
