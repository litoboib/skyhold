// Gear: item drops, equipping, inventory and stash. The gear tables are in js/gear.js.
// Picks a key from a table of { key: { [field]: weight } }.
import { ELS, ROLE } from './champions.js';
import {
  ARMOR_WT,
  BAG,
  BASES,
  CONSUMABLE,
  ENCHANT,
  GEAR,
  GRADE,
  QUALITY,
  SLOTS,
  STARTER_P,
  WIELD,
  WIELD_DEFAULT,
} from './gear.js';
import { S, UI, pick, rand, rnd, save } from './core.js';
import { allUnits } from './units.js';
import { draw } from './ui.js';

function pickW(tab, f, ok = _ => true) {
  const ks = Object.keys(tab).filter(k => tab[k][f] > 0 && ok(tab[k])),
    tot = ks.reduce((a, k) => a + tab[k][f], 0);
  let r = rand() * tot;
  for (const k of ks) if ((r -= tab[k][f]) < 0) return k;
  return ks[ks.length - 1];
}
// The item types (BASES) a gear kind comes as, as a table for pickW.
const basesOf = k =>
  Object.fromEntries(
    Object.entries(BASES)
      .filter(([, B]) => B.k === k)
      .map(([id, B]) => [id, { w: B.drop ?? 1 }]),
  );
// A random piece of gear for dungeon level L: a kind, then one of its types, a quality and grade.
export function newItem(L) {
  const k = pickW(GEAR, 'drop'),
    tb = basesOf(k),
    b = Object.keys(tb).length ? pickW(tb, 'w') : null,
    a = rnd(QUALITY.length),
    g = pickW(GRADE, 'w', G => L >= G.from),
    it = { k, p: 2 + L + a, n: QUALITY[a] + ' ' + (b ? BASES[b].n : GEAR[k].n) };
  if (b) it.b = b;
  if (g !== 'common') it.g = g;
  return it;
}
// Consumables (CONSUMABLE in data.js) sit in bag slots as stacks: { k, q }.
export const isCon = it => !!(it && CONSUMABLE[it.k]);
const gearOf = k => GEAR[k] || GEAR.chest;
const gradeOf = it => GRADE[(it && it.g) || 'common'] || GRADE.common;
// Grade colour and letter on an item's slot (nothing for common items), and its name with the
// grade.
export const gradeCss = it => {
  const G = !isCon(it) && it && it.g && GRADE[it.g];
  return G
    ? `${it.g === 'common' ? '' : ` data-gr="${G.n[0]}"`} title="${G.n}" style="--grc:${G.col};border:2px solid ${G.col};box-shadow:inset 0 -3px 0 ${G.col}"`
    : '';
};
export const gradeName = it =>
  (it && it.g && GRADE[it.g] ? GRADE[it.g].n + ' ' : '') + itemName(it);
