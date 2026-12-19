// The Inventory screen (the lobby's menu), like a paper doll: pick a champion along the top; their
// 3D figure stands in the middle with jewellery on its left and armour and weapons on its right;
// their bag (or the shared stash) is underneath. Tap a piece in a
// slot to take it off, a piece in the bag or stash to read about it and equip, give or store it.
// The rules are inventory.js's; the figure is fig3d.js's (later it will wear what is equipped).
import { t } from './text.js';
import { SLOTS } from './gear.js';
import { RI, ROLE } from './champions.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { allUnits } from './units.js';
import { RCOL } from './raid.js';
import { cardPic } from './unitsview.js';
import { bagBtn, bindInv, ensureInv, invActs, potionBtn, slotBtn, stashBtn } from './inventory.js';
import { figMount, figPic } from './fig3d.js';
import { heroTag } from './hero.js';
import { draw } from './ui.js';

// Which slots stand on each side of the figure.
const DOLL = {
  left: ['necklace', 'ring1', 'ring2', 'brace1', 'brace2', 'belt'],
  right: ['head', 'shoulder', 'chest', 'gloves', 'pants', 'boots', 'main', 'off'],
  cells: 5, // the bag and stash grids are this many wide, filled out with empty cells
};
const label = Object.fromEntries(SLOTS);

export function dollHtml() {
  const us = allUnits();
  if (!us.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  if (UI.usel >= us.length) UI.usel = 0;
  const c = us[UI.usel].c;
  ensureInv(c);
  S.stash = S.stash || [];
  const pick = us
    .map((y, j) => {
      const p = figPic(y.c);
      return `<button class="dp ${j === UI.usel ? 'on' : ''}" data-dp="${j}" style="--rc:${RCOL[y.c.role] || '#8a7458'}" aria-label="${y.c.name}" aria-pressed="${j === UI.usel}">${p ? `<img src="${p}" alt="">` : RI[y.c.role] || ''}</button>`;
    })
    .join('');
  const col = (/** @type {string[]} */ ks) => ks.map(s => slotBtn(c, s, label[s] || s)).join('');
  const stash = UI.dbag === 'stash',
    items = stash ? S.stash : c.inv || [],
    cells = (stash ? items.map(stashBtn) : items.map(bagBtn)).join(''),
    pad = '<span class="sl dz"></span>'.repeat(
      (DOLL.cells - (items.length % DOLL.cells)) % DOLL.cells || (items.length ? 0 : DOLL.cells),
    );
  return `<div class="dwrap"><div class="dleft"><div class="dpick" role="group" aria-label="${t('inv.who')}">${pick}</div><div class="doll"><div class="dcol">${col(DOLL.left)}</div><div class="dfig cfig" style="--rc:${RCOL[c.role] || '#8a7458'}"><span class="cfb">${cardPic(c)}</span><div class="dname"><b>${heroTag(c)}${c.name}</b><small>${t('inv.lvRole', { lv: c.lv || 1, role: c.cls || c.skill || ROLE[c.role] })}</small></div></div><div class="dcol two">${col(DOLL.right)}</div></div></div><div class="dright"><div class="dtabs" role="tablist"><button role="tab" data-db="bag" aria-selected="${!stash}" class="${stash ? '' : 'on'}">${t('inv.bagTab', { n: (c.inv || []).filter(Boolean).length, max: (c.inv || []).length })}</button><button role="tab" data-db="stash" aria-selected="${stash}" class="${stash ? 'on' : ''}">${t('inv.stashTab', { n: S.stash.length })}</button></div><div class="dgrid">${cells}${pad}</div>${stash ? (S.stash.length ? '' : `<p class="mnote">${t('inv.stashEmpty')}</p>`) : potionBtn(c)}<div class="dact">${invActs(c)}</div></div></div>`;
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
      UI.dbag = e.dataset.db === 'stash' ? 'stash' : 'bag';
      UI.isel = null;
      draw();
    };
  });
  bindInv(el);
  const fig = /** @type {HTMLElement | null} */ (el.querySelector('.dfig')),
    u = allUnits()[UI.usel];
  if (fig && u && figMount(fig, u.c)) {
    const fb = fig.querySelector('.cfb');
    if (fb) fb.remove();
  }
}
