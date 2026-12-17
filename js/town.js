// Town buildings and jobs: costs, workers, hourly production, building health and repairs.
import { ELS } from './champions.js';
import { BLD, JOB, JSK, SKL, TOWER } from './buildings.js';
import { ENCHANT } from './gear.js';
import { RESI } from './life.js';
import { ING_RATE } from './ingredients.js';
import { S, UI, afford, allC, pick, rand, rnd, save } from './core.js';
import { wxMul, wxNow } from './weather.js';
import { fearful, ico, resolve } from './units.js';
import { gradeCss, isCon, itemIcon, itemSub, newItem, runeTxt } from './inventory.js';
import { bfEvents, griefHour, relHour } from './relationships.js';
import { chefCap, lodgeCost } from './lodge.js';
import { expEligible, ingFind, isOut, wildNow } from './wildgate.js';
import { isGuard } from './defenses.js';
import { leisureTxt, wanderHour } from './wander.js';
import { draw } from './ui.js';

export function bcost(k, l) {
  const b = BLD[k].c,
    m = Math.pow(1.5, l),
    o = {};
  for (const r in b) o[r] = Math.round(b[r] * m);
  return o;
}
const an = t => (/^[aeiou]/i.test(t) ? 'an ' : 'a ') + t.toLowerCase();
export const slots = p => Math.min(3, p.l);
// Why a building can't be built yet, or '' when it can.
export const bldLocked = k =>
  k === 'tower' && (S.unlocked || 1) < TOWER.unlock
    ? `Reach dungeon level ${TOWER.unlock} to build the Magic Tower.`
    : '';
