// The Inventory screen (the lobby's menu), a page over the whole screen: the champion stands on the
// left with jewellery on one side and armour and weapons on the other, everyone else to pick from
// above them; on the right their bag or the shared stash, with the tabs beneath. Tap a piece in a
// slot to take it off, a piece in the bag or stash to read about it and equip, give or store it.
// The rules are inventory.js's; the figure is fig3d.js's; the pictures of gear are itemart.js's.
import { t } from './text.js';
import { ARMOR_WT, CONSUMABLE, GEAR_REGEN, GRADE, SET_SOME, SLOTS } from './gear.js';
import { RI, ROLE } from './champions.js';
import { S } from './core.js';
import { durability, repairCost, townRepair } from './wear.js';
import { lowCondition } from './inventory.js';
import { UI, tapRepeats } from './dom.js';
import { allUnits } from './units.js';
import { RCOL } from './raid.js';
import { cardPic } from './unitsview.js';
import { have, save } from './core.js';
import { byId } from './dom.js';
import { emit } from './hooks.js';
import {
  baseOf,
  ensureInv,
  eqBonus,
  equip,
  fromStash,
  gradeName,
  gearOf,
  gradeOf,
  isCon,
  itemIcon,
  itemName,
  itemStats,
  itemSub,
  runeTxt,
  statTxt,
  toStash,
  two,
  unequip,
  setOf,
  useWhy,
  usersOf,
  wornFor,
} from './inventory.js';
import { figItem, figLater, figMount, figReady, figWhenReady } from './fig3d.js';
import { packOf } from './gearmodels.js';
import { askPack } from './town3dart.js';
import { flatFace } from './flatface.js';
import { heroTag } from './hero.js';
import { isAway } from './wildgate.js';
import { jailed } from './jail.js';
import { townMoney } from './money.js';
import { inMist } from './trip.js';
import { draw } from './ui.js';
import { itemPic, slotPic } from './itemart.js';
import { POTION } from './gear.js';
import {
  POTIONS,
  isPotion,
  packPotion,
  potionStock,
  potionsAll,
  potionsHeld,
  potionsMost,
  returnPotion,
} from './potions.js';
import { bagCount } from './inventory.js';
import { stats } from './units.js';
import { page } from './pages.js';

// Which slots stand on each side of the figure.
const DOLL = {
  left: ['necklace', 'ring1', 'ring2', 'brace1', 'brace2', 'belt'],
  right: ['head', 'shoulder', 'chest', 'gloves', 'pants', 'boots', 'main', 'off'],
  cells: 5, // the bag and stash grids are this many wide, filled out with empty cells
};
const label = Object.fromEntries(SLOTS);

// Both screens use absolute stash indices so a transfer always targets the visible item.
function stashView() {
  const size = 30;
  const pages = Math.ceil(S.stash.length / size);
  UI.stashPage = Math.max(0, Math.min(UI.stashPage, pages - 1));
  const start = UI.stashPage * size;
  const items = S.stash.slice(start, start + size);
  const cells = items.map((item, i) => stashBtn(item, start + i)).join('');
  const pager =
    pages <= 1
      ? ''
      : `<div class="dtabs stash-pages">
    <button data-stash-page="-1" ${start ? '' : 'disabled'}>${t('inv.prev')}</button>
    <span aria-live="polite">${UI.stashPage + 1} / ${pages}</span>
    <button data-stash-page="1" ${UI.stashPage + 1 === pages ? 'disabled' : ''}>${t('inv.next')}</button>
  </div>`;
  return { cells, pager, count: items.length };
}

