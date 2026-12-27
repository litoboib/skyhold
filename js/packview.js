// The pack of a party out in the Mist: the town's Inventory screen (js/invview.js) over the battle,
// for the champions on the trip. The bag is on the first tab; what the party carries together is on
// the second, in place of the stash, the gear found; on the third, supplies and what can be made.
// The rules are tripgear.js's and pack.js's. Time keeps moving, but the party stands still;
// when a fight begins the pack shuts.
import { t } from './text.js';
import { RESI } from './life.js';
import { byId, qs, tapRepeats } from './dom.js';
import { figReady } from './fig3d.js';
import { ensureInv, isCon, itemSub, useWhy } from './inventory.js';
import { itemPic, slotPic } from './itemart.js';
import {
  dollFigure,
  dollPage,
  dollSide,
  gradeCss,
  gridHtml,
  invHint,
  itemLine,
  manyHtml,
  manyOf,
} from './invview.js';
import { isPotion } from './potions.js';
import { craft, fieldRecipes, kitsMost, loadInfo } from './pack.js';
import { R } from './raid.js';
import { raidToast } from './raidfight.js';
import {
  changeWhy,
  hunted,
  leaveFound,
  packWait,
  takeFound,
  tripEquip,
  tripUnequip,
} from './tripgear.js';

/** What the open pack shows: whose, which tab, the piece picked there, the last word on it. */
const P = {
  who: 0,
  tab: /** @type {'bag' | 'found' | 'made'} */ ('bag'),
  pick: -1,
  /** how many camp kits to make at once */
  kits: 1,
  msg: '',
  /** a fight was on as it opened, or as last drawn */
  fight: false,
  drawn: '',
};
const ICONS = { kits: '⛺', mend: '🔨', torch: '🏮', dropWood: '🪵', dropStone: '🪨' };
export const packHtml = () =>
  `<section id="rrecipes" class="dollv" hidden aria-label="${t('packui.title')}"></section>`;
export const packIsOpen = () => !byId('rrecipes').hidden;
const found = () => P.tab === 'found';

/** Opens or shuts it. */
export function packToggle(/** @type {boolean} */ open) {
  const panel = byId('rrecipes');
  if (open && (!R?.mist || R.over)) return;
  panel.hidden = !open;
  packWait(R, open);
  P.pick = -1;
  P.kits = 1;
  P.msg = '';
  P.drawn = '';
  if (!open) return void panel.replaceChildren(); // (the figure in it stops)
  P.fight = hunted(R);
  // Whoever the player leads or has picked comes first.
  P.who = Math.max(0, R.units.indexOf(R.sel || R.lead));
}

const cell = (/** @type {any} */ it, /** @type {number} */ i) =>
  `<button class="sl ${P.pick === i ? 'on' : ''}" data-pi="${i}"${gradeCss(it)}><b>${it ? itemPic(it) : ''}</b><small>${it ? itemSub(it) : ''}</small></button>`;
const button = (
  /** @type {string} */ what,
  /** @type {string} */ words,
  /** @type {boolean} */ off,
) => `<button class="cta" data-pdo="${what}" ${off ? 'disabled' : ''}>${words}</button>`;
// The picked piece and what can be done with it.
function pickedHtml(/** @type {any} */ u, /** @type {any} */ it, /** @type {string} */ why) {
  if (!it) return '';
  const cannot = !!why || !!useWhy(u.c, it);
  const acts = isCon(it)
    ? ''
    : button('wear', t('inv.equip'), cannot) +
      (found()
        ? button('take', t('inv.give', { name: u.name }), !!why)
        : button('leave', t('packui.leave'), !!why));
  const how = isPotion(it) ? invHint(t('packui.potion', { name: u.name })) : '';
  return `${acts && `<div class="pacts">${acts}</div>`}${itemLine(it, u.c)}${how}`;
}
const supplies = () =>
  ['wood', 'stone', 'herbs', 'ore'].map(k => `<span>${RESI[k]} ${R.mist[k] || 0}</span>`).join('') +
  `<span>⛺ ${R.mist.kits}</span>${R.mist.lantern ? '<span>🏮</span>' : ''}`;
