// Champion lodge: rooms, chefs, happiness, upgrades.
import { t } from './text.js';
import { FURNITURE, ROOMS } from './buildings.js';
import { isGuard } from './defenses.js';
import { WISH } from './life.js';
import { S, allC, have, rand, save } from './core.js';
import { wxNow } from './weather.js';
import { jLv, lodgeMax, prodHour } from './town.js';
import { worldNow } from './clock.js';
import { jailed } from './jail.js';
import { taxHour } from './tax.js';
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
export function lodgeFix() {
  S.lodge = S.lodge || { lv: 1, rooms: [], chefs: [], hp: lodgeMax({ lv: 1 }) };
  const L = S.lodge,
    ns = new Set(allC().flatMap(c => (jailed(c) ? [] : [c.name]))),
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
  if (jailed(c)) return t('jail.home');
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
    .filter(
      c =>
        (c.wins || 0) > 0 && !jailed(c) && !L.rooms.includes(c.name) && !L.chefs.includes(c.name),
    )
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
  const now = worldNow(),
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
    prodHour(now - (n - 1 - i) * H);
    allC().forEach(c => {
      const h = c.hap ?? 50;
      c.hap = h + (hapTarget(c) - (c.grief ? 15 : 0) - h) * 0.15;
      const r0 = c.rs ?? 50;
      c.rs = r0 + (50 - r0) * 0.03;
    });
    taxHour(now - (n - 1 - i) * H);
  }
  save();
  return true;
}
export const lodgeCost = n => ({
  wood: 200 * (n - 1),
  stone: 140 * (n - 1),
  crystals: 24 * (n - 1),
});
/** Beds nobody needs: everyone in town takes one, but for the cooks (in the kitchen) and the jail. */
export const freeBeds = () =>
  S.lodge
    ? 5 * S.lodge.lv - allC().filter(c => !jailed(c) && !S.lodge?.chefs.includes(c.name)).length
    : 0;
export const chefCap = () =>
  (S.lodge?.chefs || []).filter(Boolean).reduce((a, n) => {
    const c = allC().find(x => x.name === n);
    return a + 5 + (c ? Math.floor((jLv(c, 'cook') - 1) / 2) : 0);
  }, 0);
// The room a champion thinks of as theirs: their workplace, the guardhouse, or the lodge.
/** @param {Champion} c */
function homeRoom(c) {
  const i = S.plots.findIndex(p => p && (p.w || []).includes(c.name));
  const p = S.plots[i];
  if (p && ROOMS[p.k]) return i;
  return isGuard(c.name) ? 'guard' : 'lodge';
}
// A champion's wishes with whether each is placed in their room; picked once and kept.
/** @param {Champion} c */
export function wishes(c) {
  if (!c.wish) {
    const pool = (WISH.likes[c.pers] || Object.keys(FURNITURE)).filter(f => FURNITURE[f]);
    c.wish = pool.sort(() => rand() - 0.5).slice(0, WISH.count);
  }
  const k = homeRoom(c),
    here = ((S.decor || {})[k] || []).map(d => d.f);
  return (c.wish || []).map(f => ({ f, k, ok: here.includes(f) }));
}
