// Relationships between champions: bonds, rivalries, grief, events.
import { CLASH } from './life.js';
import { S, allC, rand, rnd } from './core.js';
import { ico } from './units.js';

export const rk = (a, b) => (a < b ? a + '|' + b : b + '|' + a),
  relV = (a, b) => (S.rel || {})[rk(a, b)] || 0;
export function relAdd(a, b, v) {
  if (a === b) return;
  S.rel = S.rel || {};
  const k = rk(a, b);
  S.rel[k] = Math.max(-100, Math.min(100, (S.rel[k] || 0) + v));
}
export const relLab = v =>
  v >= 60
    ? { e: '💞', n: 'Best friends' }
    : v >= 30
      ? { e: '🤝', n: 'Friends' }
      : v <= -30
        ? { e: '⚡', n: 'Rivals' }
        : { e: '🙂', n: 'Acquaintances' };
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
  const al = allC();
  for (let i = 0; i < al.length; i++)
    for (let j = i + 1; j < al.length; j++) {
      const a = al[i],
        b = al[j];
      if (relV(a.name, b.name) < 60 || rand() >= 0.02) continue;
      const k = rnd(3);
      let txt;
      if (k === 0) {
        a.hap = Math.min(100, (a.hap ?? 50) + 10);
        b.hap = Math.min(100, (b.hap ?? 50) + 10);
        txt = `${a.name} and ${b.name} shared a long meal and laughed until midnight.`;
      } else if (k === 1) {
        relAdd(a.name, b.name, 10);
        txt = `${a.name} and ${b.name} sparred together and their bond grew stronger.`;
      } else {
        a.rs = Math.min(100, (a.rs ?? 50) + 8);
        b.rs = Math.min(100, (b.rs ?? 50) + 8);
        txt = `${a.name} and ${b.name} swore to watch each other’s backs in the dungeon.`;
      }
      S.evts = (S.evts || []).concat({ t: Date.now(), a: a.name, b: b.name, txt }).slice(-30);
      S.evNew = txt;
    }
}
export function relFix() {
  const ns = new Set(allC().map(c => c.name));
  for (const k in S.rel || {}) {
    const [a, b] = k.split('|');
    if (!ns.has(a) || !ns.has(b)) delete S.rel[k];
  }
}
export function griefFor(dn, f) {
  const out = [];
  allC().forEach(c => {
    if (c.name === dn) return;
    const v = relV(c.name, dn);
    if (v >= 30) {
      const big = v >= 60;
      c.hap = Math.max(0, (c.hap ?? 50) - (big ? 20 : 10) * f);
      c.rs = Math.max(0, (c.rs ?? 50) - (big ? 15 : 8) * f);
      c.grief = { n: dn, h: Math.max((c.grief && c.grief.h) || 0, big ? 48 : 24) };
      out.push(`${c.name} is grieving for ${big ? 'their best friend' : 'their friend'} ${dn}.`);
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
/** @param {Champion} c */
export function relHtml(c) {
  const L = allC()
    .filter(o => o !== c)
    .map(o => ({ o, v: relV(c.name, o.name) }))
    .filter(x => Math.abs(x.v) >= 5)
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v))
    .slice(0, 6);
  return (
    '<h2 style="margin:12px 0 6px">Relationships</h2>' +
    (L.length
      ? `<table>${L.map(x => {
          const l = relLab(x.v);
          return `<tr><td>${ico(x.o)} ${x.o.name}</td><td>${l.e} ${l.n} <span style="color:var(--mute);font-weight:400">(${Math.round(x.v)})</span></td></tr>`;
        }).join('')}</table>`
      : '<p class="syp">No close bonds yet.</p>') +
    (() => {
      const ev = (S.evts || [])
        .filter(e => e.a === c.name || e.b === c.name)
        .slice(-3)
        .reverse();
      return ev.length
        ? '<h2 style="margin:12px 0 6px">Recent moments</h2>' +
            ev.map(e => `<p class="syp" style="margin:4px 0">💞 ${e.txt}</p>`).join('')
        : '';
    })() +
    '<p class="syp">Champions bond by fighting, living and working together. Friends fight harder side by side and grieve when one falls. Some personalities clash and become rivals.</p>'
  );
}
