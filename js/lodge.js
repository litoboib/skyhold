// Champion lodge: rooms, chefs, happiness, upgrades.
import { t } from './text.js';
import { AMEN, MEALS } from './buildings.js';
import { WISH } from './life.js';
import { S, afford, allC, have, save } from './core.js';
import { UI } from './dom.js';
import { wxNow } from './weather.js';
import { jLv, lodgeMax, prodHour } from './town.js';
import { matsHtml } from './map.js';
import { wishes } from './interior.js';
/** @param {Champion} c */
export function mood(c) {
  const h = c.hap ?? 50;
  return h >= 80
    ? { e: '😄', n: 'Inspired', m: 1.1 }
    : h >= 50
      ? { e: '🙂', n: 'Content', m: 1 }
      : h >= 25
        ? { e: '😕', n: 'Unhappy', m: 0.95 }
        : { e: '😞', n: 'Miserable', m: 0.85 };
}
/** @param {Champion} c */
export function hapBar(c) {
  const h = Math.round(c.hap ?? 50),
    col = h >= 80 ? '#3f9a62' : h >= 50 ? '#7fb24d' : h >= 25 ? '#d9a43a' : '#c4553c';
  return `<div class="hb" aria-hidden="true"><i style="width:${h}%;background:${col}"></i></div><small>${mood(c).e} ${h}</small>`;
}
export function lodgeFix() {
  S.lodge = S.lodge || { lv: 1, rooms: [], chefs: [], hp: lodgeMax({ lv: 1 }) };
  const L = S.lodge,
    ns = new Set(allC().map(c => c.name)),
    pt = new Set(S.champs.map(c => c.name));
  L.rooms = Array.from({ length: 5 * L.lv }, (_, i) => {
    const n = L.rooms[i];
    return n && ns.has(n) ? n : null;
  });
  L.chefs = Array.from({ length: L.lv }, (_, i) => {
    const n = L.chefs[i];
    return n && ns.has(n) && !pt.has(n) && !L.rooms.includes(n) ? n : null;
  });
}
/** @param {Champion} c */
export function homeTxt(c) {
  const L = S.lodge;
  if (!L) return t('lodge.noRoom');
  const r = L.rooms.indexOf(c.name);
  if (r >= 0) return t('lodge.room', { n: r + 1 });
  if (L.chefs.includes(c.name)) return t('lodge.kitchenChef');
  return t((c.wins || 0) > 0 ? 'lodge.earned' : 'lodge.noRoom');
}
export function eligible() {
  const L = S.lodge;
  have(L);
  return allC()
    .filter(c => (c.wins || 0) > 0 && !L.rooms.includes(c.name) && !L.chefs.includes(c.name))
    .sort((a, b) => +S.champs.includes(b) - +S.champs.includes(a) || (b.wins || 0) - (a.wins || 0));
}
export const canFill = () => !!S.lodge && S.lodge.rooms.includes(null) && eligible().length > 0;
/** @param {Champion} c */
function hapTarget(c) {
  return Math.min(100, hapBase(c) + WISH.hap * wishes(c).filter(w => w.ok).length);
}
/** @param {Champion} c */
function hapBase(c) {
  have(S.lodge);
  const L = S.lodge;
  if (L.hp <= 0) return 40;
  if (L.chefs.includes(c.name)) return 60;
  const res = L.rooms.filter(Boolean),
    k = res.indexOf(c.name);
  if (k < 0) return 40;
  return k < chefCap() && L.fedOK !== false
    ? Math.min(
        100,
        60 +
          10 * L.lv +
          (S.def && S.def.guards.some(g => g.pat) ? 5 : 0) +
          (wxNow().w.hap || 0) +
          (res.length >= 3 ? Math.round(((c.soc ?? 50) - 50) / 10) : 0),
      )
    : 35;
}
export function hapTick() {
  const now = Date.now(),
    H = 36e5;
  if (!S.hapT) {
    S.hapT = now;
    return false;
  }
  const n = Math.min(72, Math.floor((now - S.hapT) / H));
  if (n <= 0) return false;
  S.hapT += n * H;
  if (now - S.hapT > H) S.hapT = now;
  for (let i = 0; i < n; i++) {
    prodHour();
    allC().forEach(c => {
      const h = c.hap ?? 50;
      c.hap = h + (hapTarget(c) - (c.grief ? 15 : 0) - h) * 0.15;
      const r0 = c.rs ?? 50;
      c.rs = r0 + (50 - r0) * 0.03;
    });
  }
  save();
  return true;
}
export const lodgeCost = n => ({ wood: 200 * (n - 1), stone: 140 * (n - 1), gold: 120 * (n - 1) });
export function lodgeArt(l) {
  return (
    (l >= 3
      ? '<rect x="4" y="44" width="16" height="20" fill="#d9c08c"/><polygon points="2,46 12,37 22,46" fill="#7a4b8c"/><rect x="9" y="50" width="6" height="6" fill="#ffd98a"/>'
      : '') +
    (l >= 2
      ? '<rect x="80" y="44" width="16" height="20" fill="#d9c08c"/><polygon points="78,46 88,37 98,46" fill="#7a4b8c"/><rect x="85" y="50" width="6" height="6" fill="#ffd98a"/>'
      : '') +
    (l >= 4 ? '<rect x="62" y="8" width="6" height="14" fill="#6e6e76"/>' : '') +
    '<rect x="18" y="34" width="64" height="30" fill="#e3cf9f"/><rect x="18" y="34" width="64" height="4" fill="#8a6648"/><polygon points="12,36 50,12 88,36" fill="#7a4b8c"/><circle cx="50" cy="25" r="4" fill="#ffd98a"/><rect x="23" y="43" width="7" height="7" fill="#ffd98a"/><rect x="33" y="43" width="7" height="7" fill="#ffd98a"/><rect x="60" y="43" width="7" height="7" fill="#ffd98a"/><rect x="70" y="43" width="7" height="7" fill="#ffd98a"/><rect x="44" y="47" width="12" height="17" rx="6" fill="#5b3a20"/>' +
    (l >= 5 ? '<circle cx="50" cy="8" r="3.5" fill="#f2c94c"/>' : '')
  );
}
export function lodgeUp() {
  have(S.lodge);
  const L = S.lodge;
  if (L.lv >= 5) return `<div class="hcard">${t('lodge.full')}</div>`;
  const n = L.lv + 1,
    nd = 10 * (n - 1),
    dn = S.unlocked - 1,
    c = lodgeCost(n),
    ok = dn >= nd && afford(c) && L.hp >= lodgeMax(L);
  return `<div class="hcard"><h3>${t('bld.upgrade', { lv: n })}</h3><p class="pd">${t('lodge.upNote', { n, amen: AMEN[n - 1].toLowerCase(), meal: MEALS[n - 1].toLowerCase() })}</p><div class="mh">${t('lodge.needs')}</div><div class="mr"><span class="mi" aria-hidden="true">🌀</span><span class="mb ${dn >= nd ? 'ok' : ''}"><i style="width:${Math.min(100, (100 * dn) / nd)}%"></i><em>${t('lodge.levels', { have: Math.min(dn, nd), need: nd })}</em></span></div>${matsHtml(c).replace(`<div class="mh">${t('mats.need')}</div>`, '')}<button class="pb" data-la="up" ${ok && !UI.busy ? '' : 'disabled'}>${t('lodge.upgrade')}</button></div>`;
}
export const chefCap = () =>
  (S.lodge?.chefs || []).filter(Boolean).reduce((a, n) => {
    const c = allC().find(x => x.name === n);
    return a + 5 + (c ? Math.floor((jLv(c, 'cook') - 1) / 2) : 0);
  }, 0);
