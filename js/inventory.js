// Gear: item drops, equipping, inventory and stash. The gear tables are in js/gear.js.
// Picks a key from a table of { key: { [field]: weight } }.
import { t } from './text.js';
import { ELS, ROLE } from './champions.js';
import {
  ARMOR_WT,
  BAG,
  BASES,
  STARTER_CLOTHES,
  CONSUMABLE,
  ENCHANT,
  GEAR,
  GEAR_REGEN,
  GRADE,
  POTION,
  QUALITY,
  SETS,
  SET_SOME,
  STARTER_P,
  WIELD,
  WIELD_DEFAULT,
} from './gear.js';
import { S, have, rand, rnd } from './core.js';

function pickW(tab, f, ok = _ => true) {
  const ks = Object.keys(tab).filter(k => tab[k][f] > 0 && ok(tab[k])),
    tot = ks.reduce((a, k) => a + tab[k][f], 0);
  let r = rand() * tot;
  for (const k of ks) if ((r -= tab[k][f]) < 0) return k;
  return ks[ks.length - 1];
}
// The item types (BASES) a gear kind drops as, as a table for pickW. (Not those only one monster has.)
const basesOf = k =>
  Object.fromEntries(
    Object.entries(BASES)
      .filter(([, B]) => B.k === k && B.drop !== 0)
      .map(([id, B]) => [id, { w: B.drop ?? 1 }]),
  );
// A random piece of gear for dungeon level L: a kind, then one of its types, a quality and grade.
// (own: always this type, from a monster's own loot table.)
/** @param {number} L @param {string} [own] */
export function newItem(L, own) {
  const k = own ? BASES[own].k : pickW(GEAR, 'drop'),
    tb = basesOf(k),
    b = own || (Object.keys(tb).length ? pickW(tb, 'w') : null),
    a = rnd(QUALITY.length),
    g = pickW(GRADE, 'w', G => L >= G.from),
    it = { k, p: 2 + L + a, n: QUALITY[a] + ' ' + (b ? BASES[b].n : GEAR[k].n) };
  if (b) it.b = b;
  if (g !== 'common') it.g = g;
  return it;
}
// Consumables (CONSUMABLE in gear.js) sit in bag slots as stacks: { k, q }.
export const isCon = it => !!(it && CONSUMABLE[it.k]);
export const gearOf = k => GEAR[k] || GEAR.chest;
export const gradeOf = it => GRADE[(it && it.g) || 'common'] || GRADE.common;
export const gradeName = it =>
  (it && it.g && GRADE[it.g] ? GRADE[it.g].n + ' ' : '') + itemName(it);
// An item's type (BASES in js/gear.js), or {} for items from before item types.
/** @type {(it: any) => Partial<ItemBase>} */
export const baseOf = it => (it && BASES[it.b]) || {};
export const itemIcon = it => (isCon(it) ? CONSUMABLE[it.k].e : gearOf(it.k).e);
export const itemSub = it => (isCon(it) ? '×' + it.q : '+' + it.p + (it.r ? ELS[it.r].e : ''));
const isWeapon = k => !!GEAR[k] && !!GEAR[k].grp && GEAR[k].grp !== 'shield';
// Items from existing saves begin at full durability.
export const durability = it =>
  Number.isFinite(it?.durability) ? Math.max(0, Math.min(100, it.durability)) : 100;
export const lowCondition = it => durability(it) < 30;
// What one item adds, by its kind's stat table, its power and its grade.
export function itemStats(it) {
  const G = gearOf(it.k),
    B = baseOf(it),
    st = B.stat || G.stat,
    p = it.p * gradeOf(it).mul,
    // A hair off before ceil, so that 6 × 1/3 cannot round up to 3.
    rd = (B.rd || G.rd) === 'ceil' ? x => Math.ceil(x - 1e-9) : Math.round,
    q = {};
  for (const s in st) {
    const value = rd(p * st[s]);
    q[s] = lowCondition(it) ? value - Math.floor(value * 0.2) : value;
  }
  return q;
}
// An item's stats as text: "+12 health · +2 defense".
const STATN = {
  atk: 'attack',
  hp: 'health',
  def: 'defense',
  regen: t('inv.regen', { s: GEAR_REGEN.every }),
};
export const statTxt = it =>
  Object.entries(itemStats(it))
    .filter(([, v]) => v)
    .map(([s, v]) => '+' + v + ' ' + STATN[s])
    .join(' · ');