/** @param {Champion} c */
export const arcMul = c => 1 + TOWER.spellPow * (jLv(c, 'arcane') - 1);
/** @param {Champion} c */
export const jLv = (c, k) => 1 + Math.min(9, Math.floor(((c.sk || {})[k] || 0) / 24));
const wRank = (c, k) => jLv(c, k);
const wSpeed = (c, k) => (1 + 0.1 * (c.star - 1)) * (1 + 0.1 * (jLv(c, k) - 1));
export function jobFix() {
  const bn = new Set((S.bench || []).map(c => c.name)),
    ch = new Set(S.lodge.chefs.filter(Boolean)),
    seen = new Set();
  S.plots.forEach(p => {
    if (!p || !JOB[p.k]) return;
    p.w = (p.w || [])
      .filter(
        n => bn.has(n) && !ch.has(n) && !isGuard(n) && !isOut(n) && !seen.has(n) && seen.add(n),
      )
      .slice(0, slots(p));
  });
}
/** @param {Champion} c */
export function jobTxt(c) {
  const gd = S.def && S.def.guards.find(x => x.n === c.name);
  if (gd) return 'Town guard (' + (gd.pat ? 'on patrol' : 'on watch') + ')';
  if (S.lodge && S.lodge.chefs.includes(c.name)) return 'Lodge chef';
  if (isOut(c.name)) return 'Exploring the wilds';
  const p = S.plots.find(p => p && (p.w || []).includes(c.name));
  return p
    ? JOB[p.k].t + ' at the ' + BLD[p.k].n.toLowerCase()
    : 'None · free time: ' + leisureTxt(c);
}
export function prodHour() {
  relHour();
  griefHour();
  wanderHour();
  bfEvents();
  if (S.lodge && S.lodge.hp > 0)
    S.lodge.chefs.filter(Boolean).forEach(n => {
      const c = allC().find(x => x.name === n);
      if (c) {
        c.sk = c.sk || {};
        c.sk.cook = (c.sk.cook || 0) + 1;
      }
    });
  if (S.def)
    S.def.guards.forEach(g => {
      const c = (S.bench || []).find(x => x.name === g.n);
      if (!c) return;
      c.sk = c.sk || {};
      c.sk.guard = (c.sk.guard || 0) + 1;
      c.rs = Math.min(100, (c.rs ?? 50) + (g.pat ? 0.5 : 0.2));
      if (g.pat && !wxNow().w.nopat && rand() < 0.1) {
        const r = pick(['wood', 'stone', 'gold']),
          v = 3 + rnd(6);
        S.res[r] += v;
        S.def.found[r] = (S.def.found[r] || 0) + v;
      }
    });
  const byN = n => (S.bench || []).find(c => c.name === n);
  S.stash = S.stash || [];
  S.plots.forEach(p => {
    if (!p || !JOB[p.k] || p.hp <= 0) return;
    let r = 0;
    (p.w || []).forEach(n => {
      const c = byN(n);
      if (!c) return;
      r += wSpeed(c, JSK[p.k]);
      c.wx = (c.wx || 0) + 1;
      c.sk = c.sk || {};
      c.sk[JSK[p.k]] = (c.sk[JSK[p.k]] || 0) + 1;
    });
    r *= (1 + 0.15 * (p.l - 1)) * wxMul(p.k);
    if (!r) return;
    if (p.k === 'tower') {
      p.made = (p.made || 0) + (p.w || []).length;
      return;
    }
    if (p.k === 'farm') {
      S.res.food = (S.res.food || 0) + 3 * r;
      p.made = (p.made || 0) + 3 * r;
      // Farmers also bring in ingredients for the pantry (js/ingredients.js), by season.
      ingFind('farm', null, wildNow().se.n, 3 * r * ING_RATE.farm);
      return;
    }
    const per = p.k === 'smithy' ? 3 : 2,
      cost = p.k === 'smithy' ? { ore: 3, wood: 2 } : { herbs: 2, food: 1 };
    p.prog = Math.min(5, (p.prog || 0) + r / per);
    while (p.prog >= 1 && afford(cost)) {
      for (const k in cost) S.res[k] -= cost[k];
      p.prog -= 1;
      p.made = (p.made || 0) + 1;
      if (p.k === 'smithy') S.stash.push(newItem(p.l * 2 + Math.floor((S.unlocked || 1) / 2)));
      else S.res.potion = (S.res.potion || 0) + 1;
    }
  });
  const L = S.lodge;
  if (L && L.hp <= 0) L.fedOK = false;
  else if (L) {
    const rs = L.rooms.filter(Boolean).length,
      f = Math.min(rs, chefCap());
    if ((S.res.food || 0) >= f) {
      S.res.food -= f;
      L.fedOK = true;
    } else L.fedOK = false;
  }
}
export function workHtml() {
  const p = S.plots[UI.wk];
  if (!p || !JOB[p.k])
    return '<div class="sth"><h2 style="margin:0">Building gone</h2><button class="chip" id="wkb">‹ Back to town</button></div>';
  const J = JOB[p.k],
    B = BLD[p.k],
    ws = (p.w || []).map(n => (S.bench || []).find(c => c.name === n)).filter(Boolean),
    sl = slots(p),
    rate = ws.reduce((a, c) => a + wSpeed(c, JSK[p.k]), 0) * (1 + 0.15 * (p.l - 1)) * wxMul(p.k);
  let h = `<div class="sth"><h2 style="margin:0">${B.e} ${B.n} · Lv ${p.l}</h2><button class="chip" id="wkb">‹ Back to town</button></div><p class="syp">${J.info}</p>`;
  if (UI.wmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.wmsg}</div>`;
  h += `<div class="lgs"><div><b>${ws.length}/${sl}</b><small>Workers</small></div><div><b>${J.rate(rate)}</b><small>Output</small></div><div><b>${J.made(p)}</b><small>Made so far</small></div></div>`;
  h +=
    `<h2>${J.t}s</h2><div class="party">` +
    Array.from({ length: sl }, (_, i) => {
      const c = ws[i],
        on = UI.wsel === i ? 'on' : '';
      return c
        ? `<button class="ch ${on}" data-ws="${i}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${J.e} ${SKL[JSK[p.k]].n} ${wRank(c, JSK[p.k])}</small></button>`
        : `<button class="ch rm empty ${on}" data-ws="${i}"><div class="ic">${J.e}</div><small>Hire ${an(J.t)}</small></button>`;
    }).join('') +
    '</div>';
  if (UI.wsel != null) {
    const c = ws[UI.wsel];
    if (c)
      h += `<div class="dt"><b>${c.name}</b> has ${Math.floor((c.sk || {})[JSK[p.k]] || 0)} hours of ${SKL[JSK[p.k]].n.toLowerCase()} experience (level ${jLv(c, JSK[p.k])} of 10).<button class="cta" data-wa="fire">Relieve worker</button></div>`;
    else {
      const el = expEligible().filter(c => p.k !== 'tower' || TOWER.classes.includes(c.cls));
      h += `<div class="dt"><b>Choose ${an(J.t)}</b>${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-wh="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${fearful(c) ? '😨 ' : ''}${resolve(c).n}</small></button>`).join('')}</div>` : `<p class="syp">${p.k === 'tower' ? 'No free reserve mages. Summon a mage, or relieve one from another job.' : 'No free reserve champions. Summon more, or relieve a chef or worker.'}</p>`}</div>`;
    }
  }
  if (p.k === 'tower')
    h +=
      '<h2>Tower wings</h2><div class="twg">' +
      TOWER.wings
        .map(w => {
          const st = !w.live ? '🚧 Planned' : p.l >= w.lv ? '✓ Open' : '🔒 Tower Lv ' + w.lv;
          return `<div class="tw ${w.live && p.l >= w.lv ? 'on' : ''}"><span>${w.e}</span><div><b>${w.n}</b><small>${w.d}</small></div><em>${st}</em></div>`;
        })
        .join('') +
      '</div><p class="syp">The tower is still a blueprint: planned wings will open in future updates.</p>' +
      enchHtml(p, ws);
  return (
    h +
    `<p class="syp">Only reserve champions can work. Higher-star champions work faster, and workers speed up with experience: their skill rises a level every 24 hours worked, up to level 10.${sl < 3 ? ' Upgrade this building to open more worker slots.' : ''}</p>`
  );
}
// The tower's best enchanter right now, and the success chance of a rune of element r.
function enchChance(ws, r) {
  if (!ws.length) return 0;
  const best = ws.reduce((a, c) => (jLv(c, 'arcane') > jLv(a, 'arcane') ? c : a)),
    m = ws.some(c => c.el === r && jLv(c, 'arcane') === jLv(best, 'arcane')) ? ENCHANT.match : 0;
  return Math.min(ENCHANT.max, ENCHANT.base + ENCHANT.perLv * (jLv(best, 'arcane') - 1) + m);
}
const enchCost = it => ({
  gold: Math.round(ENCHANT.gold[0] + ENCHANT.gold[1] * it.p),
  ore: Math.round(ENCHANT.ore[0] + ENCHANT.ore[1] * it.p),
});
function enchHtml(p, ws) {
  const W = TOWER.wings.find(w => w.k === 'enchant');
  if (!W || p.l < W.lv || p.hp <= 0) return '';
  S.stash = S.stash || [];
  const gear = S.stash.map((it, i) => [it, i]).filter(([it]) => !isCon(it));
  let h = `<h2>✨ Enchanting</h2><p class="syp">Pick gear from the stash, then a rune. Move equipped gear to the stash first. A new rune replaces the old one.</p>`;
  if (!ws.length) return h + '<p class="syp">An apprentice must be studying here to enchant.</p>';
  if (!gear.length) return h + '<p class="syp">No gear in the stash.</p>';
  h += `<div class="slots five">${gear.map(([it, i]) => `<button class="sl ${UI.esel === i ? 'on' : ''}" data-en="${i}"${gradeCss(it)}><b>${itemIcon(it)}</b><small>${itemSub(it)}</small></button>`).join('')}</div>`;
  const it = S.stash[UI.esel];
  if (UI.emsg) h += `<div class="dt" style="margin:8px 0 0">${UI.emsg}</div>`;
  if (!it || isCon(it)) return h;
  h += `<div class="dt" style="margin-top:8px"><b>${itemIcon(it)} ${it.n}</b> · power +${it.p}${it.r ? '<br>Now: ' + runeTxt(it) : ''}<div class="erun">${Object.keys(
    ENCHANT.rune,
  )
    .map(
      r =>
        `<button class="chip ${UI.erune === r ? 'on' : ''}" data-er="${r}">${ELS[r].e} ${ELS[r].n}</button>`,
    )
    .join('')}</div>`;
  if (UI.erune) {
    const c = enchCost(it);
    h += `<p class="syp" style="margin:6px 0">${runeTxt({ ...it, r: UI.erune })}<br>Cost: ${Object.keys(
      c,
    )
      .map(k => RESI[k] + ' ' + c[k])
      .join(
        ' · ',
      )} · Success ${Math.round(enchChance(ws, UI.erune) * 100)}%</p><button class="cta" data-ea="go" ${afford(c) ? '' : 'disabled'}>Inscribe rune</button>`;
  }
  return h + '</div>';
}
export function bindWork(el) {
  const p = S.plots[UI.wk],
    go = () => {
      save();
      draw();
    };
  el.querySelector('#wkb').onclick = () => {
    UI.tab = 'town';
    UI.wsel = null;
    UI.wmsg = '';
    draw();
  };
  if (!p) return;
  el.querySelectorAll('[data-ws]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.ws;
        UI.wsel = UI.wsel === i ? null : i;
        UI.wmsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-wh]').forEach(
    b =>
      (b.onclick = () => {
        p.w = (p.w || []).concat(b.dataset.wh);
        UI.wmsg = b.dataset.wh + ' started work as ' + an(JOB[p.k].t) + '.';
        UI.wsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-en]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.en;
        UI.esel = UI.esel === i ? null : i;
        UI.erune = null;
        UI.emsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-er]').forEach(
    b =>
      (b.onclick = () => {
        UI.erune = b.dataset.er;
        draw();
      }),
  );
  el.querySelectorAll('[data-ea]').forEach(
    b =>
      (b.onclick = () => {
        const it = S.stash[UI.esel],
          ws = (p.w || []).map(n => (S.bench || []).find(c => c.name === n)).filter(Boolean),
          c = it && enchCost(it);
        if (!it || !UI.erune || !afford(c) || !ws.length) return;
        for (const k in c) S.res[k] -= c[k];
        if (rand() < enchChance(ws, UI.erune)) {
          it.r = UI.erune;
          UI.emsg = `✨ The ${ELS[UI.erune].n.toLowerCase()} rune took hold on ${it.n}.`;
        } else UI.emsg = `💨 The rune fizzled. ${it.n} is unharmed, but the materials are spent.`;
        go();
      }),
  );
  el.querySelectorAll('[data-wa]').forEach(
    b =>
      (b.onclick = () => {
        const n = (p.w || [])[UI.wsel];
        p.w = (p.w || []).filter(x => x !== n);
        UI.wmsg = n + ' stopped working.';
        UI.wsel = null;
        go();
      }),
  );
}
export const maxHp = p => 100 + 40 * (p.l - 1),
  lodgeMax = L => 200 + 100 * (L.lv - 1),
  lodgeBase = L => (L.lv >= 2 ? lodgeCost(L.lv) : { wood: 100, stone: 70 });