/** Draws the pack again if anything it shows has changed (called with the battle's HUD). */
export function packDraw() {
  const panel = byId('rrecipes');
  if (panel.hidden) return;
  if (!R?.mist || R.over) return packToggle(false);
  const fight = hunted(R);
  if (fight && !P.fight) {
    // An ambush: the player must see it. (Opened in the middle of a fight, it stays.)
    packToggle(false);
    return raidToast(t('packui.shut'));
  }
  P.fight = fight;
  const u = R.units[P.who] || R.units[(P.who = 0)];
  ensureInv(u.c);
  const { weight, capacity, heavy } = loadInfo(R),
    list = found() ? R.mist.gear : u.c.inv,
    big = P.tab === 'made' ? null : list[P.pick],
    why = changeWhy(R, u),
    most = kitsMost(R),
    kits = manyOf(P.kits, most),
    recipes = P.tab === 'made' ? fieldRecipes(R, kits) : [],
    note =
      P.msg ||
      (why && !u.dead ? why : '') ||
      (u.dead ? why : t(heavy ? 'packui.heavy' : 'packui.live'));
  const crafts = recipes.map(
      ({ id, n, label, cost, enabled }) =>
        `<button type="button" data-craft="${id}" data-n="${n}" ${enabled ? '' : 'disabled'}><b>${ICONS[id] || '⚒'} ${label}</b><span>${cost}${id === 'kits' && enabled ? ` · ⛺ ${R.mist.kits} → ${R.mist.kits + n}` : ''}</span></button>`,
    ),
    tab = (/** @type {string} */ id, /** @type {string} */ pic, /** @type {string} */ name) => ({
      at: `data-ptab="${id}"`,
      on: P.tab === id,
      pic,
      name,
    }),
    body =
      P.tab === 'made'
        ? `<p class="psup">${supplies()}</p><div class="recipeList"><div class="manyRow">${manyHtml(kits, most)}${crafts[0]}</div>${crafts.slice(1).join('')}</div>`
        : (found() && !list.length
            ? invHint(t('packui.noneFound'))
            : gridHtml(list.map(cell).join(''), list.length)) +
          `<div class="dact">${pickedHtml(u, list[P.pick], why)}</div>`,
    right = dollSide({
      purse: `<span${heavy ? ' class="heavy"' : ''}>🎒 ${weight}/${capacity}</span><span>◆ ${R.mist.crystals}</span>`,
      close: `id="rpackx" aria-label="${t('packui.close')}"`,
      body: `${body}<small role="status">${note}</small>`,
      tabs: [
        tab(
          'bag',
          slotPic('head'),
          t('inv.bagTab', { n: u.c.inv.filter(Boolean).length, max: u.c.inv.length }),
        ),
        tab('found', slotPic('main'), t('packui.found', { n: R.mist.gear.length })),
        tab('made', slotPic('belt'), t('packui.made')),
      ],
    });
  const html = dollPage(
    R.units.map((/** @type {any} */ x) => x.c),
    P.who,
    right,
    big,
  );
  // (Whether the figures are ready is part of it: they may come while the pack is open.)
  const key = html + figReady();
  if (P.drawn === key) return;
  P.drawn = key;
  // The same place in each list, and the keyboard on the same button, after drawing it again.
  const lists = ['.dbody', '.dgrid', '.dpick'],
    at = lists.map(q => panel.querySelector(q)?.scrollTop || 0),
    side = panel.querySelector('.dpick')?.scrollLeft || 0,
    all = () => [...panel.querySelectorAll('button')],
    focus = all().indexOf(/** @type {any} */ (document.activeElement));
  panel.innerHTML = html;
  R.units.forEach((/** @type {any} */ x, /** @type {number} */ i) => {
    if (x.dead) panel.querySelector(`[data-dp="${i}"]`)?.classList.add('gone');
  });
  lists.forEach((q, i) => {
    const e = panel.querySelector(q);
    if (e) e.scrollTop = at[i];
  });
  qs(panel, '.dpick').scrollLeft = side;
  all()[focus]?.focus({ preventScroll: true });
  dollFigure(panel, u.c, big);
}

/** One listener for the whole pack: what is in it is drawn anew all the time. */
export function packBind(/** @type {() => void} */ hud) {
  const panel = byId('rrecipes');
  panel.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    packToggle(false);
    hud();
  });
  panel.addEventListener('click', e => {
    const b = /** @type {HTMLButtonElement | null} */ (
      /** @type {Element} */ (e.target).closest('button')
    );
    if (!b || b.disabled || !R?.mist || R.over) return;
    const d = b.dataset,
      u = R.units[P.who];
    if (b.id === 'rpackx') packToggle(false);
    else if (d.big) P.pick = -1;
    else if (d.craft) {
      // (The second tap of a double tap makes no more.)
      if (!R.speed || tapRepeats()) return;
      P.msg = craft(R, d.craft, Number(d.n));
      P.kits = 1;
    } else if (d.many) {
      P.kits = Number(d.many);
      P.msg = '';
    } else if (d.dp || d.ptab) {
      if (d.dp) P.who = Number(d.dp);
      else P.tab = d.ptab === 'found' || d.ptab === 'made' ? d.ptab : 'bag';
      P.pick = -1;
      P.msg = '';
    } else if (d.pi) {
      const i = Number(d.pi),
        list = found() ? R.mist.gear : u.c.inv;
      P.pick = list[i] && P.pick !== i ? i : -1;
      P.msg = '';
    } else if (d.q) {
      P.msg = tripUnequip(R, u, d.q);
      P.pick = -1;
    } else if (d.pdo) {
      // (The next piece's button may have come under the same finger.)
      if (tapRepeats()) return;
      P.msg =
        d.pdo === 'leave'
          ? leaveFound(R, u, P.pick)
          : found()
            ? takeFound(R, u, P.pick, d.pdo === 'wear')
            : tripEquip(R, u, P.pick);
      P.pick = -1;
    }
    hud();
    if (d.pi) panel.querySelector('.dact')?.scrollIntoView({ block: 'nearest' });
  });
}
