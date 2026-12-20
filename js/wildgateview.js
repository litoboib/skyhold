// The Wildgate screen: zones, expeditions and the pantry. Rules live in wildgate.js.
import { t } from './text.js';
import { ING_BY, INGREDIENTS } from './ingredients.js';
import { S, dur } from './core.js';
import { SKI, SKN } from './life.js';
import { ico } from './unitsview.js';
import { UI } from './dom.js';
import { draw } from './ui.js';
import {
  HR,
  UQ,
  WO,
  WP,
  expEligible,
  gLv,
  haul,
  rI,
  rN,
  sendExp,
  wildNow,
  zById,
} from './wildgate.js';
import { worldNow } from './clock.js';

// The pantry: every ingredient, found or not yet, grouped by how it is found.
export function pantryHtml() {
  S.ing = S.ing || {};
  return `<h2>${t('wild.pantry')}</h2>${Object.entries(ING_BY)
    .map(
      ([by, label]) =>
        `<p class="syp" style="margin:8px 0 4px"><b>${label}</b></p><div class="lgs">${Object.entries(
          INGREDIENTS,
        )
          .filter(([, I]) => I.by === by)
          .map(([id, I]) => {
            const n = (S.ing || {})[id] || 0;
            return `<div title="${I.d}"><b>${n ? I.e : '❔'} ${n}</b><small>${n ? I.n : t('wild.undiscovered')}${I.season ? ' · ' + I.season.join(', ') : ''}</small></div>`;
          })
          .join('')}</div>`,
    )
    .join('')}<p class="syp">${t('wild.pantryAbout')}</p>`;
}
export function wildHtml() {
  return wildBody() + matsCollection() + pantryHtml();
}
export function bindWild(el) {
  el.querySelector('#wdb').onclick = () => {
    UI.tab = 'town';
    draw();
  };
  el.querySelectorAll('[data-wt]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.wt;
        UI.wsT = UI.wsT.includes(n)
          ? UI.wsT.filter(x => x !== n)
          : UI.wsT.length < 3
            ? UI.wsT.concat(n)
            : UI.wsT;
        draw();
      }),
  );
  el.querySelectorAll('[data-wd]').forEach(
    b =>
      (b.onclick = () => {
        UI.wsD = +b.dataset.wd;
        draw();
      }),
  );
  const g = el.querySelector('#wgo');
  if (g)
    g.onclick = () => {
      if (sendExp(UI.wsT, UI.wsD)) UI.wsT = [];
    };
}
export function matsCollection() {
  const mats = (S.mats = S.mats || {});
  return `<h2>${t('wild.mats')}</h2><div class="lgs">${Object.entries(UQ)
    .map(([id, u]) => {
      const n = mats[id] || 0;
      return `<div><b>${n ? u.e : '❔'} ${n}</b><small>${n ? u.n : t('wild.undiscovered')} · ${u.s}</small></div>`;
    })
    .join('')}</div><p class="syp">${t('wild.matsAbout')}</p>`;
}
export function wildArt(w) {
  const o = w.open;
  return `<rect x="26" y="58" width="48" height="6" rx="2" fill="#6f6c80"/><path d="M30 60V34a20 20 0 0 1 40 0v26h-8V36a12 12 0 0 0-24 0v24z" fill="#8d8aa3"/><path d="M38 60V36a12 12 0 0 1 24 0v24z" fill="${o ? w.se.c : '#2a3a33'}"/>${o ? '<circle cx="45" cy="44" r="2" fill="#d9ffd9"/><circle cx="54" cy="51" r="1.6" fill="#d9ffd9"/>' : ''}<path d="M31 40c-5-2-6 6-2 8M69 44c5-1 5 7 1 8M40 22c-3-5 4-7 6-3" stroke="${w.se.v}" stroke-width="2.4" fill="none"/>`;
}
/** @param {Champion} c */
function skillHint(c, z) {
  return [...new Set(z.sk.map(x => x[0]))].map(k => SKI[k] + gLv(c, k)).join(' ');
}
export function wildBody() {
  const w = wildNow(),
    now = worldNow();
  let h = `<div class="sth"><h2 style="margin:0">${t('wild.title')}</h2><button class="chip" id="wdb">${t('wild.backToTown')}</button></div><p class="syp">${t('wild.about', { every: WP, open: WO })}</p>`;
  h += `<div class="hcard"><h3>${w.open ? w.z.e + ' ' + w.z.n : t('wild.closed')}</h3><p class="pd" style="margin:0">${w.open ? t('wild.openNow', { left: `<b>${dur(w.left)}</b>`, about: w.z.d, rare: UQ[w.z.u].e + ' ' + UQ[w.z.u].n }) : t('wild.next', { zone: w.nz.e + ' ' + w.nz.n, left: `<b>${dur(w.left)}</b>` })}</p></div>`;
  h += `<p class="syp">${t('wild.season', { season: `${w.se.e} <b>${w.se.n}</b>`, next: w.next.e + ' ' + w.next.n, left: dur(w.sLeft) })}</p>`;
  if (S.lastExp) h += `<div class="dt">${S.lastExp}</div>`;
  if (S.exp) {
    const e = S.exp,
      pc = Math.min(100, (100 * (now - e.start)) / (e.end - e.start));
    return (
      h +
      `<h2>${t('wild.out')}</h2><div class="dt">${t(e.team.length > 1 ? 'wild.gatheringMany' : 'wild.gatheringOne', { team: e.team.join(', '), zone: zById(e.z).n })}<div class="hb" style="height:8px;margin:8px 0"><i style="width:${pc}%;background:#4f9a63"></i></div>${t('wild.backIn', { left: `<b>${dur(e.end - now)}</b>` })}</div>`
    );
  }
  if (!w.open) return h + `<p class="syp">${t('wild.comeBack')}</p>`;
  const el = expEligible();
  UI.wsT = UI.wsT.filter(n => el.some(c => c.name === n));
  h +=
    `<h2>${t('wild.team')}</h2>` +
    (el.length
      ? `<div class="party">${el
          .map(c => {
            const on = UI.wsT.includes(c.name);
            return `<button class="ch ${on ? 'on' : ''}" data-wt="${c.name}" aria-pressed="${on}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${skillHint(c, w.z)}</small></button>`;
          })
          .join('')}</div>`
      : `<p class="syp">${t('wild.noneFree')}</p>`);
  const mx = Math.floor(w.left / HR),
    opts = [1, 2, 3].filter(x => x <= mx);
  if (!opts.length) opts.push(0);
  if (!opts.includes(UI.wsD)) UI.wsD = opts[opts.length - 1];
  h += `<h2>${t('wild.howLong')}</h2><div class="chips">${opts.map(x => `<button class="chip ${UI.wsD === x ? 'on' : ''}" data-wd="${x}">${x ? t(x > 1 ? 'wild.hours' : 'wild.hour', { n: x }) : t('wild.untilClose', { left: dur(w.left) })}</button>`).join('')}</div>`;
  const team = el.filter(c => UI.wsT.includes(c.name)),
    est = haul(team, w.z, UI.wsD || w.left / HR);
  return (
    h +
    `<div class="dt"><b>${t('wild.haul')}</b><p class="syp" style="margin:4px 0 0">${
      team.length
        ? Object.keys(est)
            .map(
              r =>
                `${rI(r)} ~${Math.max(r.startsWith('u:') ? 0 : 1, Math.round(est[r]))} ${r.startsWith('u:') ? rN(r) : rN(r).toLowerCase()}`,
            )
            .join(' · ')
        : t('wild.pick')
    }</p><button class="cta" id="wgo" ${team.length ? '' : 'disabled'}>${t('wild.send')}</button><p class="syp">${t('wild.skills', { skills: Object.values(SKN).join(', ').toLowerCase() })}</p></div>`
  );
}
