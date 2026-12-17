// Town defenses: walls, guards, patrols, and the dungeon breaking open.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { BREAK } from './dungeons.js';
import { RESI } from './life.js';
import { S, UI, afford, allC, pick, rand, save } from './core.js';
import { ico, resolve } from './units.js';
import { lodgeFix } from './lodge.js';
import { calcB, hpFix, jLv } from './town.js';
import { expEligible, isOut, isWorker } from './wildgate.js';
import { matsHtml } from './map.js';
import { draw } from './ui.js';

export const watchN = () => S.plots.filter(p => p && p.k === 'watch' && p.hp > 0).length,
  gSlots = () => 3 + 2 * watchN();
export const isGuard = n => !!S.def && S.def.guards.some(g => g.n === n);
// Guards fight harder in dungeon break battles: a share added to their health and attack.
/** @param {Champion} c */
export const gBonus = (c, g) => (BREAK.guard + 0.01 * (jLv(c, 'guard') - 1)) * (g.pat ? 0.5 : 1);
export const dmul = () => Math.max(0.4, (1 - 0.08 * S.def.wall) * (1 - 0.04 * (S.b.watch || 0)));
const wallCost = n => ({ wood: 40 * n, stone: 80 * n, gold: 20 * n });
export function defFix() {
  S.def = S.def || { wall: 0, guards: [], found: {} };
  const bn = new Set((S.bench || []).map(c => c.name));
  S.def.guards = S.def.guards
    .filter(
      g =>
        bn.has(g.n) &&
        !(S.lodge && S.lodge.chefs.includes(g.n)) &&
        !isOut(g.n) &&
        !S.plots.some(p => p && (p.w || []).includes(g.n)),
    )
    .slice(0, gSlots());
}
const guardEligible = () => expEligible().sort((a, b) => (a.rs ?? 50) - (b.rs ?? 50));
export function defHtml() {
  const D = S.def,
    sl = gSlots(),
    gs = D.guards,
    dm = Math.round((1 - dmul()) * 100);
  let h = `<div class="sth"><h2 style="margin:0">${t('def.title')}</h2><button class="chip" id="dfb">${t('wild.backToTown')}</button></div><p class="syp">${t('def.intro')}</p>`;
  if (UI.dmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.dmsg}</div>`;
  h += `<div class="lgs"><div><b>${t('walk.lv', { l: D.wall })}</b><small>${t('def.walls')}</small></div><div><b>−${dm}%</b><small>${t('def.breakDmg')}</small></div><div><b>${gs.length}/${sl}</b><small>${t('def.guards')}</small></div></div>`;
  h +=
    `<h2>${t('def.guards')}</h2><div class="party">` +
    Array.from({ length: sl }, (_, i) => {
      const g = gs[i],
        c = g && S.bench.find(x => x.name === g.n),
        on = UI.dsel === i ? 'on' : '';
      return c
        ? `<button class="ch ${on}" data-ds="${i}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${t(g.pat ? 'def.patrol' : 'def.watch')} · +${Math.round(gBonus(c, g) * 100)}%</small></button>`
        : `<button class="ch rm empty ${on}" data-ds="${i}"><div class="ic">🛡️</div><small>${t('def.post')}</small></button>`;
    }).join('') +
    '</div>';
  if (UI.dsel != null) {
    const g = gs[UI.dsel],
      c = g && S.bench.find(x => x.name === g.n);
    if (c)
      h += `<div class="dt">${t(g.pat ? 'def.isPatrol' : 'def.isWatch', { name: c.name })}<button class="cta" data-da="mode">${t(g.pat ? 'def.toWatch' : 'def.toPatrol')}</button><button class="cta" data-da="fire">${t('def.relieve')}</button></div>`;
    else {
      const el = guardEligible();
      h += `<div class="dt"><b>${t('def.choose')}</b>${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-dh="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${resolve(c).e} ${resolve(c).n}</small></button>`).join('')}</div><p class="syp">${t('def.goodGuards')}</p>` : `<p class="syp">${t('work.noneFree')}</p>`}</div>`;
    }
  }
  const f = D.found || {},
    fk = Object.keys(f);
  if (fk.length)
    h += `<p class="syp">${t('def.found', { list: fk.map(r => `${RESI[r]} ${f[r]}`).join(' ') })}</p>`;
  h += `<p class="syp">${t('def.posts', { n: sl })}</p>`;
  if (D.wall >= 5) h += `<div class="hcard">${t('def.wallsDone')}</div>`;
  else {
    const n = D.wall + 1,
      c = wallCost(n);
    h += `<div class="hcard"><h3>${t('def.wallTo', { lv: n })}</h3><p class="pd">${t('def.wallNote')}</p>${matsHtml(c)}<button class="pb" data-da="wall" ${afford(c) && !UI.busy ? '' : 'disabled'}>${t('def.build')}</button></div>`;
  }
  return h;
}
export function bindDef(el) {
  const D = S.def,
    go = () => {
      save();
      draw();
    };
  el.querySelector('#dfb').onclick = () => {
    UI.tab = 'town';
    UI.dsel = null;
    UI.dmsg = '';
    draw();
  };
  el.querySelectorAll('[data-ds]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.ds;
        UI.dsel = UI.dsel === i ? null : i;
        UI.dmsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-dh]').forEach(
    b =>
      (b.onclick = () => {
        D.guards.push({ n: b.dataset.dh, pat: false });
        UI.dmsg = t('def.posted', { name: b.dataset.dh });
        UI.dsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-da]').forEach(
    b =>
      (b.onclick = () => {
        const a = b.dataset.da,
          g = D.guards[UI.dsel];
        if (a === 'mode' && g) {
          g.pat = !g.pat;
          UI.dmsg = t(g.pat ? 'def.setOut' : 'def.standing', { name: g.n });
        } else if (a === 'fire' && g) {
          D.guards.splice(UI.dsel, 1);
          UI.dmsg = t('def.relieved', { name: g.n });
          UI.dsel = null;
        } else if (a === 'wall') {
          const n = D.wall + 1,
            c = wallCost(n);
          if (UI.busy || n > 5 || !afford(c)) return;
          for (const r in c) S.res[r] -= c[r];
          D.wall = n;
          UI.dmsg = t('def.raised', { n });
        }
        go();
      }),
  );
}
export const DAY = 864e5,
  LIMIT = 5 * DAY;
