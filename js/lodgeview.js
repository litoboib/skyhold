// The Budget Inn's screen: who sleeps where and what it costs, the kitchen, upgrades. Rules live in
// lodge.js.
import { bowlBind, bowlHtml } from './bowlview.js';
import { PAY } from './economy.js';
import { t } from './text.js';
import { MEALS } from './buildings.js';
import { S, allC, have, save } from './core.js';
import { UI, showPick } from './dom.js';
import { ico } from './unitsview.js';
import { jLv, lodgeMax } from './town.js';
import { jobEligible } from './wildgate.js';
import { draw } from './ui.js';
import {
  INN,
  chefCap,
  elsewhere,
  homeTxt,
  innGuests,
  lodgeCost,
  lodgeRaise,
  lodgeReady,
  lodgeTrips,
  mood,
  sleeps,
} from './lodge.js';
import { matsHtml } from './mappanel.js';
import { purseTxt } from './taxview.js';
import { pickNote, waitNote, waitTxt } from './townview.js';
import { waiting } from './posts.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';
import { hurtTag, theHurt } from './modeview.js';

// A champion under the inn's roof or in its stable: their mood and what is in their purse, of what
// the tax will ask and when.
/** @param {Champion} c */
const sleeper = (c, note = '') =>
  `<div class="ch rm"><div class="ic">${ico(c)}</div><b>${c.name}</b>${hapBar(c)}<small>${purseTxt(c)}</small>${note ? `<small>${note}</small>` : ''}</div>`;