// What a rune adds to one piece of gear, as text.
export function runeTxt(it) {
  const R = ENCHANT.rune[it.r];
  if (!R) return '';
  const v = R.flat ? '+' + Math.round(R.flat * 100) + '% ' : '+' + Math.ceil(it.p * R.per) + ' ';
  return (
    ELS[it.r].e +
    ' ' +
    t('inv.rune', { el: ELS[it.r].n, does: v + R.d }) +
    (isWeapon(it.k)
      ? t('inv.runeWeak', { n: Math.round(ENCHANT.weak * 100), el: ELS[it.r].n.toLowerCase() })
      : '')
  );
}
// Battle effects of a champion's runes: extra move speed, crit chance, and weapon elements.
/** @param {Champion} c */
export function runeFx(c) {
  const o = { spd: 0, crit: 0, els: /** @type {string[]} */ ([]) },
    eq = c.eq || {};
  for (const s in eq) {
    const it = eq[s],
      R = it && ENCHANT.rune[it.r];
    if (!R) continue;
    if (R.stat === 'spd' || R.stat === 'crit') o[R.stat] += R.flat;
    if (isWeapon(it.k) && it.r) o.els.push(it.r);
  }
  return o;
}
export const itemName = it => (isCon(it) ? CONSUMABLE[it.k].n : it.n);
/** Something found for the bag, or null: a quarter of such finds is nothing (BAG.none). */
export function newConsumable() {
  const k = pickW({ ...CONSUMABLE, none: { find: BAG.none } }, 'find');
  return k === 'none' ? null : { k, q: 1 };
}
// Adds up to n of consumable k to c's bag, filling stacks first. Returns how many fit.
/** @param {Champion} c */
export function bagAdd(c, k, n) {
  ensureInv(c);
  let left = n;
  c.inv.forEach(it => {
    // A stack of consumable k (consumables always carry a count, q).
    if (left && it && it.k === k && (it.q ?? 0) < BAG.stack) {
      const t = Math.min(left, BAG.stack - (it.q ?? 0));
      it.q = (it.q ?? 0) + t;
      left -= t;
    }
  });
  for (let i = 0; i < c.inv.length && left; i++)
    if (!c.inv[i]) {
      const t = Math.min(left, BAG.stack);
      c.inv[i] = { k, q: t };
      left -= t;
    }
  return n - left;
}
export const bagCount = (c, k) =>
  (c.inv || []).reduce((a, it) => a + (it && it.k === k ? it.q : 0), 0);
// Puts an item in the stash; consumables join a stack of the same kind. Potions go to the town's
// own store instead, with those the Apothecary brews (S.res, by kind).
export function stashAdd(it) {
  if (POTION[it.k]) {
    S.res[it.k] = (S.res[it.k] || 0) + (it.q ?? 1);
    return;
  }
  S.stash = S.stash || [];
  const same = isCon(it) && S.stash.find(x => x.k === it.k);
  if (same) same.q += it.q;
  else S.stash.push(it);
}
// Dungeon loot for level L, into the stash. Returns the items.
export function drop(L) {
  S.stash = S.stash || [];
  const n = L >= 20 ? 2 : 1,
    got = [];
  for (let i = 0; i < n; i++) got.push(newItem(L));
  S.stash.push(...got);
  return got;
}
// Fills in what a champion's sheet needs (bag, equipment, level, ...), once; afterwards the type
// checker knows c has a bag and equipment.
/**
 * @param {Champion} c
 * @returns {asserts c is Champion & { inv: (Item | null)[], eq: Equipped }}
 */
