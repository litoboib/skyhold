// The route chart and the two doors into it, on foot and on Stonebridge's map.
import { t } from './text.js';
import { S } from './core.js';
import { R } from './raid.js';
import { roadWalk } from './road.js';
import { MAP_BUTTONS, WALK_BUTTONS } from './buttons.js';
import {
  roadCalm,
  roadGate,
  roadName,
  roadNear,
  roadOpen,
  roadReady,
  roadSetOut,
  roadTravel,
  roadTrial,
  trail,
} from './road.js';

const images = [
  'M3 27h26M7 27V7m0 10L3 12m4 2 5-6m4 19V4m0 14-5-5m5 1 5-6m4 19V7m0 13-5-6m5 1 4-6',
  'M3 26h26L21 16h5L16 4 6 16h5ZM16 26v4',
  'M3 28V7h4v5h4V7h10v5h4V7h4v21H20v-6a4 4 0 0 0-8 0v6Z',
  'M10 11a6 6 0 1 1 9 5q-3 2-3 5m0 5v1',
];
function point(i, here, atGate) {
  const open = roadOpen(i),
    reached = open || i <= Math.max(here, S.road?.reached ?? -1),
    next = !reached && i === Math.max(here, S.road?.reached ?? -1) + 1;
  const state = i === here && !atGate ? 'here' : reached ? 'reached' : next ? 'next' : 'unknown';
  const jump = atGate && open && roadReady();
  return `<button class="${state}" data-stop="${i}" ${jump ? '' : 'disabled'}>
 <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${images[reached || next ? i : 3]}"/></svg>
 <b>${reached || next ? roadName(i) : t('field.road.unknown')}</b><small>${state === 'unknown' ? '&nbsp;' : t('field.road.' + (jump ? 'travel' : state))}</small></button>`;
}
function chart() {
  if ((!R?.road && !roadGate(trail.gate)) || document.getElementById('roadChart')) return false;
  const atGate = !R;
  if (!atGate && (!R.road || R.over)) return false;
  const here = atGate ? Math.max(S.road?.reached ?? -1, ...(S.road?.circles || [])) : R.road.i;
  const d = document.createElement('dialog');
  d.id = 'roadChart';
  d.setAttribute('aria-labelledby', 'roadTitle');
  const ready = roadReady(),
    fork = !atGate && R.map.fork,
    side = !atGate && R.map.zone?.name,
    // (An area on trial joins nothing: it has no place on the road's chart, only its own name and ways.)
    trial = atGate ? roadTrial() : R.road.trial,
    words = !atGate && R.map.words;
  d.innerHTML = `<header><span>${t('sbm.gate.' + trail.gate)}</span><h2 id="roadTitle">${t(trial ? 'field.road.' + trial : 'field.road.path')}</h2><button data-do="close" aria-label="${t('field.road.close')}">×</button></header>
 ${
   trial
     ? ''
     : `<section><svg class="roadLine" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="M167 61 C300 61 370 39 500 39 S700 61 833 61"/></svg>
 ${trail.points.map((_, i) => point(i, here, atGate)).join('')}</section>`
 }
 <footer><span>${t(trial && atGate ? (ready ? 'field.road.trial' : 'field.road.need') : side ? 'field.road.sideHint.' + side : fork ? 'field.road.fork' : atGate && !ready ? 'field.road.need' : atGate && S.road?.circles.length ? 'field.road.jump' : 'field.road.guide')}</span>
 ${atGate ? `<button data-do="go" ${ready ? '' : 'disabled'}>${t('field.road.set')}</button>` : `<button data-do="circle">${t('field.road.walk')}</button><button data-do="exit">${t(fork ? 'field.road.' + ((words && words.west) || 'west') : 'field.road.exit')}</button>${fork ? `<button data-do="east">${t('field.road.' + ((words && words.east) || 'east'))}</button>` : ''}${side ? `<button data-do="side">${t('field.road.side.' + side)}</button>` : ''}`}</footer>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  d.onclick = e => {
    const b = e.target instanceof Element && e.target.closest('button');
    if (!b || b.disabled) return;
    d.close();
    d.remove();
    if (b.dataset.do === 'close') return;
    if (atGate) roadSetOut(Number(b.dataset.stop ?? -1));
    else if (R?.road && !R.over) {
      roadWalk(b.dataset.do === 'circle', b.dataset.do === 'east', b.dataset.do === 'side');
    }
  };
  d.showModal();
  return false;
}
MAP_BUTTONS.on('road', chart);
WALK_BUTTONS.on('road', chart);
export function roadHud() {
  const i = R.road.i,
    trial = R.road.trial,
    exit = roadNear(R.map.exit),
    home =
      roadNear(R.map.circle) ||
      roadNear(R.map.entrance) ||
      (exit && (!!trial || i === trail.areas.length - 1));
  const top = document.getElementById('rtop');
  if (top)
    top.onclick = e => {
      if (!(e.target instanceof Element) || !R?.road) return;
      const key = e.target.closest('button')?.dataset.road;
      if (key === 'map') chart();
      if (key === 'home' || key === 'next') roadTravel(key === 'home');
    };
  const button = (key, label) => `<button data-road="${key}">${label}</button>`;
  return `<b>${roadName(i)}</b>${button('map', t('field.road.map'))}${!roadCalm() ? (exit || home ? t('field.road.lock') : '') : (home ? button('home', t('field.road.home')) : '') + (exit && !trial ? button('next', t('field.road.go', { name: roadName(i + 1) })) : '')}`;
}
