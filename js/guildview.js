// The Explorers' Guild: where trips into the Mist are planned (who goes, what they pack, the job
// they take: mistOffer() in js/mapmist.js), and what the farms and the old Wildgate left in the stores.
import { t } from './text.js';
import { ING_BY, INGREDIENTS } from './ingredients.js';
import { S } from './core.js';
import { UI, qs } from './dom.js';
import { RARES } from './gatehome.js';
import { act } from './map.js';
import { mistGo, mistOffer, posting } from './mapmist.js';
import { inMist, restLeft } from './trip.js';
import { thirtyBind, thirtyHtml } from './thirtyview.js';
import { ico } from './unitsview.js';
import { draw } from './ui.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';

// Whether champion c can go: away already, still resting, or ready.
/** @param {Champion} c */
function readiness(c) {
  if (inMist(c.name)) return t('trip.away');
  const rest = restLeft(c);
  return rest ? t('trip.resting', { left: rest }) : t('guild.ready');
}
export function guildHtml() {
  const party = S.champs
    .map(
      c =>
        `<div class="ch"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${readiness(c)}</small></div>`,
    )
    .join('');
  return `<div class="sth"><h2 style="margin:0">${t('guild.title')}</h2><button class="chip" id="wdb">${t('wild.backToTown')}</button></div>
  ${thirtyHtml()}<p class="syp">${t('guild.about')}</p>
  <div class="guild"><section><h2>${t('guild.who')}</h2>${party ? `<div class="party">${party}</div>` : `<p class="syp">${t('portal.empty')}</p>`}<button class="chip" id="wdp">${t('guild.party')}</button></section>
  <section>${mistOffer()}</section></div>
  ${pantryHtml()}${raresHtml()}${mistGo()}`;
}
export function bindGuild(/** @type {HTMLElement} */ el) {
  const go = (/** @type {string} */ tab) => () => {
    UI.tab = tab;
    draw();
  };
  qs(el, '#wdb').onclick = go('town');
  qs(el, '#wdp').onclick = go('party');
  el.querySelectorAll('[data-far]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => act('pack-far-' + e.dataset.far);
  });
  thirtyBind(el, draw);
  el.querySelectorAll('[data-act]').forEach(b => {
    const e = /** @type {HTMLElement} */ (b);
    e.onclick = () => act(e.dataset.act);
  });
}

// The pantry: every ingredient the farms grow, found or not yet, and what is left of the others
// (they came through the Wildgate, so nobody is sent looking for them).
function pantryHtml() {
  const have = S.ing || {};
  return `<h2>${t('wild.pantry')}</h2>${Object.entries(ING_BY)
    .map(([by, label]) => {
      const list = Object.entries(INGREDIENTS).filter(
        ([id, I]) => I.by === by && (by === 'farm' || have[id]),
      );
      return list.length
        ? `<p class="syp" style="margin:8px 0 4px"><b>${label}</b></p><div class="lgs">${list
            .map(([id, I]) => {
              const n = have[id] || 0;
              return `<div title="${I.d}"><b>${n ? I.e : '❔'} ${n}</b><small>${n ? I.n : t('wild.undiscovered')}${I.season && by === 'farm' ? ' · ' + I.season.join(', ') : ''}</small></div>`;
            })
            .join('')}</div>`
        : '';
    })
    .join('')}<p class="syp">${t('wild.pantryAbout')}</p>`;
}
// The rare materials brought back through the Wildgate, while there are any.
function raresHtml() {
  const some = Object.entries(S.mats || {}).filter(([id, n]) => n > 0 && RARES[id]);
  return some.length
    ? `<h2>${t('wild.mats')}</h2><div class="lgs">${some
        .map(([id, n]) => `<div><b>${RARES[id].e} ${n}</b><small>${RARES[id].n}</small></div>`)
        .join('')}</div><p class="syp">${t('wild.matsAbout')}</p>`
    : '';
}

// The ways to this page from the Map (js/buttons.js): Plan a trip, and the notice board's contracts.
MAP_BUTTONS.on('openwild contracts', (_, a) => {
  if (a === 'contracts') posting.open = true;
  UI.tab = 'wild';
  UI.msel = null;
});

// The Explorers' Guild's page (js/pages.js).
page('wild', 'wild', 'tt', el => {
  el.innerHTML = guildHtml();
  bindGuild(el);
});