export function repCost(base, hp, mx) {
  const f = (0.5 * (mx - hp)) / mx,
    o = {};
  for (const r in base) {
    const v = Math.ceil(base[r] * f);
    if (v > 0) o[r] = v;
  }
  return o;
}
export function hpFix() {
  S.plots.forEach(p => {
    if (p && p.hp == null) p.hp = maxHp(p);
  });
  if (S.lodge && S.lodge.hp == null) S.lodge.hp = lodgeMax(S.lodge);
}
const hpCol = f => (f > 0.6 ? '#3f9a62' : f > 0.3 ? '#d9a43a' : '#c4553c');
export function hpBarHtml(h, m) {
  const f = Math.max(0, h) / m;
  return `<div class="mr"><span class="mi" aria-hidden="true">❤️</span><span class="mb"><i style="width:${100 * f}%;background:${hpCol(f)}"></i><em>Health ${Math.round(h)}/${m}</em></span></div>`;
}
export const hpMini = (h, m) =>
  `<i class="hpb" aria-hidden="true"><i style="width:${(100 * Math.max(0, h)) / m}%;background:${hpCol(h / m)}"></i></i>`;
export function calcB() {
  S.b = {
    forge: 0,
    barracks: 0,
    workshop: 0,
    farm: 0,
    smithy: 0,
    apoth: 0,
    watch: 0,
    memorial: 0,
    tower: 0,
  };
  S.plots.forEach(p => {
    if (p && p.hp > 0) S.b[p.k] = (S.b[p.k] || 0) + p.l;
  });
}
