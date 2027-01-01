// The Mist's offer at the Explorers' Guild (js/guildview.js), all of it: the trip under way, or
// what to pack for the next one, how far out it goes and which posting to take along; and at the
// foot of that page the way out, always in sight, with the guild's warning. What a tap on it does
// is at the foot of this file.
import { t } from './text.js';
import { tm } from './mode.js';
import { farPlan } from './findsview.js';
import { foodLasts, tripOdds } from './tripodds.js';
import { farStart } from './farstart.js';
import { previewLoad } from './pack.js';
import { board } from './contracts.js';
import { expeditionPlan, shortage, TOWER_COST, canBuildTower } from './mist.js';
import { TRIP } from './dungeons.js';
import { COST } from './economy.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { townMoney } from './money.js';
import { trip, tripWhy } from './trip.js';
import { mistStatus } from './mist.js';
import { DAY, LIMIT, left } from './defenses.js';
import { worldNow } from './clock.js';
import { fight } from './combat.js';
import { buildWatchtower } from './town.js';
import { MAP_BUTTONS } from './buttons.js';

// The trip under way, with the way to its page, or ''.
export function tripNow() {
  const out = trip();
  if (!out) return '';
  const m = mistStatus(out);
  return `<p>${t('trip.day', { day: m.day, days: TRIP.days })} · ${t('trip.left', { left: m.left })}</p><button class="pb" data-act="trip">${t('trip.title')}</button>`;
}
// At the Explorers' Guild (js/guildview.js): the trip under way, or what to pack for the next one.
export function mistOffer() {
  const out = tripNow();
  const tower = S.watchtower
    ? `<p>${t('map.mist.towerOn')}</p>`
    : `<button class="pb" data-act="watchtower" ${UI.busy || !canBuildTower(S) ? 'disabled' : ''}>${t('map.mist.tower', { crystals: TOWER_COST.crystals, wood: TOWER_COST.wood })}</button><p>${t('map.mist.towerTip')}</p>`;
  const box = (/** @type {string} */ inside) =>
    `<div class="mistOffer"><b>${t('map.mist.title', { n: townMoney() })}</b>${inside}${tower}</div>`;
  if (out) return box(out);
  const plan = expeditionPlan(S.champs.length, packing);
  const load = previewLoad(S, plan);
  const burden = load.weight > load.capacity ? 'over' : load.heavy ? 'heavy' : 'light';
  const pct = Math.min(100, (100 * load.weight) / Math.max(1, load.capacity));
  const pick = (key, label, active) =>
    `<button type="button" data-act="pack-${key}" aria-pressed="${active}">${label}</button>`;
  const frost = plan.region === 'frost';
  // The dungeon does not wait for them. (A trip takes less than its 7 days of the town's time, as
  // the party's own runs faster asleep: how much less nobody knows yet, so this says "may".)
  const breakFirst = LIMIT - (worldNow() - S.clearedAt) < TRIP.days * DAY;
  // The first meal they would miss, and whether they last until they are pulled home.
  const food = foodLasts(plan.fed),
    low =
      food === 'full'
        ? ''
        : `<p class="tired">${t(food === 'thin' ? 'map.mist.foodThin' : 'map.mist.foodLow', { day: plan.fed + 1, hours: Math.ceil(100 / TRIP.hunger) })}</p>`;
  return box(`<div class="mistChoices">
        <p><b>${t('far.label')}</b> · ${t('far.tip')}</p>${farPlan(packing)}
        <p>${tm('map.mist.rules', { days: TRIP.days, hours: TRIP.days, rest: TRIP.rest })}</p>
        ${breakFirst ? `<p class="tired">${t('map.mist.break', { left: `<b class="cdv">${left()}</b>` })}</p>` : ''}
        <div class="fedRow"><button type="button" data-act="pack-fed-" aria-label="${t('map.mist.less')}" ${plan.fed <= 1 ? 'disabled' : ''}>−</button><b>${t('map.mist.fed')} · ${plan.fed}</b><button type="button" data-act="pack-fed+" aria-label="${t('map.mist.more')}" ${plan.fed >= TRIP.days ? 'disabled' : ''}>+</button></div>
        <p>${t('map.mist.food', { n: plan.food, have: Math.floor(S.res.food) })}</p>${low}
        <div><span>${t('map.mist.kits')}</span>${[0, 1, 2, 3].map(i => pick('kits' + i, i, plan.kits === i)).join('')}</div>
        <div>${pick('light', (plan.lantern ? '✓ ' : '') + t('map.mist.lantern', { cost: COST.lantern }), plan.lantern)}</div>
        <p>${t('map.mist.night')}</p>
        <label class="packFrame"><input type="checkbox" data-act="pack-frame" ${packing.frame ? 'checked' : ''}><span>${t('packtown.frame')}</span></label>
        <p>${t('map.mist.wood', { n: plan.timber, have: Math.floor(S.res.wood) })}</p>
        <div><span>${t('map.mist.jobs')}</span>${pick('woods', t('map.mist.woods'), !frost)}${pick('frost', t('map.mist.frost'), frost)}</div>
        <p>${t(frost ? 'map.mist.frostTip' : 'map.mist.woodsTip')}</p>
        ${contractChoices()}
        <section class="packForecast ${burden}" aria-live="polite">
          <strong>${t('packtown.load', { weight: load.weight, capacity: load.capacity })}</strong>
          <div aria-hidden="true"><i style="width:${pct}%"></i></div>
          <small>${t('packtown.burden.' + burden)}</small>
        </section>
        <details class="packTips"><summary>${t('packtown.tips')}</summary>
          <p>${t('packtown.weight')}</p><p>${t('packtown.craft')}</p>
          <ul>${['kit', 'lantern', 'repair'].map(k => `<li>${t('packtown.tip.' + k, { n: COST.torch })}</li>`).join('')}</ul>
        </details></div>`);
}
/** Whether the list of postings is open. */
export const posting = { open: false };
function contractChoices() {
  const offers = board(S, packing.region);
  const chosen = offers.find(o => o.kind === packing.contract);
  if (!chosen) packing.contract = '';
  return `<section class="mistBoard">
    <button type="button" data-act="pack-postings" aria-expanded="${posting.open}">${posting.open ? '▾' : '▸'} ${t('board.label')} · ${chosen ? chosen.title : t('board.optional')}</button>
    ${
      posting.open
        ? `<p>${t('board.hint')}</p>
       ${offers
         .map(
           o => `<button type="button" class="mistPosting" data-act="pack-contract-${o.kind}" aria-pressed="${packing.contract === o.kind}">
          <strong>${packing.contract === o.kind ? '✓ ' : ''}${o.title}</strong><em>+${o.reward} ◆</em>
          <small>${o.brief}</small></button>`,
         )
         .join('')}
       <p>${t('board.progress', { jobs: S.contractsDone || 0, scouts: S.scoutsSaved || 0, relics: S.mistRelics || 0 })}</p>`
        : ''
    }
    </section>`;
}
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
  return `<div class="guildgo">${odds ? `<p class="odds ${odds.k}"><b>${odds.k === 'doomed' ? tm('odds.doomed') : t('odds.' + odds.k)}</b> ${(['risky', 'doomed'].includes(odds.why) ? tm : t)('odds.' + odds.why + '.why', { far: t('far.' + plan.far).toLowerCase(), day: plan.fed + 1 })}</p>` : ''}<button class="pb" data-act="mist" ${!full || UI.busy || missing ? 'disabled' : ''}>${missing || t('map.mist.enter', { n: TRIP.days })}</button></div>`;
}

