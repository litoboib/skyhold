// The Explorers' Guild: where trips into the Mist are planned (who goes, what they pack, the job
// they take: mistOffer() in js/map.js), and what the farms and the old Wildgate left in the stores.
import { t } from './text.js';
import { ING_BY, INGREDIENTS } from './ingredients.js';
import { S, allC } from './core.js';
import { UI, qs } from './dom.js';
import { RARES } from './gatehome.js';
import { act, mistOffer } from './map.js';
import { inMist, restLeft } from './trip.js';
import { thirtyLines, thirtyTold } from './opening.js';
import { townUrl } from './square3dbuild.js';
import { townView } from './townwalk.js';
import { ico } from './unitsview.js';
import { draw } from './ui.js';

// Whether champion c can go: away already, still resting, or ready.
/** @param {Champion} c */
function readiness(c) {
  if (inMist(c.name)) return t('trip.away');
  const rest = restLeft(c);
  return rest ? t('trip.resting', { left: rest }) : t('guild.ready');
}
/** Whether the Guild Master stands in the town, to be talked to: in 3D, where the models are. */
export const masterOut = () => townView() === 'walk' && !!townUrl('npc-guild-master');
// Where the Guild Master does not stand in the town (its map, the single file), the page with the
// thirty names (js/opening.js) is told here.
function thirtyHtml() {
  const who = allC().find(c => c.name === S.walker) || allC()[0],
    lines = !masterOut() && who && thirtyLines(who.name);
  return lines
    ? `<section class="hcard" id="wdthirty"><h3>${t('sq.name.guild')} · ${t('sq.title.guild')}</h3>${lines.map(l => `<p class="pd">“${l}”</p>`).join('')}<button class="chip" id="wdt">${t('open.next')}</button></section>`
    : '';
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
  <section>${mistOffer(S.champs.length > 0)}</section></div>
  ${pantryHtml()}${raresHtml()}`;
}
export function bindGuild(/** @type {HTMLElement} */ el) {
  const go = (/** @type {string} */ tab) => () => {
    UI.tab = tab;
    draw();
  };
  qs(el, '#wdb').onclick = go('town');
  qs(el, '#wdp').onclick = go('party');
  const heard = /** @type {HTMLElement | null} */ (el.querySelector('#wdt'));
  if (heard)
    heard.onclick = () => {
      thirtyTold();
      draw();
    };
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
