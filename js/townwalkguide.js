// The town walk's list of places to go to (the Places button): what is on it, how it looks, and what a tap on it does.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { SBP } from './square3dplaces.js';
import { SQ, sqGo, sqLandmark } from './square3d.js';
import { TW } from './townwalk.js';
import { TPROPS } from './townplaces.js';
import { LANDMARKS } from './stonebridgelanes.js';
import { WALK_BUTTONS } from './buttons.js';
import { twPanel } from './townwalkpanel.js';

// A single choice for each service. For repeat stalls and empty lots offer the
// nearest entrance. Plot keys remain stable when a building changes state.
export function destinations() {
  const unique = new Map();
  for (const place of SBP.list) {
    const { q, pr, door } = place;
    const key = q ? (q.empty ? 'empty' : 'place-' + q.key) : 'prop-' + TPROPS.indexOf(pr);
    const distance = Math.hypot(door[0] - SQ.x, door[1] - SQ.z);
    if (unique.has(key) && unique.get(key).distance <= distance) continue;
    const building = q?.key === 'lodge' ? S.lodge : q?.p;
    const damaged = building && building.hp <= 0;
    const name = pr
      ? pr.e + ' ' + pr.n
      : q.p
        ? BLD[q.p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: q.p.l })
        : q.n;
    unique.set(key, {
      key,
      place,
      distance,
      damaged,
      name,
      order: damaged ? 0 : q?.portal ? 1 : pr?.k === 'board' ? 2 : q?.empty ? 5 : q?.p ? 4 : 3,
    });
  }
  if (TW.nearest) return [...unique.values()].sort((a, b) => a.distance - b.distance);
  return [...unique.values()].sort((a, b) => a.order - b.order || a.distance - b.distance);
}
export function guidePanel() {
  const points = [...LANDMARKS];
  if (TW.nearest) {
    const distance = (/** @type {typeof LANDMARKS[number]} */ p) =>
      Math.hypot(SQ.x - p.door[0], SQ.z - p.door[1]);
    points.sort((a, b) => distance(a) - distance(b));
  }
  const landmarks = points
    .map(
      point =>
        `<button class="sqDestination" data-ta="landmark" data-tv="${point.key}">${t(point.key)}</button>`,
    )
    .join('');
  const links = destinations()
    .map(
      ({ key, name, damaged }) =>
        `<button class="sqDestination" data-ta="visit" data-tv="${key}">${damaged ? t('sq.wrecked', { name }) : name}</button>`,
    )
    .join('');
  return `<div class="sqHeading"><b>${t('walk.guide')}</b><button class="sqNearest" data-ta="nearest" aria-pressed="${!!TW.nearest}">${t('walk.nearest')}</button><button data-ta="places" aria-label="${t('walk.closeGuide')}">✕</button></div><details class="sqLandmarks"><summary>${t('sbm.find')}</summary><div class="sqDestinations">${landmarks}</div></details><div class="sqDestinations">${links}</div>`;
}

// ---------- what its buttons do (js/buttons.js); they leave the list open ----------
WALK_BUTTONS.on(
  'nearest',
  () => {
    TW.nearest = !TW.nearest;
    twPanel();
    /** @type {HTMLButtonElement|null} */ (document.querySelector('#tpan .sqNearest'))?.focus({
      preventScroll: true,
    });
  },
  'guide',
);
WALK_BUTTONS.on(
  'landmark',
  v => {
    const point = LANDMARKS.find(p => p.key === v);
    if (point && TW.guide) sqLandmark(point);
  },
  'guide',
);
WALK_BUTTONS.on(
  'visit',
  v => {
    const entry = destinations().find(d => d.key === v);
    if (entry) return sqGo(entry.place, true);
    return twPanel();
  },
  'guide',
);