// ---------- what its buttons do (js/buttons.js) ----------
// What to pack, how far out, which posting: the offer is drawn again with the choice made.
MAP_BUTTONS.starting('pack-', (/** @type {string} */ key) => {
  if (key === 'frame') packing.frame = !packing.frame;
  if (key.startsWith('far-')) packing.far = key.slice(4);
  if (key === 'light') packing.lantern = !packing.lantern;
  if (key === 'postings') posting.open = !posting.open;
  if (key.startsWith('contract-')) {
    const kind = key.slice('contract-'.length);
    if (board(S, packing.region).some(o => o.kind === kind))
      packing.contract = packing.contract === kind ? '' : kind;
  }
  if (key === 'woods' || key === 'frost') {
    if (packing.region !== key) packing.contract = '';
    packing.region = key;
  }
  if (key === 'fed-') packing.fed = Math.max(1, packing.fed - 1);
  if (key === 'fed+') packing.fed = Math.min(TRIP.days, packing.fed + 1);
  if (/^kits[0-3]$/.test(key)) packing.kits = Number(key.slice(-1));
});
// The way out into the Mist.
MAP_BUTTONS.on('mist', () => {
  fight(1, { ...packing });
  if (UI.busy) {
    packing.contract = '';
    posting.open = false;
    UI.tab = 'town'; // (where the player comes back to)
  }
  return false;
});
MAP_BUTTONS.on('watchtower', () => !UI.busy && !!buildWatchtower());
