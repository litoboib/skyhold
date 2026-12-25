// Champion wishes (WISH in js/life.js): the furniture they would like, shown in the Units >
// Social tab.

import { t } from './text.js';
import { BLD } from './buildings.js';
import { FURNITURE } from './roomtables.js';
import { S } from './core.js';
import { wishes } from './lodge.js';

const roomName = k =>
  typeof k === 'number'
    ? t('in.the', { name: BLD[S.plots[k]?.k || ''].n.toLowerCase() })
    : t('in.the', { name: t(k === 'lodge' ? 'map.lodge' : 'map.guard') });
/** @param {Champion} c */
export function wishHtml(c) {
  const ws = wishes(c);
  if (!ws.length) return '';
  const k = ws[0].k;
  return `<h2 style="margin:12px 0 6px">${t('in.wishes')}</h2><div class="wishes">${ws
    .map(w => {
      const F = FURNITURE[w.f];
      return `<div class="wish ${w.ok ? 'ok' : ''}"><b>${F.icon || F.e}</b><span>${F.n}<small>${t(w.ok ? 'in.wishOk' : 'in.wishWant', { room: roomName(k) })}</small></span></div>`;
    })
    .join(
      '',
    )}</div><p class="syp">${t('in.wishNote', { name: c.name, room: roomName(k) })} ${ws.every(w => w.ok) ? t('in.allWishes') : ''}</p>`;
}
