// Town screens: a workplace's page (workers, tower wings, enchanting) and health bars. Rules live in town.js.
import { PAY } from './economy.js';
import { t } from './text.js';
import { ELS } from './champions.js';
import { BLD, TOWER } from './buildings.js';
import { JOB, JSK, SKL } from './jobtables.js';
import { ENCHANT } from './gear.js';
import { brewBind, brewHtml } from './brewview.js';
import { RESI } from './life.js';
import { S, afford, allC, save } from './core.js';
import { UI, showPick, tapRepeats } from './dom.js';
import { wxMul } from './weather.js';
import { fearful, resolve } from './units.js';
import { ico } from './unitsview.js';
import { isCon, itemIcon, itemSub, runeTxt } from './inventory.js';
import { gradeCss } from './invview.js';
import { jobEligible } from './wildgate.js';
import { dropPost, waiting } from './posts.js';
import { draw } from './ui.js';
import { an, enchant, enchChance, enchCost, jLv, jobNote, slots, wRank, wSpeed } from './town.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';

// A job's output per hour and its total so far, worded from the plain numbers in JOB.
/** @param {{ x?: number, dec?: number, unit?: string, text?: string }} f @param {number} r */
const jobRate = (f, r) => f.text || ((f.x || 0) * r).toFixed(f.dec || 0) + (f.unit || '');
/** @param {{ floor?: boolean, unit?: string }} f @param {number | undefined} made */
const jobMade = (f, made) => (f.floor ? Math.floor(made || 0) : made || 0) + (f.unit || '');