/** Where the happiness of a fed guest settles at an inn of this level. (Nobody is happier than 100.) */
const fedMood = (/** @type {number} */ lv) => Math.min(100, INN.mood.fed + INN.mood.level * lv);
export function lodgeHtml() {
  have(S.lodge);
  const L = S.lodge,
    byN = n => allC().find(c => c.name === n),
    eaters = innGuests().length,
    fedN = L.fedOK === false ? 0 : Math.min(eaters, chefCap()),
    noBed = allC().filter(c => ['stable', 'evening'].includes(sleeps(c))),
    sick = theHurt().filter(c => elsewhere(c) === 'sick'),
    away = allC().filter(c => elsewhere(c) === 'mist');
  let h = `<div class="sth"><h2 style="margin:0">${t('lodge.title', { lv: L.lv })}</h2><button class="chip" id="lgb">${t('wild.backToTown')}</button></div>`;
  h += bowlHtml();
  if (UI.lmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.lmsg}</div>`;
  h += `<div class="lgs"><div><b>◆ ${INN.night}</b><small>${t('lodge.night')}</small></div><div><b>${L.rooms.filter(Boolean).length}/${L.rooms.length}</b><small>${t('lodge.filled')}</small></div><div><b>${fedN}/${eaters}</b><small>${t('lodge.fed')}</small></div></div><p class="syp">${t('lodge.intro', { hour: INN.opens - 12 })}</p>`;
  for (let w = 0; w < L.lv; w++)
    h += `<h2>${t('lodge.wing', { n: w + 1 })}</h2><div class="party">${L.rooms
      .slice(w * INN.beds, (w + 1) * INN.beds)
      .map(n => {
        const c = n && byN(n);
        return c
          ? sleeper(c, elsewhere(c) ? homeTxt(c) : '')
          : `<div class="ch rm empty"><div class="ic">🛏️</div><small>${t('lodge.empty')}</small></div>`;
      })
      .join('')}</div>`;
  if (noBed.length)
    h += `<h2>${t('lodge.noBed')}</h2><div class="party">${noBed.map(c => sleeper(c, homeTxt(c))).join('')}</div><p class="syp">${t('lodge.stableNote', { wage: PAY.day })}</p>`;
  if (sick.length)
    h += `<h2>${t('hurt.sickroom')}</h2><div class="party">${sick.map(c => sleeper(c, hurtTag(c))).join('')}</div><p class="syp">${t('hurt.sickroomNote')}</p>`;
  if (away.length) h += `<p class="syp">${t('trip.away')}: ${away.map(c => c.name).join(', ')}</p>`;
  h += `<p class="syp">${t('lodge.pantry', { food: Math.floor(S.res.food || 0), menu: MEALS[L.lv - 1] })}${L.hp <= 0 ? ' ' + t('bld.lodge.wrecked') : L.fedOK === false ? ' <b>' + t('lodge.hungry') + '</b>' : ''}<br>${t('lodge.fedMood', { n: fedMood(L.lv) })}</p>`;
  h +=
    `<h2>${t('lodge.kitchen')}</h2><p class="syp">${t('lodge.kitchenNote')}</p><div class="party">` +
    Array.from({ length: L.lv }, (_, i) => {
      const n = L.chefs[i],
        c = n && byN(n),
        on = UI.lsel === 'c' + i ? 'on' : '';
      return `<button class="ch ${on}" data-cf="${i}"><div class="ic">${c ? '🧑‍🍳' : '🍳'}</div>${c ? `<b>${c.name}</b><small>${t('lodge.chef', { lv: jLv(c, 'cook') })}</small>` : `<small>${waitTxt(waiting('kitchen').find(p => p.i === i)) || t('lodge.hire')}</small>`}</button>`;
    }).join('') +
    '</div>';
  if (UI.lsel) {
    const n = L.chefs[+UI.lsel.slice(1)];
    if (n)
      h += `<div class="dt">${t('lodge.cooking', { name: n, meal: MEALS[L.lv - 1].toLowerCase() })}<button class="cta" data-la="fire">${t('lodge.relieve')}</button></div>`;
    else {
      const el = jobEligible();
      h += `<div class="dt"><b>${t('lodge.chooseChef')}</b>${waitNote(waiting('kitchen').find(p => 'c' + p.i === UI.lsel))}${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-hc="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div>${pickNote(c)}</button>`).join('')}</div><p class="syp">${t('lodge.chefMoves')} ${t('work.anyone', { wage: PAY.day })}</p>` : `<p class="syp">${t('work.noneFree')}</p>`}</div>`;
    }
  }
  return h + lodgeUp();
}
export function bindLodge(el) {
  have(S.lodge);
  const L = S.lodge,
    go = () => {
      save();
      draw();
    };
  bowlBind(el, draw);
  el.querySelector('#lgb').onclick = () => {
    UI.tab = 'town';
    UI.lsel = null;
    UI.lmsg = '';
    draw();
  };
  el.querySelectorAll('[data-cf]').forEach(
    b =>
      (b.onclick = () => {
        const k = 'c' + b.dataset.cf;
        UI.lsel = UI.lsel === k ? null : k;
        UI.lmsg = '';
        draw();
        if (UI.lsel) showPick(el);
      }),
  );
  el.querySelectorAll('[data-hc]').forEach(
    b =>
      (b.onclick = () => {
        have(UI.lsel);
        const n = b.dataset.hc,
          r = L.rooms.indexOf(n);
        if (r >= 0) L.rooms[r] = null;
        L.chefs[+UI.lsel.slice(1)] = n;
        UI.lmsg = t('lodge.moved', { name: n });
        UI.lsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-la]').forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.la === 'fire') {
          have(UI.lsel);
          const i = +UI.lsel.slice(1);
          UI.lmsg = t('lodge.relieved', { name: L.chefs[i] || '' });
          L.chefs[i] = null;
          UI.lsel = null;
        } else if (b.dataset.la === 'up') {
          if (UI.busy || !lodgeRaise()) return;
          UI.lmsg = t('lodge.upgraded', { n: L.lv });
        }
        go();
      }),
  );
}
/** @param {Champion} c */
export function hapBar(c) {
  const h = Math.round(c.hap ?? 50),
    col = h >= 80 ? '#3f9a62' : h >= 50 ? '#7fb24d' : h >= 25 ? '#d9a43a' : '#c4553c';
  return `<div class="hb" aria-hidden="true"><i style="width:${h}%;background:${col}"></i></div><small>${mood(c).e} ${h}</small>`;
}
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
  if (L.lv >= 5) return `<div class="hcard">${t('lodge.full', { n: L.rooms.length })}</div>`;
  const n = L.lv + 1,
    need = lodgeTrips(n),
    home = Math.min(S.tripsHome || 0, need);
  return `<div class="hcard"><h3>${t('bld.upgrade', { lv: n })}</h3><p class="pd">${t('lodge.upNote', { n, beds: INN.beds, meal: MEALS[n - 1].toLowerCase(), mood: fedMood(n) })}</p><div class="mh">${t('lodge.needs')}</div><div class="mr"><span class="mi" aria-hidden="true">🌀</span><span class="mb ${home >= need ? 'ok' : ''}"><i style="width:${(100 * home) / need}%"></i><em>${t('lodge.trips', { have: home, need })}</em></span></div>${matsHtml(lodgeCost(n)).replace(`<div class="mh">${t('mats.need')}</div>`, '')}${L.hp < lodgeMax(L) ? `<p class="pn">${t('bld.repairFirst')}</p>` : ''}<button class="pb" data-la="up" ${lodgeReady() && !UI.busy ? '' : 'disabled'}>${t('lodge.upgrade')}</button></div>`;
}

// The way to this page from the inn's panel on the Map (js/buttons.js).
MAP_BUTTONS.on('openlg', () => {
  UI.tab = 'lodge';
  UI.msel = null;
  UI.lsel = null;
  UI.lmsg = '';
});

// The inn's page (js/pages.js).
page('lodge', 'lodge', 'tt', el => {
  el.innerHTML = lodgeHtml();
  bindLodge(el);
});
