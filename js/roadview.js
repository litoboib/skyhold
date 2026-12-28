// The route chart and the two doors into it, on foot and on Stonebridge's map.
import { t } from './text.js';
import { S } from './core.js';
import { R } from './raid.js';
import { delveTap } from './delve.js';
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
  trail,
} from './road.js';

const images = [
  'M3 27h26M7 27V7m0 10L3 12m4 2 5-6m4 19V4m0 14-5-5m5 1 5-6m4 19V7m0 13-5-6m5 1 4-6',
  'M3 26h26L21 16h5L16 4 6 16h5ZM16 26v4',
  'M2 23q6-12 16-5t12-3M2 28q6-12 16-5t12-3M9 14a7 7 0 0 1 14 0',
  'M2 27 16 8 30 27ZM16 8V2l10 3-10 2m-4 20 4-10 4 10',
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
 <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${images[reached || next ? i : 5]}"/></svg>
 <b>${reached || next ? roadName(i) : t('road.unknown')}</b><small>${state === 'unknown' ? '&nbsp;' : t('road.' + (jump ? 'travel' : state))}</small></button>`;
}
function chart() {
  if (!roadGate(trail.gate) || document.getElementById('roadChart')) return false;
  const atGate = !R;
  if (!atGate && (!R.road || R.over)) return false;
  const here = atGate ? Math.max(S.road?.reached ?? -1, ...(S.road?.circles || [])) : R.road.i;
  const d = document.createElement('dialog');
  d.id = 'roadChart';
  d.setAttribute('aria-labelledby', 'roadTitle');
  const ready = roadReady();
  d.innerHTML = `<header><span>${t('sbm.gate.' + trail.gate)}</span><h2 id="roadTitle">${t('road.path')}</h2><button data-do="close" aria-label="${t('road.close')}">×</button></header>
 <section><svg class="roadLine" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="M100 61 Q180 61 220 50 T300 39 C390 39 400 61 500 61 S610 39 700 39 810 61 900 61"/></svg>
 ${trail.points.map((_, i) => point(i, here, atGate)).join('')}</section>
 <footer><span>${t(atGate && !ready ? 'road.need' : atGate && S.road?.circles.length ? 'road.jump' : 'road.guide')}</span>
 ${atGate ? `<button data-do="go" ${ready ? '' : 'disabled'}>${t('road.set')}</button>` : `<button data-do="circle">${t('road.walk')}</button><button data-do="exit">${t('road.exit')}</button>`}</footer>`;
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
      const target = R.map[b.dataset.do === 'circle' ? 'circle' : 'exit'];
      delveTap(target.x, target.y, 'step');
    }
  };
  d.showModal();
  return false;
}
MAP_BUTTONS.on('road', chart);
WALK_BUTTONS.on('road', chart);
export function roadHud() {
  const i = R.road.i,
    exit = roadNear(R.map.exit),
    home =
      roadNear(R.map.circle) || roadNear(R.map.entrance) || (exit && i === trail.areas.length - 1);
  const top = document.getElementById('rtop');
  if (top)
    top.onclick = e => {
      if (!(e.target instanceof Element) || !R?.road) return;
      const key = e.target.closest('button')?.dataset.road;
      if (key === 'map') chart();
      if (key === 'home' || key === 'next') roadTravel(key === 'home');
    };
  const button = (key, label) => `<button data-road="${key}">${label}</button>`;
  return `<b>${roadName(i)}</b>${button('map', t('road.map'))}${!roadCalm() ? (exit || home ? t('road.lock') : '') : (home ? button('home', t('road.home')) : '') + (exit ? button('next', t('road.go', { name: roadName(i + 1) })) : '')}`;
}