/** Under a champion who could take a job: resting from a trip, or in the party. */
/** @param {Champion} c */
export const pickNote = c => (jobNote(c) ? `<small><b>${jobNote(c)}</b></small>` : '');
/** On an empty post, and over the list of who could take it: who it waits for (js/posts.js). */
/** @param {Post | undefined} p */
export const waitTxt = p => (p ? t('work.waits', { name: p.n }) : '');
/** @param {Post | undefined} p */
export const waitNote = p => (p ? `<p class="syp">${t('work.waitsNote', { name: p.n })}</p>` : '');
export function workHtml() {
  const p = UI.wk == null ? null : S.plots[UI.wk];
  if (!p || !JOB[p.k])
    return `<div class="sth"><h2 style="margin:0">${t('work.gone')}</h2><button class="chip" id="wkb">${t('wild.backToTown')}</button></div>`;
  const J = JOB[p.k],
    B = BLD[p.k],
    ws = (p.w || []).map(n => allC().find(c => c.name === n)).filter(Boolean),
    aw = waiting('plot', UI.wk ?? -1),
    sl = slots(p),
    rate = J.steady
      ? ws.length
      : ws.reduce((a, c) => a + wSpeed(c, JSK[p.k]), 0) * (1 + 0.15 * (p.l - 1)) * wxMul(p.k);
  let h = `<div class="sth"><h2 style="margin:0">${B.e} ${B.n} · ${t('walk.lv', { l: p.l })}</h2><button class="chip" id="wkb">${t('wild.backToTown')}</button></div><p class="syp">${J.info}</p>`;
  if (UI.wmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.wmsg}</div>`;
  h += `<div class="lgs"><div><b>${ws.length}/${sl}</b><small>${t('work.workers')}</small></div><div><b>${jobRate(J.rate, rate)}</b><small>${t('work.output')}</small></div><div><b>${jobMade(J.made, p.made)}</b><small>${t('work.made')}</small></div></div>`;
  h +=
    `<h2>${J.t}s</h2><div class="party">` +
    Array.from({ length: sl }, (_, i) => {
      const c = ws[i],
        on = UI.wsel === i ? 'on' : '';
      return c
        ? `<button class="ch ${on}" data-ws="${i}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${J.e} ${SKL[JSK[p.k]].n} ${wRank(c, JSK[p.k])}</small></button>`
        : `<button class="ch rm empty ${on}" data-ws="${i}"><div class="ic">${J.e}</div><small>${waitTxt(aw[i - ws.length]) || t('work.hire', { who: an(J.t) })}</small></button>`;
    }).join('') +
    '</div>';
  if (UI.wsel != null) {
    const c = ws[UI.wsel];
    if (c)
      h += `<div class="dt">${t('work.exp', { name: c.name, h: Math.floor((c.sk || {})[JSK[p.k]] || 0), skill: SKL[JSK[p.k]].n.toLowerCase(), lv: jLv(c, JSK[p.k]) })}<button class="cta" data-wa="fire">${t('work.relieve')}</button></div>`;
    else {
      const el = jobEligible().filter(c => p.k !== 'tower' || TOWER.classes.includes(c.cls || ''));
      h += `<div class="dt"><b>${t('work.choose', { who: an(J.t) })}</b>${waitNote(aw[UI.wsel - ws.length])}${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-wh="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${fearful(c) ? '😨 ' : ''}${resolve(c).n}</small>${pickNote(c)}</button>`).join('')}</div>` : `<p class="syp">${t(p.k === 'tower' ? 'work.noMages' : 'work.noneFree')}</p>`}</div>`;
    }
  }
  if (p.k === 'tower')
    h +=
      `<h2>${t('work.wings')}</h2><div class="twg">` +
      TOWER.wings
        .map(w => {
          const st = !w.live
            ? t('work.planned')
            : p.l >= w.lv
              ? t('work.open')
              : t('work.towerLv', { lv: w.lv });
          return `<div class="tw ${w.live && p.l >= w.lv ? 'on' : ''}"><span>${w.e}</span><div><b>${w.n}</b><small>${w.d}</small></div><em>${st}</em></div>`;
        })
        .join('') +
      `</div><p class="syp">${t('work.blueprint')}</p>` +
      enchHtml(p, ws);
  if (p.k === 'apoth') h += brewHtml(p, rate);
  return (
    h +
    `<p class="syp">${t('work.anyone', { wage: PAY.day })} ${t(J.steady ? 'work.steady' : 'work.note')}${sl < 3 && !J.max ? ' ' + t('work.moreSlots') : ''}</p>`
  );
}
export function enchHtml(p, ws) {
  const W = TOWER.wings.find(w => w.k === 'enchant');
  if (!W || p.l < W.lv || p.hp <= 0) return '';
  S.stash = S.stash || [];
  const gear = S.stash.map((it, i) => [it, i]).filter(([it]) => !isCon(it));
  let h = `<h2>${t('ench.title')}</h2><p class="syp">${t('ench.note')}</p>`;
  if (!ws.length) return h + `<p class="syp">${t('ench.noApprentice')}</p>`;
  if (!gear.length) return h + `<p class="syp">${t('ench.noGear')}</p>`;
  h += `<div class="slots five">${gear.map(([it, i]) => `<button class="sl ${UI.esel === i ? 'on' : ''}" data-en="${i}"${gradeCss(it)}><b>${itemIcon(it)}</b><small>${itemSub(it)}</small></button>`).join('')}</div>`;
  const it = UI.esel == null ? null : S.stash[UI.esel];
  if (UI.emsg) h += `<div class="dt" style="margin:8px 0 0">${UI.emsg}</div>`;
  if (!it || isCon(it)) return h;
  h += `<div class="dt" style="margin-top:8px"><b>${itemIcon(it)} ${it.n}</b> · ${t('ench.power', { p: it.p })}${it.r ? '<br>' + t('ench.now', { rune: runeTxt(it) }) : ''}<div class="erun">${Object.keys(
    ENCHANT.rune,
  )
    .map(
      r =>
        `<button class="chip ${UI.erune === r ? 'on' : ''}" data-er="${r}">${ELS[r].e} ${ELS[r].n}</button>`,
    )
    .join('')}</div>`;
  if (UI.erune) {
    const c = enchCost(it);
    h += `<p class="syp" style="margin:6px 0">${runeTxt({ ...it, r: UI.erune })}<br>${t('ench.cost')} ${Object.keys(
      c,
    )
      .map(k => RESI[k] + ' ' + c[k])
      .join(
        ' · ',
      )} · ${t('ench.chance', { p: Math.round(enchChance(ws, UI.erune) * 100) })}</p><button class="cta" data-ea="go" ${afford(c) && it.r !== UI.erune ? '' : 'disabled'}>${t('ench.go')}</button>`;
  }
  return h + '</div>';
}
export function bindWork(el) {
  const p = UI.wk == null ? null : S.plots[UI.wk],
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
  brewBind(el, p, go);
  el.querySelectorAll('[data-ws]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.ws;
        UI.wsel = UI.wsel === i ? null : i;
        UI.wmsg = '';
        draw();
        if (UI.wsel != null) showPick(el);
      }),
  );
  el.querySelectorAll('[data-wh]').forEach(
    b =>
      (b.onclick = () => {
        dropPost(waiting('plot', UI.wk ?? -1)[(UI.wsel ?? 0) - (p.w || []).length]?.n);
        p.w = (p.w || []).concat(b.dataset.wh);
        UI.wmsg = t('work.started', { name: b.dataset.wh, who: an(JOB[p.k].t) });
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
        const it = UI.esel == null ? null : S.stash[UI.esel],
          r = UI.erune,
          got = it && r && !tapRepeats() ? enchant(p, it, r) : null;
        if (got == null || !it || !r) return;
        UI.emsg = got
          ? t('ench.took', { el: ELS[r].n.toLowerCase(), item: it.n })
          : t('ench.fizzled', { item: it.n });
        go();
      }),
  );
  el.querySelectorAll('[data-wa]').forEach(
    b =>
      (b.onclick = () => {
        const n = (p.w || [])[UI.wsel];
        p.w = (p.w || []).filter(x => x !== n);
        UI.wmsg = t('work.stopped', { name: n });
        UI.wsel = null;
        go();
      }),
  );
}
export const hpCol = f => (f > 0.6 ? '#3f9a62' : f > 0.3 ? '#d9a43a' : '#c4553c');
export function hpBarHtml(h, m) {
  const f = Math.max(0, h) / m;
  return `<div class="mr"><span class="mi" aria-hidden="true">❤️</span><span class="mb"><i style="width:${100 * f}%;background:${hpCol(f)}"></i><em>${t('bld.health', { n: Math.round(h), max: m })}</em></span></div>`;
}
export const hpMini = (h, m) =>
  `<i class="hpb" aria-hidden="true"><i style="width:${(100 * Math.max(0, h)) / m}%;background:${hpCol(h / m)}"></i></i>`;

// The way to this page from a building's panel on the Map (js/buttons.js).
MAP_BUTTONS.on('openwk', () => {
  UI.tab = 'work';
  UI.wk = UI.msel;
  UI.msel = null;
  UI.wsel = null;
  UI.esel = UI.erune = null;
  UI.emsg = '';
  UI.wmsg = '';
});

// The workers' page (js/pages.js).
page('work', 'work', 'tt', el => {
  el.innerHTML = workHtml();
  bindWork(el);
});
