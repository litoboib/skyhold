// Relationships between champions: bonds, rivalries, grief, events.
import { t } from './text.js';
import { CLASH } from './life.js';
import { S, allC, rand, rnd } from './core.js';
import { worldNow } from './clock.js';
import { isHurt } from './hurt.js';
import { jailed } from './jail.js';
import { isAway } from './wildgate.js';

export const rk = (a, b) => (a < b ? a + '|' + b : b + '|' + a),
  relV = (a, b) => (S.rel || {})[rk(a, b)] || 0;
// Store facts only, never references to characters, gear or combat state.
/** @param {Champion} c @param {ChampionMemory} event */
export function remember(c, event) {
  const previous = (c.memories || []).filter(m => {
    if (event.kind === 'win' || event.kind === 'loss')
      return !['win', 'loss', 'wait'].includes(m.kind);
    return m.kind !== event.kind || m.who !== event.who;
  });
  c.memories = [event, ...previous].slice(0, 6);
}

/** @param {ChampionMemory} event */
export function recall(event) {
  const name = (event.who || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
  return t('soc.recall.' + event.kind, { name, level: event.floor });
}
export function relAdd(a, b, v) {
  if (a === b) return;
  S.rel = S.rel || {};
  const k = rk(a, b);
  S.rel[k] = Math.max(-100, Math.min(100, (S.rel[k] || 0) + v));
}
export const relLab = v =>
  v >= 60
    ? { e: '💞', n: t('rel.best') }
    : v >= 30
      ? { e: '🤝', n: t('rel.friends') }
      : v <= -30
        ? { e: '⚡', n: t('rel.rivals') }
        : { e: '🙂', n: t('rel.known') };
export const clash = (a, b) =>
  (CLASH[a.pers] || []).includes(b.pers) || (CLASH[b.pers] || []).includes(a.pers);
export function bondPairs(l, v) {
  for (let i = 0; i < l.length; i++)
    for (let j = i + 1; j < l.length; j++) {
      const a = l[i],
        b = l[j];
      relAdd(
        a.name,
        b.name,
        clash(a, b) ? -Math.abs(v) * 0.6 : (v * ((a.soc ?? 50) + (b.soc ?? 50))) / 100,
      );
    }
}
export function relHour() {
  const by = n => allC().find(c => c.name === n),
    g = a => a.map(by).filter(Boolean),
    L = S.lodge;
  if (L) {
    for (let w = 0; w < L.lv; w++)
      bondPairs(g(L.rooms.slice(w * 5, w * 5 + 5).filter(Boolean)), 0.4);
    bondPairs(g(L.chefs.filter(Boolean)), 0.4);
  }
  S.plots.forEach(p => {
    if (p && p.w) bondPairs(g(p.w), 0.4);
  });
  if (S.def) bondPairs(g(S.def.guards.map(x => x.n)), 0.4);
}
export function griefHour() {
  const r = 1 + (S.b && S.b.memorial ? 1 + 0.5 * (S.b.memorial - 1) : 0);
  allC().forEach(c => {
    if (!c.grief) return;
    c.grief.h -= r;
    if (S.b && S.b.memorial) c.rs = Math.min(100, (c.rs ?? 50) + 1);
    if (c.grief.h <= 0) delete c.grief;
  });
}
export function bfEvents() {
  const al = allC().filter(c => !jailed(c));
  for (let i = 0; i < al.length; i++)
    for (let j = i + 1; j < al.length; j++) {
      const a = al[i],
        b = al[j];
      // (Out in the Mist and at home, they do not meet.)
      if (isAway(a.name) !== isAway(b.name)) continue;
      if (relV(a.name, b.name) < 60 || rand() >= 0.02) continue;
      const k = rnd(3);
      // (Whoever lies hurt in bed, in a Normal town, has company there, but no sword in hand.)
      if (k === 1 && (isHurt(a) || isHurt(b))) continue;
      let txt;
      if (k === 0) {
        a.hap = Math.min(100, (a.hap ?? 50) + 10);
        b.hap = Math.min(100, (b.hap ?? 50) + 10);
        txt = t('rel.meal', { a: a.name, b: b.name });
      } else if (k === 1) {
        relAdd(a.name, b.name, 10);
        txt = t('rel.spar', { a: a.name, b: b.name });
      } else {
        a.rs = Math.min(100, (a.rs ?? 50) + 8);
        b.rs = Math.min(100, (b.rs ?? 50) + 8);
        txt = t('rel.swore', { a: a.name, b: b.name });
      }
      const kind = k === 0 ? 'feast' : k === 1 ? 'spar' : 'swore';
      remember(a, { kind, who: b.name });
      remember(b, { kind, who: a.name });
      S.evts = (S.evts || []).concat({ t: worldNow(), a: a.name, b: b.name, txt }).slice(-30);
      S.evNew = txt;
    }
}
export function relFix() {
  const ns = new Set(allC().map(c => c.name));
  const rel = S.rel || {};
  for (const k in rel) {
    const [a, b] = k.split('|');
    if (!ns.has(a) || !ns.has(b)) delete rel[k];
  }
}
export function griefFor(dn, f) {
  const out = [];
  allC().forEach(c => {
    if (c.name === dn) return;
    const v = relV(c.name, dn);
    if (v >= 30) {
      const big = v >= 60,
        // (Once buried, only the grave still says whom they were married to.)
        wed =
          (c.life?.married && c.life.partner === dn) ||
          S.fallen?.some(f => f.n === dn && f.who?.married && f.who.partner === c.name);
      c.hap = Math.max(0, (c.hap ?? 50) - (big ? 20 : 10) * f);
      c.rs = Math.max(0, (c.rs ?? 50) - (big ? 15 : 8) * f);
      remember(c, { kind: 'grief', who: dn });
      c.grief = { n: dn, h: Math.max((c.grief && c.grief.h) || 0, big ? 48 : 24) };
      out.push(
        t(wed ? 'rel.griefWed' : big ? 'rel.griefBest' : 'rel.grief', { name: c.name, dead: dn }),
      );
    }
  });
  return out;
}
/** @param {Champion} c */
export function bondMul(c, party) {
  let b = 0;
  party.forEach(o => {
    if (o === c) return;
    const v = relV(c.name, o.name);
    b += v >= 60 ? 0.05 : v >= 30 ? 0.03 : v <= -30 ? -0.03 : 0;
  });
  return 1 + Math.max(-0.15, Math.min(0.15, b));
}
