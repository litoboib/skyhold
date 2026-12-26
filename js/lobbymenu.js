// The lobby's menu bar along the bottom: Champions (the champions screen), Party, Inventory
// (invview.js) and Recruit. This file draws the Party and Recruit screens.
import { t } from './text.js';
import { PARTY_MAX } from './champions.js';
import { S, save } from './core.js';
import { FORMATIONS, PRIORITIES, formationSlots, partyPlan } from './tactics.js';
import { UI } from './dom.js';
import { allUnits } from './units.js';
import { champCard } from './unitsview.js';
import { act } from './map.js';
import { chamberParts } from './mappanel.js';
import { draw } from './ui.js';
import { playMinLeft, worldNow } from './clock.js';
import { page } from './pages.js';

// The diagrams use the same offsets as the entrance and marching code.
function tacticsPanel(plan, slots) {
  const choices = (key, ids) =>
    ids
      .map(id => {
        const diagram =
          key === 'formation'
            ? `<svg viewBox="-112 -14 224 92" aria-hidden="true">${formationSlots(S.champs, id)
                .map(p => `<circle cx="${p.side}" cy="${p.depth}" r="11"/>`)
                .join('')}</svg>`
            : '';
        return `<button type="button" data-plan="${key}" data-choice="${id}" aria-pressed="${plan[key] === id}" ${UI.busy ? 'disabled' : ''}>${diagram}${t('lobby.tactic.' + id)}</button>`;
      })
      .join('');
  const front = S.champs
    .filter((_, i) => slots[i].depth === 0)
    .map(c => c.name)
    .join(' · ');
  return `<div class="tactics">
    <div class="plan-label" id="form-label">${t('lobby.formation')}</div>
    <div class="plan-options" role="group" aria-labelledby="form-label">${choices('formation', FORMATIONS)}</div>
    <p aria-live="polite">${t('lobby.frontLine', { names: front })}</p>
    <div class="plan-label" id="aim-label">${t('lobby.targeting')}</div>
    <div class="plan-options" role="group" aria-labelledby="aim-label">${choices('priority', PRIORITIES)}</div>
    <p aria-live="polite">${t('lobby.aim.' + plan.priority)}</p>
  </div>`;
}

// Party: the five who go into battle, as tall cards (three above, two below), each with ⓘ (their
// page) and ⇄ (swap them for someone in reserve); the reserve below. Tap a card for their page.
export function partyHtml() {
  const u = allUnits();
  if (!u.length) return `<p class="mnote">${t('lobby.noChampions')}</p>`;
  const plan = partyPlan(S);
  const slots = formationSlots(S.champs, plan.formation);
  const last = Math.max(...slots.map(p => p.depth));
  const row = j =>
    t(slots[j].depth === 0 ? 'lobby.front' : slots[j].depth === last ? 'lobby.rear' : 'lobby.mid');
  const slot = (/** @type {{ c: Champion, loc: string }} */ y, /** @type {number} */ j) =>
    `<div class="pslot">${(y.c.recoveringUntil || 0) > worldNow() ? `<small>🩹 ${t('lobby.hurt', { n: playMinLeft(y.c.recoveringUntil || 0) })}</small>` : ''}${champCard(y, `class="ccard" data-pu="${j}"`, row(j))}<div class="pbar"><button data-pu="${j}" aria-label="${t('lobby.info', { name: y.c.name })}">ⓘ</button><button data-psw="${j}" aria-label="${t('lobby.swap', { name: y.c.name })}" ${UI.busy || !(S.bench || []).length ? 'disabled' : ''}>⇄</button></div></div>`;
  const party = u.map((y, j) => (y.loc === 'Party' ? slot(y, j) : '')).join(''),
    empty =
      `<div class="pslot"><button class="ccard pempty" data-padd="1" aria-label="${t('units.empty')}">＋</button></div>`.repeat(
        Math.max(0, PARTY_MAX - S.champs.length),
      ),
    bench = u
      .map((y, j) => (y.loc === 'Reserve' ? champCard(y, `class="ccard" data-pu="${j}"`) : ''))
      .join('');
  return `<div class="pwall"><div class="ghead"><h2>${t('units.party')}</h2><span>${t('lobby.partyCount', { n: S.champs.length, max: PARTY_MAX })}</span></div>${party ? tacticsPanel(plan, slots) : ''}<div class="pform">${party}${empty}</div><div class="ghead"><h2>${t('units.reserve')}</h2></div>${bench ? `<div class="cgrid">${bench}</div>` : `<p class="mnote">${t('units.noReserve')}</p>`}<p class="mnote">${t('lobby.partyHow')}</p></div>`;
}
/** @param {HTMLElement} el */
export function bindParty(el) {
  el.querySelectorAll('button[data-plan]').forEach(button => {
    const e = /** @type {HTMLButtonElement} */ (button);
    e.onclick = () => {
      const { plan, choice } = e.dataset;
      if (UI.busy || !choice || (plan !== 'formation' && plan !== 'priority')) return;
      const options = plan === 'formation' ? FORMATIONS : PRIORITIES;
      if (!options.includes(choice) || partyPlan(S)[plan] === choice) return;
      S[plan] = choice;
      save();
      draw();
      el.querySelector(`button[data-choice="${choice}"]`)?.focus({ preventScroll: true });
    };
  });
  const go = (/** @type {number} */ j, /** @type {boolean} */ swap) => {
    UI.usel = j;
    UI.tab = 'units';
    UI.ugrid = swap;
    UI.usw = swap;
    UI.isel = null;
    UI.imsg = '';
    draw();
  };
  el.querySelectorAll('[data-pu]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => go(Number(e.dataset.pu), false);
  });
  el.querySelectorAll('[data-psw]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => go(Number(e.dataset.psw), true);
  });
  el.querySelectorAll('[data-padd]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => {
      UI.tab = 'units';
      UI.ugrid = true;
      UI.usw = false;
      draw();
    };
  });
}
// Recruit: the summoning chamber, as in town.
export function recruitHtml() {
  const { d, body, btn } = chamberParts();
  return `<div class="mpanel"><h2 style="margin:0 0 6px">✨ ${t('bld.chamber')}</h2><p class="pn">${d}</p>${body}<div class="crow">${btn}</div></div>`;
}
/** @param {HTMLElement} el */
export function bindRecruit(el) {
  el.querySelectorAll('[data-act]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => act(e.dataset.act || '');
  });
}

// The Party page (js/pages.js).
page('party', 'partyv', 'tu', el => {
  el.innerHTML = partyHtml();
  bindParty(el);
});

// The Recruit page (js/pages.js).
page('recruit', 'recruitv', '', el => {
  el.innerHTML = recruitHtml();
  bindRecruit(el);
});