export function ensureInv(c) {
  if (c.hap == null) c.hap = 50;
  if (!c.lv) c.lv = 1;
  if (!c.inv) c.inv = Array(10).fill(null);
  if (!c.eq) c.eq = {};
  if (!c.skin) c.skin = 'default';
  starterWeapon(c);
  starterClothes(c);
}
// Every new champion is summoned wearing basic clothes, once (c.sc marks it; champions from
// saves made before the clothes have it set by a save step, so they get none).
/** @param {Champion} c */
function starterClothes(c) {
  if (c.sc) return;
  c.sc = 1;
  have(c.eq);
  for (const [slot, b] of STARTER_CLOTHES) {
    const B = BASES[b];
    if (!c.eq[slot]) c.eq[slot] = { k: B.k, p: STARTER_P, n: B.n, b };
  }
}
// Every champion gets one common, low-grade weapon for their class (a tank a shield too), once (c.sw marks it):
// when summoned, recruited or made, and champions from older saves with empty hands.
/** @param {Champion} c */
function starterWeapon(c) {
  if (c.sw) return;
  c.sw = 1;
  have(c.eq); // ensureInv sets these up just before
  have(c.inv);
  if (c.eq.main || c.inv.some(it => it && !isCon(it) && isWeapon(it.k))) return;
  const { start, startOff } = wieldOf(c);
  c.eq.main = worn(c, start) || c.eq.main;
  // (The newly summoned only, who have no clothes yet: tanks of a kept town were handed theirs, once,
  // by js/oldtanks.js.)
  if (startOff && !c.sc && !c.eq.off) c.eq.off = worn(c, startOff);
}
/** @param {Champion} c @param {string} w an item type (BASES) or a gear kind */
function worn(c, w) {
  const B = BASES[w],
    k = B ? B.k : w;
  if (!GEAR[k] || !canUse(c, k)) return undefined;
  /** @type {Item} */
  const it = { k, p: STARTER_P, n: t('inv.starter', { item: B ? B.n : GEAR[k].n }) };
  if (B) it.b = w;
  return it;
}
// What a champion can wield: by class for damage dealers, by role for everyone else.
/** @param {Champion} c */
const wieldOf = c =>
  WIELD[c.role === 'damage' ? c.cls || '' : c.role] ||
  (c.role === 'damage' ? WIELD_DEFAULT : WIELD.tank);
/** Whether W's weapons (WIELD) take in item it. One from before item types is judged by its kind. */
/** @param {Wield} W @param {{ k: string, b?: string }} it */
const holds = (W, it) =>
  W.w.some(w => w === it.b || w === it.k || (!it.b && !!BASES[w] && BASES[w].k === it.k));
/** Who can use weapon or shield it: their classes and roles by name; [] for gear anyone may try. */
export const usersOf = (/** @type {{ k: string, b?: string }} */ it) =>
  GEAR[it.k]?.grp
    ? Object.keys(WIELD)
        .filter(id => holds(WIELD[id], it))
        .map(id => ROLE[id] || id)
    : [];
// Weapons and shields fit those whose list has them; armor, those trained for its
// weight; jewelry and belts, anyone. Give the item (it) to check its armor weight too.
/**
 * @param {Champion} c
 * @param {string} k
 * @param {Item} [it]
 */
