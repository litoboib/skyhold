// What the Explorers' Guild says of the trip being planned (js/map.js holds the plan): how dangerous it
// looks, beside the way out, and what becomes of them on the food they pack.
import { t } from './text.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { TRIP } from './dungeons.js';
import { mistStatus } from './mist.js';
import { trip } from './trip.js';
import { foodLasts, tripOdds } from './tripodds.js';

/** The trip under way, with the way to its page, or ''. */
export function tripNow() {
  const out = trip();
  if (!out) return '';
  const m = mistStatus(out);
  return `<p>${t('trip.day', { day: m.day, days: TRIP.days })} · ${t('trip.left', { left: m.left })}</p><button class="pb" data-act="trip">${t('trip.title')}</button>`;
}
/** The line under the food: '' when it lasts, else the first day without and whether they live. */
export function foodHtml(/** @type {number} */ fed) {
  const lasts = foodLasts(fed);
  if (lasts === 'full') return '';
  const hours = Math.ceil(100 / TRIP.hunger);
  return `<p class="tired">${t(lasts === 'thin' ? 'map.mist.foodThin' : 'map.mist.foodLow', { day: fed + 1, hours })}</p>`;
}
/** The foot of the guild's page, always in sight: how dangerous it looks for these champions this far
 * out, and the button (or `missing`: what is still needed). */
export function goHtml(
  /** @type {{ far: string, fed: number }} */ plan,
  /** @type {string} */ missing,
) {
  const full = S.champs.length > 0,
    odds = full ? tripOdds(S.champs, plan.far, plan.fed) : null,
    parts = { far: t('far.' + plan.far).toLowerCase(), day: plan.fed + 1 };
  return `<div class="guildgo">${odds ? `<p class="odds ${odds.k}"><b>${t('odds.' + odds.k)}</b> ${t('odds.' + odds.why + '.why', parts)}</p>` : ''}<button class="pb" data-act="mist" ${!full || UI.busy || missing ? 'disabled' : ''}>${missing || t('map.mist.enter', { n: TRIP.days })}</button></div>`;
}
