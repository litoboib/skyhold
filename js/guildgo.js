// The foot of the guild's page: what the party takes into the Mist and how far out it goes (chosen
// on that page: mistOffer() and act() in js/map.js), and the way out, always in sight.
import { t } from './text.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { TRIP } from './dungeons.js';
import { expeditionPlan, shortage } from './mist.js';
import { farStart } from './farstart.js';
import { trip, tripWhy } from './trip.js';
import { tripOdds } from './tripodds.js';

// How far out the player said, and in which town: a new town, or another save, has not been told.
let told = { town: /** @type {any} */ (null), far: '' };
/** What the player has chosen for the next trip; kept while the game is open. */
export const packing = {
  region: 'woods',
  /** How far out: what the player said, or where such a party starts (js/farstart.js). */
  get far() {
    return told.town === S ? told.far : farStart(S).far;
  },
  set far(far) {
    told = { town: S, far };
  },
  /** Why they start nearer than the far edge; '' once the player has said how far. */
  get farWhy() {
    return told.town === S ? '' : farStart(S).why;
  },
  fed: TRIP.days,
  kits: 0,
  lantern: false,
  frame: false,
  contract: '',
};
/** The way out: how dangerous it looks for these champions this far out, and the button (or what
 * is missing). '' while a party is out. */
export function mistGo() {
  if (trip()) return '';
  const plan = expeditionPlan(S.champs.length, packing),
    full = S.champs.length > 0,
    missing = tripWhy() || shortage(S, plan),
    odds = full ? tripOdds(S.champs, plan.far, plan.fed) : null;
  return `<div class="guildgo">${odds ? `<p class="odds ${odds.k}"><b>${t('odds.' + odds.k)}</b> ${t('odds.' + odds.why + '.why', { far: t('far.' + plan.far).toLowerCase(), day: plan.fed + 1 })}</p>` : ''}<button class="pb" data-act="mist" ${!full || UI.busy || missing ? 'disabled' : ''}>${missing || t('map.mist.enter', { n: TRIP.days })}</button></div>`;
}