export function dollHtml() {
  const us = allUnits();
  if (!us.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  if (UI.usel >= us.length) UI.usel = 0;
  const c = us[UI.usel].c;
  ensureInv(c);
  S.stash = S.stash || [];
  const stash = UI.dbag === 'stash',
    bag = c.inv || [],
    { cells, pager, count } = stash
      ? stashView()
      : { cells: bag.map(bagBtn).join(''), pager: '', count: bag.length };
  // (With a piece picked, only what can be done with it: a small screen has room for one.)
  const picked = pickedActs(c),
    idle = stash
      ? S.stash.length
        ? ''
        : `<p class="mnote">${t('inv.stashEmpty')}</p>`
      : potionBtn(c);
  return dollPage(
    us.map(y => y.c),
    UI.usel,
    dollSide({
      purse: `<span title="${t('inv.crystals')}">◆ ${Math.floor(townMoney())}</span>`,
      close: `data-db="close" aria-label="${t('inv.close')}"`,
      body: `${pager}${gridHtml(cells, count)}<div class="dact">${picked || idle + repairButton(Object.values(c.eq || {}), true)}</div>`,
      tabs: [
        {
          at: 'data-db="bag"',
          on: !stash,
          pic: slotPic('head'),
          name: t('inv.bagTab', { n: bag.filter(Boolean).length, max: bag.length }),
        },
        {
          at: 'data-db="stash"',
          on: stash,
          pic: slotPic('off'),
          name: t('inv.stashTab', { n: S.stash.length }),
        },
      ],
    }),
    pickedItem(c),
  );
}
/** The piece picked in the bag or the stash. */
const pickedItem = (/** @type {Champion} */ c) =>
  UI.isel ? (UI.isel.src === 'inv' ? c.inv || [] : S.stash)[UI.isel.i] : null;
/**
 * The right side: what they have to spend and the ✕ on top, the list and what can be done in the
 * middle, the tabs beneath.
 * @param {{ purse: string, close: string, body: string,
 *   tabs: { at: string, on: boolean, pic: string, name: string }[] }} o
 */
export const dollSide = ({ purse, close, body, tabs }) =>
  `<div class="dtop"><div class="dpurse">${purse}</div><button type="button" class="dx" ${close}>✕</button></div><div class="dbody">${body}</div><div class="dtabs" role="tablist">${tabs
    .map(
      x =>
        `<button role="tab" ${x.at} aria-selected="${x.on}" class="${x.on ? 'on' : ''}">${x.pic}<span>${x.name}</span></button>`,
    )
    .join('')}</div>`;
/** The bag's or the stash's cells, filled out to whole rows with empty ones. */
export const gridHtml = (/** @type {string} */ cells, /** @type {number} */ count) =>
  `<div class="dgrid">${cells}${'<span class="sl dz"></span>'.repeat(
    count ? (DOLL.cells - (count % DOLL.cells)) % DOLL.cells : DOLL.cells,
  )}</div>`;
/**
 * The page itself, the same in town and on a trip (js/packview.js): who to pick along the top,
 * number at of them in the middle with their gear around them, and what they carry on the right.
 * (big: the piece they look at, shown large in the champion's place.)
 * @param {Champion[]} who @param {number} at @param {string} right @param {any} [big]
 */
export function dollPage(who, at, right, big) {
  const c = who[at],
    pick = who
      .map((y, j) => {
        const fig = figLater(y),
          p = fig || flatFace(y);
        return `<button class="dp ${j === at ? 'on' : ''}" data-dp="${j}" style="--rc:${RCOL[y.role] || '#8a7458'}" aria-label="${y.name}" aria-pressed="${j === at}">${p ? `<img ${fig ? '' : 'class="flat" '}src="${p}" alt="">` : RI[y.role] || ''}</button>`;
      })
      .join(''),
    col = (/** @type {string[]} */ ks) => ks.map(s => slotBtn(c, s, label[s] || s)).join('');
  const { hp, atk, def } = stats(c),
    regen = eqBonus(c).regen;
  return `<div class="dwrap"><div class="dleft"><div class="dhead"><div class="dname"><b>${heroTag(c)}${c.name}</b><small>${t('inv.lvRole', { lv: c.lv || 1, role: c.cls || (c.sskills || []).join(', ') || ROLE[c.role] })}</small></div><div class="dpick" role="group" aria-label="${t('inv.who')}">${pick}</div></div><div class="doll"><div class="dcol">${col(DOLL.left)}</div>${big ? bigHtml(big, c) : `<div class="dfig cfig" style="--rc:${RCOL[c.role] || '#8a7458'}"><span class="cfb">${cardPic(c)}</span><div class="dstat">${t('inv.stats', { hp, atk, def })}${regen ? ' · ' + t('inv.regenStat', { n: '+' + regen, s: GEAR_REGEN.every }) : ''}</div></div>`}<div class="dcol two">${col(DOLL.right)}</div></div></div><div class="dright">${right}</div></div>`;
}
// Piece it, large, where the champion stands: its picture, until its own model takes its place.
const bigHtml = (/** @type {any} */ it, /** @type {Champion} */ c) =>
  `<div class="dfig cfig dbig" style="--rc:${isCon(it) ? '#8a7458' : gradeOf(it).col}"><span class="cfb">${itemPic(it)}</span><button type="button" class="dx" data-big="close" aria-label="${t('inv.back', { name: c.name })}">✕</button></div>`;
/**
 * Champion c's live figure on such a page, in place of the picture; or the model of the piece they
 * look at (big), if it has one: as soon as it has been downloaded.
 */
export function dollFigure(
  /** @type {HTMLElement} */ el,
  /** @type {Champion} */ c,
  /** @type {any} */ big,
) {
  const fig = /** @type {HTMLElement | null} */ (el.querySelector('.dfig'));
  if (!fig || !(big ? figItem(fig, big) : figMount(fig, c))) {
    const again = () => void (fig?.isConnected && dollFigure(el, c, big));
    if (big && packOf(big)) figReady() ? askPack(packOf(big), again) : figWhenReady(again);
    return;
  }
  fig.querySelector('.cfb')?.remove();
  if (big) fig.insertAdjacentHTML('beforeend', `<div class="dstat">${t('inv.turn')}</div>`);
}
/** @param {HTMLElement} el */
export function bindDoll(el) {
  el.querySelectorAll('[data-dp]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => {
      UI.usel = Number(e.dataset.dp);
      UI.isel = null;
      UI.imsg = '';
      draw();
    };
  });
  el.querySelectorAll('[data-db]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => {
      UI.imsg = '';
      UI.isel = null;
      if (e.dataset.db === 'close') UI.view = 'lobby';
      else UI.dbag = e.dataset.db === 'stash' ? 'stash' : 'bag';
      draw();
    };
  });
  bindInv(el);
  const shut = /** @type {HTMLElement | null} */ (el.querySelector('[data-big]'));
  if (shut)
    shut.onclick = () => {
      UI.isel = null;
      draw();
    };
  const u = allUnits()[UI.usel];
  if (u) dollFigure(el, u.c, pickedItem(u.c));
}