// An item's type (BASES in js/gear.js), or {} for items from before item types.
/** @type {(it: any) => Partial<ItemBase>} */
const baseOf = it => (it && BASES[it.b]) || {};
export const itemIcon = it => (isCon(it) ? CONSUMABLE[it.k].e : gearOf(it.k).e);
export const itemSub = it => (isCon(it) ? '×' + it.q : '+' + it.p + (it.r ? ELS[it.r].e : ''));
const isWeapon = k => !!GEAR[k] && !!GEAR[k].grp && GEAR[k].grp !== 'shield';
// What one item adds, by its kind's stat table, its power and its grade.
export function itemStats(it) {
  const G = gearOf(it.k),
    B = baseOf(it),
    st = B.stat || G.stat,
    p = it.p * gradeOf(it).mul,
    // A hair off before ceil, so that 6 × 1/3 cannot round up to 3.
    rd = (B.rd || G.rd) === 'ceil' ? x => Math.ceil(x - 1e-9) : Math.round,
    q = {};
  for (const s in st) q[s] = rd(p * st[s]);
  return q;
}
// An item's stats as text: "+12 health · +2 defense".
const STATN = { atk: 'attack', hp: 'health', def: 'defense' };
const statTxt = it =>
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
    ELS[it.r].n +
    ' rune: ' +
    v +
    R.d +
    (isWeapon(it.k)
      ? ', +' +
        Math.round(ENCHANT.weak * 100) +
        '% damage to monsters weak to ' +
        ELS[it.r].n.toLowerCase()
      : '')
  );
}
// Battle effects of a champion's runes: extra move speed, crit chance, and weapon elements.
/** @param {Champion} c */
export function runeFx(c) {
  const o = { spd: 0, crit: 0, els: [] };
  for (const s in c.eq || {}) {
    const it = c.eq[s],
      R = it && ENCHANT.rune[it.r];
    if (!R) continue;
    if (R.stat === 'spd' || R.stat === 'crit') o[R.stat] += R.flat;
    if (isWeapon(it.k)) o.els.push(it.r);
  }
  return o;
}
export const itemName = it => (isCon(it) ? CONSUMABLE[it.k].n : it.n);
export function newConsumable() {
  return { k: pick(Object.keys(CONSUMABLE)), q: 1 };
}
// Adds up to n of consumable k to c's bag, filling stacks first. Returns how many fit.
/** @param {Champion} c */
function bagAdd(c, k, n) {
  ensureInv(c);
  let left = n;
  c.inv.forEach(it => {
    if (left && it && it.k === k && it.q < BAG.stack) {
      const t = Math.min(left, BAG.stack - it.q);
      it.q += t;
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
const bagCount = (c, k) => (c.inv || []).reduce((a, it) => a + (it && it.k === k ? it.q : 0), 0);
// Puts an item in the stash; consumables join a stack of the same kind.
export function stashAdd(it) {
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
/** @param {Champion} c */
export function ensureInv(c) {
  if (c.hap == null) c.hap = 50;
  if (!c.lv) c.lv = 1;
  if (!c.inv) c.inv = Array(10).fill(null);
  if (!c.eq) c.eq = {};
  if (!c.skin) c.skin = 'default';
  starterWeapon(c);
}
// Every champion gets one common, low-grade weapon for their class, once (c.sw marks it):
// when summoned, recruited or made, and champions from older saves with empty hands.
/** @param {Champion} c */
function starterWeapon(c) {
  if (c.sw) return;
  c.sw = 1;
  if (c.eq.main || c.inv.some(it => it && !isCon(it) && isWeapon(it.k))) return;
  const w = wieldOf(c).start,
    B = BASES[w],
    k = B ? B.k : w;
  if (GEAR[k] && canUse(c, k)) {
    c.eq.main = { k, p: STARTER_P, n: 'Worn ' + (B ? B.n : GEAR[k].n) };
    if (B) c.eq.main.b = w;
  }
}
// What a champion can wield: by class for damage dealers, by role for everyone else.
/** @param {Champion} c */
const wieldOf = c =>
  WIELD[c.role === 'damage' ? c.cls : c.role] || (c.role === 'damage' ? WIELD_DEFAULT : WIELD.tank);
// Weapons and shields fit those whose wield groups include them; armor, those trained for its
// weight; jewelry and belts, anyone. Give the item (it) to check its armor weight too.
/** @param {Champion} c */
export function canUse(c, k, it) {
  return !useWhy(c, it || { k });
}
// Why c cannot use item it, or '' if they can.
/** @param {Champion} c */
function useWhy(c, it) {
  const g = GEAR[it.k] && GEAR[it.k].grp,
    wt = baseOf(it).wt,
    W = wieldOf(c),
    who = c.cls || ROLE[c.role] || 'This champion';
  if (g && !W.g.includes(g)) return c.name + ' cannot use that.';
  if (wt && !(W.armor || []).includes(wt))
    return `${who}s cannot wear ${ARMOR_WT[wt].toLowerCase()}.`;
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
const two = it => !!it && gearOf(it.k).hands === 2;
/** @param {Champion} c */
export function eqBonus(c) {
  const q = { hp: 0, atk: 0, def: 0 };
  for (const s in c.eq || {}) {
    const it = c.eq[s];
    if (!it) continue;
    const add = itemStats(it);
    for (const t in add) q[t] = (q[t] || 0) + add[t];
  }
  for (const s in c.eq || {}) {
    const it = c.eq[s],
      R = it && ENCHANT.rune[it.r];
    if (R && R.per) q[R.stat] += Math.ceil(it.p * R.per);
  }
  return q;
}
/** @param {Champion} c */
export function equip(c, idx) {
  const it = c.inv[idx];
  if (!it) return '';
  if (isCon(it)) return 'Consumables are used in battle: tap the champion, then Bag.';
  if (useWhy(c, it)) return useWhy(c, it);
  const eq = c.eq,
    G = gearOf(it.k),
    cand = G.off && dual(c) ? [...G.slots, 'off'] : G.slots;
  let s;
  if (two(it)) {
    if (eq.off) return 'Free the off hand first.';
    s = 'main';
  } else {
    s = cand.find(x => !eq[x]) || cand[0];
    if (s === 'off' && two(eq.main)) return 'A two-handed weapon is equipped.';
  }
  c.inv[idx] = eq[s] || null;
  eq[s] = it;
  return '';
}
/** @param {Champion} c */
function unequip(c, s) {
  const it = c.eq[s];
  if (!it) return '';
  const f = c.inv.indexOf(null);
  if (f < 0) return 'Inventory is full.';
  c.inv[f] = it;
  delete c.eq[s];
  return '';
}
/** @param {Champion} c */
export function invHtml(c) {
  ensureInv(c);
  S.stash = S.stash || [];
  const it = UI.isel ? (UI.isel.src === 'inv' ? c.inv[UI.isel.i] : S.stash[UI.isel.i]) : null,
    blk = s => s === 'off' && two(c.eq.main);
  const hint = t =>
    `<p style="font-size:calc(13px*var(--ts,1));color:var(--mute);margin:6px 0 0">${t}</p>`;
  return `<h2 style="margin:14px 0 6px">Equipment</h2><div class="slots">${SLOTS.map(([s, l]) => {
    const e = c.eq[s];
    return `<button class="sl" data-q="${s}" aria-label="${l}"${e ? gradeCss(e) : ''}><b>${e ? itemIcon(e) : blk(s) ? '⛔' : '·'}</b><small>${e ? itemSub(e) : l}</small></button>`;
  }).join('')}</div>
 <h2 style="margin:14px 0 6px">Inventory (${c.inv.filter(Boolean).length}/10)</h2><div class="slots five">${c.inv.map((e, i) => `<button class="sl ${UI.isel && UI.isel.src === 'inv' && UI.isel.i === i ? 'on' : ''}" data-v="${i}"${gradeCss(e)}><b>${e ? itemIcon(e) : '·'}</b><small>${e ? itemSub(e) : ''}</small></button>`).join('')}</div>
 ${(S.res.potion || 0) > 0 ? `<button class="cta" id="pk" style="margin-top:6px">🧪 Pack a potion from town (${Math.floor(S.res.potion)} in stock)</button>` : hint(`Potions from the brewery can be packed here for battle. ${c.name} carries ${bagCount(c, 'potion')}.`)}
 <h2 style="margin:14px 0 6px">Stash (${S.stash.length})</h2>${
   S.stash.length
     ? `<div class="slots five">${S.stash
         .slice(0, 30)
         .map(
           (e, i) =>
             `<button class="sl ${UI.isel && UI.isel.src === 'st' && UI.isel.i === i ? 'on' : ''}" data-h="${i}"${gradeCss(e)}><b>${itemIcon(e)}</b><small>${itemSub(e)}</small></button>`,
         )
         .join('')}</div>`
     : hint('Empty. Dungeon wins drop gear and consumables here.')
 }
 ${
   it
     ? (isCon(it)
         ? `<div style="margin-top:8px;font-size:calc(14px*var(--ts,1))"><b>${itemIcon(it)} ${itemName(it)}</b> ×${it.q} · ${CONSUMABLE[it.k].d} Used in battle from ${c.name}’s bag.</div>`
         : `<div style="margin-top:8px;font-size:calc(14px*var(--ts,1))"><b>${itemIcon(it)} <span style="color:${gradeOf(it).col}">${it.n}</span></b> · ${gradeOf(it).n} · power +${it.p} · ${statTxt(it)}${baseOf(it).wt ? ' · ' + ARMOR_WT[baseOf(it).wt] : ''}${gearOf(it.k).d ? ' · ' + gearOf(it.k).d : ''}${baseOf(it).d ? ' · ' + baseOf(it).d : ''}${it.r ? ' · ' + runeTxt(it) : ''}${useWhy(c, it) ? ' · <b>' + useWhy(c, it) + '</b>' : ''}</div>`) +
       (UI.isel.src === 'inv'
         ? (isCon(it)
             ? it.k === 'potion'
               ? '<button class="cta" id="rt" style="margin-top:6px">Return a potion to town</button>'
               : ''
             : '<button class="cta" id="eq" style="margin-top:6px">Equip</button>') +
           '<button class="cta" id="st2" style="margin-top:6px">Send to stash</button>'
         : `<button class="cta" id="gv" style="margin-top:6px">Give to ${c.name}</button>`)
     : ''
 }
 ${UI.imsg ? hint(UI.imsg) : ''}`;
}
export function bindInv() {
  const us = allUnits();
  if (!us.length) return;
  const c = us[UI.usel].c,
    g = id => document.getElementById(id),
    U = g('units'),
    go = () => {
      save();
      draw();
    };
  U.querySelectorAll('[data-v]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.v;
        UI.isel =
          c.inv[i] && !(UI.isel && UI.isel.src === 'inv' && UI.isel.i === i)
            ? { src: 'inv', i }
            : null;
        UI.imsg = '';
        draw();
      }),
  );
  U.querySelectorAll('[data-h]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.h;
        UI.isel = UI.isel && UI.isel.src === 'st' && UI.isel.i === i ? null : { src: 'st', i };
        UI.imsg = '';
        draw();
      }),
  );
  U.querySelectorAll('[data-q]').forEach(
    b =>
      (b.onclick = () => {
        UI.imsg = unequip(c, b.dataset.q);
        UI.isel = null;
        go();
      }),
  );
  const eb = g('eq'),
    sb = g('st2'),
    gb = g('gv');
  if (eb)
    eb.onclick = () => {
      UI.imsg = equip(c, UI.isel.i);
      UI.isel = null;
      go();
    };
  if (sb)
    sb.onclick = () => {
      stashAdd(c.inv[UI.isel.i]);
      c.inv[UI.isel.i] = null;
      UI.isel = null;
      UI.imsg = '';
      go();
    };
  if (gb)
    gb.onclick = () => {
      const st = S.stash[UI.isel.i];
      if (isCon(st)) {
        const n = bagAdd(c, st.k, st.q);
        st.q -= n;
        if (st.q <= 0) S.stash.splice(UI.isel.i, 1);
        UI.imsg = n ? '' : 'Inventory is full.';
      } else {
        const f = c.inv.indexOf(null);
        if (f < 0) UI.imsg = 'Inventory is full.';
        else {
          c.inv[f] = S.stash.splice(UI.isel.i, 1)[0];
          UI.imsg = '';
        }
      }
      UI.isel = null;
      go();
    };
  const pk = g('pk'),
    rt = g('rt');
  if (pk)
    pk.onclick = () => {
      if (bagAdd(c, 'potion', 1)) {
        S.res.potion--;
        UI.imsg = '';
      } else UI.imsg = 'Inventory is full.';
      go();
    };
  if (rt)
    rt.onclick = () => {
      const it = c.inv[UI.isel.i];
      it.q--;
      S.res.potion = (S.res.potion || 0) + 1;
      if (it.q <= 0) {
        c.inv[UI.isel.i] = null;
        UI.isel = null;
      }
      UI.imsg = '';
      go();
    };
}