export function canUse(c, k, it) {
  return !useWhy(c, it || { k });
}
// Why c cannot use item it, or '' if they can.
/** @param {Champion} c */
export function useWhy(c, it) {
  const g = GEAR[it.k] && GEAR[it.k].grp,
    wt = baseOf(it).wt,
    W = wieldOf(c),
    who = c.cls || ROLE[c.role] || t('inv.someone');
  if (g && !holds(W, it)) return t('inv.cannotUse', { name: c.name });
  if (wt && !(W.armor || []).includes(wt))
    return t('inv.cannotWear', { who, wt: ARMOR_WT[wt].toLowerCase() });
  return '';
}
// The ranged weapon profile an Archer fights with (a plain bow when none is equipped):
// { shots, hit, crit?, pierce?, atk, d }.
/** @param {Champion} c */
export function rangedOf(c) {
  if (c.cls !== 'Archer') return null;
  const m = c.eq && c.eq.main,
    k = m && GEAR[m.k] && GEAR[m.k].shot ? m.k : 'bow',
    G = GEAR[k];
  return { ...G.shot, atk: G.stat.atk, d: G.d };
}
/** @param {Champion} c */
const dual = c => !!wieldOf(c).dual;
export const two = it => !!it && gearOf(it.k).hands === 2;
/** @param {Champion} c */
export function eqBonus(c) {
  const q = { hp: 0, atk: 0, def: 0, regen: 0 },
    eq = c.eq || {};
  for (const s in eq) {
    const it = eq[s];
    if (!it) continue;
    const add = itemStats(it);
    // (Regeneration does not add up: only the strongest piece works, GEAR_REGEN in js/gear.js.)
    const { regen = 0, ...more } = add;
    q.regen = Math.max(q.regen, regen);
    for (const t in more) q[t] = (q[t] || 0) + more[t];
  }
  for (const s in eq) {
    const it = eq[s],
      R = it && ENCHANT.rune[it.r];
    if (R && R.per) q[R.stat] += Math.ceil(it.p * R.per);
  }
  return q;
}
// ---------- Sets (SETS in js/gear.js) ----------
/** The set item it belongs to, and how many of its pieces champion c wears; null for other gear. */
export function setOf(/** @type {any} */ it, /** @type {Champion | undefined} */ c) {
  const set = Object.values(SETS).find(s => s.pieces.includes(it?.b));
  if (!set) return null;
  const worn = new Set(Object.values(c?.eq || {}).map(x => x?.b));
  return { set, on: set.pieces.filter(b => worn.has(b)).length };
}
/** What c's sets add: shares of their whole health and attack. @param {Champion} c */
export function setBonus(c) {
  const q = { hp: 0, atk: 0 };
  for (const set of Object.values(SETS)) {
    const on = setOf({ b: set.pieces[0] }, c)?.on || 0,
      add = on === set.pieces.length ? set.all : on >= SET_SOME ? set.some : {};
    for (const s in add) q[s] += add[s];
  }
  return q;
}
// The places it can go to. (With a two-handed weapon in the main hand, the other hand is not free.)
/** @param {Champion} c */
const placesFor = (c, it) => {
  const G = gearOf(it.k);
  return G.off && dual(c) && !two(c.eq?.main) ? [...G.slots, 'off'] : G.slots;
};
// The piece that equipping `it` would send to the bag, or null (equip() puts it in the first free
// slot, else the first).
/** @param {Champion} c @param {any} it */
export function wornFor(c, it) {
  if (!it || isCon(it) || useWhy(c, it)) return null;
  const eq = c.eq || {},
    cand = placesFor(c, it);
  return two(it) || cand.every(s => eq[s]) ? eq[two(it) ? 'main' : cand[0]] || null : null;
}
/** @param {Champion} c */
export function equip(c, idx) {
  have(c.inv);
  const it = c.inv[idx];
  if (!it) return '';
  if (isCon(it)) return t('inv.conUse');
  if (useWhy(c, it)) return useWhy(c, it);
  have(c.eq);
  const eq = c.eq,
    cand = placesFor(c, it);
  let s;
  if (two(it)) {
    if (eq.off) return t('inv.freeOff');
    s = 'main';
  } else {
    s = cand.find(x => !eq[x]) || cand[0];
    if (s === 'off' && two(eq.main)) return t('inv.twoHanded');
  }
  c.inv[idx] = eq[s] || null;
  eq[s] = it;
  return '';
}
/** @param {Champion} c */
export function unequip(c, s) {
  have(c.eq);
  const it = c.eq[s];
  if (!it) return '';
  have(c.inv);
  const f = c.inv.indexOf(null);
  if (f < 0) return t('inv.full');
  c.inv[f] = it;
  delete c.eq[s];
  return '';
}
// ---------- Moving gear (each returns what to tell the player, or '') ----------
// Puts bag slot i's item in the stash. (An empty slot has none.)
/** @param {Champion} c @param {number} i */
export function toStash(c, i) {
  have(c.inv);
  if (!c.inv[i]) return '';
  stashAdd(c.inv[i]);
  c.inv[i] = null;
  return '';
}
// Moves stash item i into c's bag (a consumable stacks as far as it fits).
/** @param {Champion} c @param {number} i */
export function fromStash(c, i) {
  have(c.inv);
  const st = S.stash[i];
  if (isCon(st)) {
    const n = bagAdd(c, st.k, st.q ?? 0);
    st.q = (st.q ?? 0) - n;
    if (st.q <= 0) S.stash.splice(i, 1);
    return n ? '' : t('inv.full');
  }
  const f = c.inv.indexOf(null);
  if (f < 0) return t('inv.full');
  c.inv[f] = S.stash.splice(i, 1)[0];
  return '';
}