// ---------- Gear buttons and actions (rules in inventory.js) ----------
// Grade colour and letter on an item's slot (nothing for common items), and its name with the
// grade.
export const gradeCss = it => {
  const G = !isCon(it) && it && it.g && GRADE[it.g];
  return G
    ? `${it.g === 'common' ? '' : ` data-gr="${G.n[0]}"`} title="${G.n}" style="--grc:${G.col};border:2px solid ${G.col};box-shadow:inset 0 -3px 0 ${G.col}"`
    : '';
};
/** @param {Champion} c */
/** The set item it belongs to, what it gives and, with champion c, how many pieces they wear. */
function setTxt(/** @type {any} */ it, /** @type {Champion | undefined} */ c) {
  const s = setOf(it, c);
  if (!s) return '';
  const share = (/** @type {{ hp?: number, atk?: number }} */ add) =>
    Object.entries(add)
      .map(([k, v]) => t('inv.set.' + k, { n: Math.round(v * 100) }))
      .join(', ');
  return t(c ? 'inv.set.worn' : 'inv.set', {
    set: s.set.n,
    on: s.on,
    n: s.set.pieces.length,
    some: SET_SOME,
    a: share(s.set.some),
    b: share(s.set.all),
  });
}
// One line about item it: name, grade, power, stats and notes; with champion c, also why they
// cannot use it (if so) and, for a consumable, that it is drunk from their bag.
/** @param {any} it @param {Champion} [c] */
export function itemLine(it, c) {
  const st = 'margin-top:8px;font-size:calc(14px*var(--ts,1))';
  if (isCon(it))
    return `<div style="${st}"><b>${itemIcon(it)} ${itemName(it)}</b> ×${it.q} · ${CONSUMABLE[it.k].d}${c ? ' ' + t('inv.fromBag', { name: c.name }) : ''}</div>`;
  const why = c ? useWhy(c, it) : '',
    users = usersOf(it).join(', '),
    set = setTxt(it, c);
  return `<div style="${st}"><b>${itemIcon(it)} <span style="color:${gradeOf(it).col}">${it.n}</span></b>${it.saga ? ` · ${it.saga.title ? t('inv.legend') + ' · ' : ''}${t(it.saga.victories === 1 ? 'inv.victoryOne' : 'inv.victories', { n: it.saga.victories })} · ${it.saga.bearers.join(' → ')}${it.saga.heir ? ' · ' + t('inv.heirloom', { name: it.saga.heir }) : ''}` : ''} · ${gradeOf(it).n} · ${t('ench.power', { p: it.p })} · ${statTxt(it)}${durability(it) < 100 ? ' · ' + t('wear.condition', { n: durability(it) }) : ''}${lowCondition(it) ? ' · ' + t('wear.low') : ''}${baseOf(it).wt ? ' · ' + ARMOR_WT[baseOf(it).wt] : ''}${gearOf(it.k).d ? ' · ' + gearOf(it.k).d : ''}${baseOf(it).d && !set ? ' · ' + baseOf(it).d : ''}${set ? ' · <b>' + set + '</b>' : ''}${users ? ' · ' + t('inv.users', { who: users }) : ''}${it.r ? ' · ' + runeTxt(it) : ''}${why ? ' · <b>' + why + '</b>' : ''}</div>`;
}
// An equipment slot's button (tap to take the piece off).
export function slotBtn(
  /** @type {Champion} */ c,
  /** @type {string} */ s,
  /** @type {string} */ l,
) {
  const eq = c.eq || {},
    e = eq[s],
    blk = s === 'off' && two(eq.main);
  return `<button class="sl${e ? '' : blk ? ' held' : ' bare'}" data-q="${s}" aria-label="${blk ? t('inv.twoHanded') : l}"${e ? gradeCss(e) : ''}><b>${e ? itemPic(e) : blk ? itemPic(eq.main) : slotPic(s)}</b><small>${e && durability(e) < 100 ? `<span style="color:${lowCondition(e) ? '#ff917d' : '#f1ce82'}">${durability(e)}%</span>` : e ? itemSub(e) : blk ? '' : l}</small></button>`;
}
// A bag cell (data-v) and a stash cell (data-h); tap to pick the piece.
export const bagBtn = (/** @type {any} */ e, /** @type {number} */ i) =>
  `<button class="sl ${UI.isel && UI.isel.src === 'inv' && UI.isel.i === i ? 'on' : ''}" data-v="${i}"${gradeCss(e)}><b>${e ? itemPic(e) : ''}</b><small>${e ? itemSub(e) : ''}</small></button>`;