export function left() {
  const ms = Math.max(0, LIMIT - (Date.now() - S.clearedAt));
  return (
    Math.floor(ms / DAY) +
    'd ' +
    Math.floor((ms % DAY) / 36e5) +
    'h ' +
    Math.floor((ms % 36e5) / 6e4) +
    'm'
  );
}
// When the break timer runs out, monsters invade (startDefense in raid.js). Breaks that happened
// while the game was closed wait in S.breakQ and are fought one after another.
export function checkBreak() {
  if (!S.started || UI.busy || !S.clearedAt) return false;
  lodgeFix();
  hpFix();
  defFix();
  calcB();
  let n = 0;
  while (Date.now() - S.clearedAt >= LIMIT && n < 6) {
    n++;
    S.clearedAt += LIMIT;
  }
  if (!n) return false;
  S.clearedAt = Math.max(S.clearedAt, Date.now() - LIMIT + DAY);
  S.breakQ = Math.min(6, (S.breakQ || 0) + n);
  save();
  return true;
}
// Champions who defend the town: everyone at home except chefs, workers and explorers.
export const defenders = () =>
  allC().filter(
    c => !isWorker(c.name) && !(S.lodge && S.lodge.chefs.includes(c.name)) && !isOut(c.name),
  );
// What the invaders who got through do: kill residents and damage buildings.
// f: share of the invaders that reached the gate. Returns a sentence for the report.
export function breakDamage(f) {
  if (f <= 0) return '';
  const lost = Math.min(S.pop - 1, Math.ceil(S.pop * BREAK.residents * f)),
    hit = {};
  let ruin = 0;
  S.pop = Math.max(1, S.pop - lost);
  /** @type {{ o: Plot | Lodge, n: string }[]} */
  const tg = [
    ...S.plots.filter(p => p && p.hp > 0).map(p => ({ o: p, n: BLD[p.k].n })),
    ...(S.lodge.hp > 0 ? [{ o: S.lodge, n: t('in.lodge') }] : []),
  ];
  for (let j = 0; j < Math.max(1, Math.round(BREAK.hits * f)) && tg.length; j++) {
    const b = pick(tg),
      d = Math.round((40 + 8 * S.unlocked) * (0.7 + rand() * 0.6) * dmul()),
      rd = Math.min(b.o.hp, d);
    b.o.hp -= rd;
    hit[b.n] = (hit[b.n] || 0) + rd;
    if (b.o.hp <= 0) {
      ruin++;
      tg.splice(tg.indexOf(b), 1);
    }
  }
  const parts = Object.keys(hit).map(k => t('def.took', { name: k, n: hit[k] }));
  if (ruin) parts.push(t(ruin > 1 ? 'def.wreckedMany' : 'def.wreckedOne', { n: ruin }));
  return (
    t(lost === 1 ? 'def.killedOne' : 'def.killedMany', { n: lost }) +
    (parts.length ? '. ' + parts.join(', ') : '') +
    '.'
  );
}
