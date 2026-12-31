// The monster card in a battle: tap a monster (or hold a finger on it, to look without giving
// an order) and a small card shows what it is: health, attack, armour, agility, its elemental
// weakness and resistance, how often your arrows and spells hit it, and what its hits may leave
// on a champion (a bleed, poison...). Tap the card to close
// it; it closes by itself when the monster falls or the battle ends.
import { foeActivity } from './mistfoes.js';
import { t } from './text.js';
import { ELS } from './champions.js';
import { byId, qs } from './dom.js';
import { RAID } from './dungeons.js';
import { famOf, hitChance, kindOf } from './combat.js';
import { AILMENTS } from './monsters.js';
import { R } from './raid.js';
import { raidNearestGob } from './raidmove.js';
import { delveShown } from './delve.js';
import { gobName } from './roadside.js';

export function infoHtml() {
  return `<div class="rinfo" id="rinfo" hidden role="dialog" aria-label="${t('mon.card')}" title="${t('mon.close')}"></div>`;
}
/** @param {HTMLElement} root */
export function infoBind(root) {
  qs(root, '#rinfo').onclick = () => infoShow(null);
}
// The monster in sight nearest the map point p (within a finger's width), or null.
/** @param {{ x: number, y: number } | null} p */
export function infoAt(p) {
  return R && p
    ? raidNearestGob(
        p,
        R.gobs.filter(g => !g.dead && delveShown(g)),
        30,
      )
    : null;
}
// Opens the card on monster g (null closes it).
export function infoShow(g) {
  const box = byId('rinfo');
  if (!R || !g) {
    if (R) R.info = null;
    box.hidden = true;
    return;
  }
  R.info = g;
  const K = kindOf(g),
    F = famOf(g.family || R.mon),
    el = (/** @type {string} */ k) => (ELS[k] ? ELS[k].e + ' ' + ELS[k].n : '-'),
    row = (/** @type {string} */ k, /** @type {string | number} */ v, cls = '') =>
      `<tr><td>${t(k)}</td><td${cls ? ` class="${cls}"` : ''}>${v}</td></tr>`;
  box.innerHTML = `<b>${K.e || F.e} ${g.elite || (g.named ? gobName(g) : K.n) || F.n}${R.mist && g.crystals ? ' · ◆ ' + g.crystals : ''}${g.boss && !g.mini ? ' 👑' : ''}</b>${K.d ? `<small>${R.mist ? '<strong class="mistActivity"></strong> · ' : ''}${K.d}</small>` : ''}<i class="rihp"><i></i></i><table>${row('mon.hp', '', 'rihpn')}${row('mon.atk', Math.round(g.atk * 10) / 10)}${row('mon.def', g.def)}${row('mon.agi', g.agi || 0)}${row('mon.weak', el(F.weak))}${row('mon.resist', el(F.resist))}${row('mon.hit', t('mon.hitV', { p: hitChance(RAID.acc, g.agi || 0), a: hitChance(RAID.acc + RAID.accArcher, g.agi || 0) }))}${K.inflict ? row('mon.inflict', t('mon.inflictV', { ail: AILMENTS[K.inflict[0]].n, p: Math.round(K.inflict[1] * 100) })) : ''}</table>`;
  box.hidden = false;
  infoDraw();
}
// Keeps the card's health up to date; called with the battle's other screen updates.
export function infoDraw() {
  const g = R && R.info;
  if (!g) return;
  if (g.dead || R.over) return infoShow(null);
  const box = byId('rinfo'),
    bar = /** @type {HTMLElement} */ (qs(box, '.rihp>i'));
  const activity = box.querySelector('.mistActivity');
  if (activity) activity.textContent = foeActivity(g);
  bar.style.width = Math.max(0, (100 * g.hp) / g.max) + '%';
  qs(box, '.rihpn').textContent = Math.ceil(g.hp) + ' / ' + Math.round(g.max);
}