export const stashBtn = (/** @type {any} */ e, /** @type {number} */ i) =>
  `<button class="sl ${UI.isel && UI.isel.src === 'st' && UI.isel.i === i ? 'on' : ''}" data-h="${i}"${gradeCss(e)}><b>${itemPic(e)}</b><small>${itemSub(e)}</small></button>`;
export const invHint = (/** @type {string} */ txt) =>
  `<p style="font-size:calc(13px*var(--ts,1));color:var(--mute);margin:6px 0 0">${txt}</p>`;
// The potion button (or a note), then the picked piece and what can be done with it.
function repairButton(items, all) {
  const cost = repairCost(items);
  if (!cost) return '';
  return `<button class="cta" id="${all ? 'repairEquipped' : 'repairItem'}" ${UI.busy || townMoney() < cost ? 'disabled' : ''}>${t(all ? 'wear.all' : 'wear.one', { cost })}</button>${all && items.some(lowCondition) ? invHint(t('wear.low')) : ''}`;
}
export const invActs = (/** @type {Champion} */ c) =>
  repairButton(Object.values(c.eq || {}), true) + pickedActs(c);
// The picked piece, what can be done with it, and what the last tap did ('' when there is neither).
function pickedActs(/** @type {Champion} */ c) {
  const it = pickedItem(c),
    worn = wornFor(c, it);
  return `${
    it
      ? // (The buttons first: however long the words, they are in reach.)
        '<div class="pacts">' +
        repairButton([it], false) +
        (UI.isel?.src === 'inv'
          ? (isCon(it)
              ? isPotion(it)
                ? `<button class="cta" id="rt">${t('inv.return')}</button>`
                : ''
              : `<button class="cta" id="eq">${t('inv.equip')}</button>`) +
            `<button class="cta" id="st2">${t(isPotion(it) ? 'inv.returnAll' : 'inv.toStash')}</button>`
          : `<button class="cta" id="gv">${t('inv.give', { name: c.name })}</button>`) +
        '</div>' +
        itemLine(it, c) +
        (!isCon(it) && itemStats(it).regen ? invHint(t('inv.regenOne')) : '') +
        (worn ? invHint(t('inv.insteadOf', { name: gradeName(worn), stats: statTxt(worn) })) : '')
      : ''
  }${UI.imsg ? invHint(UI.imsg) : ''}`;
}
// ---------- how many at once: − number + and "most" (also the pack's on a trip) ----------
/** The number to show for the one asked for: at least 1, at most what can be had. */
export const manyOf = (/** @type {number} */ n, /** @type {number} */ most) =>
  Math.max(1, Math.min(n, most));
export function manyHtml(/** @type {number} */ n, /** @type {number} */ most) {
  const b = (
    /** @type {number} */ to,
    /** @type {string} */ words,
    /** @type {string} */ label,
    /** @type {boolean} */ off,
  ) =>
    `<button type="button" data-many="${to}" ${label && `aria-label="${label}"`} ${off ? 'disabled' : ''}>${words}</button>`;
  return `<div class="many">${b(n - 1, '−', t('inv.fewer'), n <= 1)}<b aria-live="polite">${n}</b>${b(n + 1, '+', t('inv.more'), n >= most)}${b(most, t('inv.most', { n: most }), '', n >= most)}</div>`;
}
export function potionBtn(/** @type {Champion} */ c) {
  if (!potionsAll()) return invHint(t('inv.packNote', { name: c.name, n: potionsHeld(c) }));
  // The picked kind, or the first there is.
  const k = potionStock(UI.potion) ? UI.potion : POTIONS.filter(potionStock)[0],
    had = bagCount(c, k),
    stock = potionStock(k),
    pick = POTIONS.map(
      x =>
        `<button data-pk="${x}" class="${x === k ? 'on' : ''}" aria-pressed="${x === k}" aria-label="${POTION[x].n}, ${t('brew.have', { n: potionStock(x) })}" ${potionStock(x) ? '' : 'disabled'}>${itemPic({ k: x })}<span>${potionStock(x)}</span></button>`,
    ).join('');
  const most = potionsMost(c, k),
    n = manyOf(UI.potions, most),
    sum = { name: c.name, had, has: had + n, stock, left: stock - n };
  return `<div class="ppick" role="group" aria-label="${t('inv.which')}">${pick}</div><p class="pwhat" aria-live="polite"><b>${POTION[k].n}</b> · ${t('inv.packHas', sum)}</p><div class="manyRow">${manyHtml(n, most)}<button class="cta" id="pk" data-n="${n}" data-kind="${k}">${t(n > 1 ? 'inv.packMany' : 'inv.pack', { n })}</button></div>${invHint(`${POTION[k].d}<br>${t(most ? 'inv.packSum' : 'inv.full', sum)}<br>${t(POTION[k].heal ? 'potion.alone' : 'potion.byHand')}`)}`;
}
/** @param {Champion} c */
export function invHtml(c) {
  ensureInv(c);
  S.stash = S.stash || [];
  const { pager, cells } = stashView(),
    picked = pickedActs(c);
  return `<h2 style="margin:14px 0 6px">${t('inv.equipment')}</h2><div class="slots">${SLOTS.map(([s, l]) => slotBtn(c, s, l)).join('')}</div>
 <h2 style="margin:14px 0 6px">${t('inv.title', { n: c.inv.filter(Boolean).length })}</h2><div class="slots five">${c.inv.map(bagBtn).join('')}</div>
 ${potionBtn(c)}
 <h2 style="margin:14px 0 6px">${t('inv.stash', { n: S.stash.length })}</h2>${
   S.stash.length ? `${pager}<div class="slots five">${cells}</div>` : invHint(t('inv.stashEmpty'))
 }
 ${repairButton(Object.values(c.eq || {}), true)}${picked ? `<div class="gact">${picked}</div>` : ''}`;
}
// Makes the gear buttons in root work (the champion page's Gear tab, or the Inventory screen).
export function bindInv(/** @type {HTMLElement} */ U = byId('units')) {
  const us = allUnits();
  if (!us.length) return;
  const c = us[UI.usel].c,
    g = (/** @type {string} */ id) => /** @type {HTMLElement | null} */ (U.querySelector('#' + id)),
    // What can be done with the picked piece comes into view, on a short screen.
    show = () => UI.isel && U.querySelector('.dact')?.scrollIntoView({ block: 'nearest' }),
    go = () => {
      save();
      emit('redraw');
      show(); // (what was just given to them can now be put on)
    };
  ensureInv(c); // already done for the sheet just drawn
  // Shows the picked piece: its buttons come into view on a short screen (in the Inventory; on a
  // champion's page they stay at the bottom of the screen, .gact in css/champs.css).
  const picked = () => {
    UI.imsg = '';
    emit('redraw');
    show();
  };
  // Nobody can hand gear to, or take it from, someone who is out of the town or in jail.
  const away = () => {
    // (The hurt are in town: they can be dressed in bed.)
    if (!jailed(c) && !isAway(c.name)) return false;
    UI.imsg = t(jailed(c) ? 'jail.noChange' : inMist(c.name) ? 'trip.noChange' : 'work.noChange', {
      name: c.name,
    });
    UI.isel = null;
    emit('redraw');
    return true;
  };
  U.querySelectorAll('button[data-stash-page]').forEach(button => {
    const b = /** @type {HTMLButtonElement} */ (button);
    b.onclick = () => {
      UI.stashPage += Number(b.dataset.stashPage);
      UI.isel = null;
      UI.imsg = '';
      emit('redraw');
    };
  });
  U.querySelectorAll('[data-v]').forEach(
    b =>
      (b.onclick = () => {
        const i = Number(b.dataset.v);
        UI.isel =
          c.inv[i] && !(UI.isel && UI.isel.src === 'inv' && UI.isel.i === i)
            ? { src: 'inv', i }
            : null;
        picked();
      }),
  );
  U.querySelectorAll('[data-h]').forEach(
    b =>
      (b.onclick = () => {
        const i = Number(b.dataset.h);
        UI.isel = UI.isel && UI.isel.src === 'st' && UI.isel.i === i ? null : { src: 'st', i };
        picked();
      }),
  );
  U.querySelectorAll('[data-q]').forEach(
    b =>
      (b.onclick = () => {
        if (away()) return;
        UI.imsg = unequip(c, b.dataset.q);
        UI.isel = null;
        go();
      }),
  );
  const fix = (items, carried = true) => {
    if (carried && away()) return;
    // (Equip, Send or Give under the same finger has just made way for this button.)
    if (tapRepeats()) return;
    if (!townRepair(items)) return;
    UI.imsg = t('wear.done');
    go();
  };
  const all = g('repairEquipped'),
    one = g('repairItem');
  if (all) all.onclick = () => fix(Object.values(c.eq || {}));
  if (one)
    one.onclick = () => {
      const pick = UI.isel;
      if (pick) fix([pick.src === 'inv' ? c.inv[pick.i] : S.stash[pick.i]], pick.src === 'inv');
    };
  const eb = g('eq'),
    sb = g('st2'),
    gb = g('gv');
  if (eb)
    eb.onclick = () => {
      // (Not the second tap of a double tap on Give, which was in this place: here and below.)
      if (tapRepeats() || away()) return;
      have(UI.isel);
      UI.imsg = equip(c, UI.isel.i);
      UI.isel = null;
      go();
    };
  if (sb)
    sb.onclick = () => {
      if (tapRepeats() || away()) return;
      have(UI.isel);
      UI.imsg = toStash(c, UI.isel.i);
      UI.isel = null;
      go();
    };
  if (gb)
    gb.onclick = () => {
      if (away()) return;
      have(UI.isel);
      const it = S.stash[UI.isel.i];
      UI.imsg = fromStash(c, UI.isel.i);
      // Gear in the bag is not worn yet: it stays picked, with Equip at hand, and that is said.
      const at = isCon(it) ? -1 : c.inv.indexOf(it);
      UI.isel = at < 0 ? null : { src: 'inv', i: at };
      if (at >= 0) UI.imsg = t('inv.inBag', { name: c.name });
      go();
    };
  U.querySelectorAll('[data-many]').forEach(b => {
    const to = /** @type {HTMLElement} */ (b);
    to.onclick = () => {
      UI.potions = Number(to.dataset.many);
      emit('redraw');
    };
  });
  U.querySelectorAll('[data-pk]').forEach(b => {
    const to = /** @type {HTMLElement} */ (b);
    to.onclick = () => {
      UI.potion = to.dataset.pk || '';
      UI.potions = 1;
      UI.imsg = '';
      emit('redraw');
    };
  });
  const pk = g('pk'),
    rt = g('rt');
  if (pk)
    pk.onclick = () => {
      // (The second tap of a double tap packs no more.)
      if (tapRepeats() || away()) return;
      UI.imsg = packPotion(c, Number(pk.dataset.n), pk.dataset.kind);
      UI.potions = 1;
      go();
    };
  if (rt)
    rt.onclick = () => {
      if (away()) return;
      have(UI.isel);
      if (!returnPotion(c, UI.isel.i)) UI.isel = null;
      UI.imsg = '';
      go();
    };
}

// The Inventory page (js/pages.js).
page('inv', 'stashv', '', el => {
  el.innerHTML = dollHtml();
  bindDoll(el);
});
