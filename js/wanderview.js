// Wanderers on the island map: idle champions stroll its roads, and a tap shows what they found.
// The rules (who wanders, the hourly finds) live in wander.js.
import { t } from './text.js';
import { PERS, WANDER } from './life.js';
import { S, allC, rnd, vpick } from './core.js';
import { UI } from './dom.js';
import { resolve } from './units.js';
import { ico } from './unitsview.js';
import { mood } from './lodge.js';
import { wanderers } from './wander.js';
import { SET } from './settings.js';
import { worldNow } from './clock.js';

// Road network in map percentages, following RD in map.js (the map's y is stretched 1.5×).
const WN = [
  [4, 26.7],
  [24, 26.7],
  [50, 26.7],
  [76, 26.7],
  [96, 26.7],
  [24, 17],
  [50, 17],
  [76, 17],
  [4, 46.3],
  [50, 46.3],
  [96, 46.3],
  [50, 62],
  [50, 82],
];
const WE = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [1, 5],
  [2, 6],
  [3, 7],
  [2, 9],
  [8, 9],
  [9, 10],
  [9, 11],
  [11, 12],
];
const wNext = i => WE.filter(e => e.includes(i)).map(e => (e[0] === i ? e[1] : e[0]));
export const WALK = Object.create(null); // name → { x, y, to, wait }, kept in memory only
/** @param {Champion} c */
function walkOf(c) {
  let w = WALK[c.name];
  if (!w) {
    const i = rnd(WN.length);
    w = WALK[c.name] = {
      x: WN[i][0],
      y: WN[i][1],
      at: i,
      to: vpick(wNext(i)),
      wait: Math.random() * 3,
    };
  }
  return w;
}
function walkStep(dt) {
  for (const c of visibleWalkers) {
    const w = WALK[c.name],
      sp = WANDER.speed * (c && c.grief ? 0.5 : 1) * (c && c.pers === 'Curious' ? 1.3 : 1);
    if (w.wait > 0) {
      w.wait -= dt;
      continue;
    }
    const [tx, ty] = WN[w.to],
      dx = tx - w.x,
      dy = (ty - w.y) * 1.5,
      d = Math.hypot(dx, dy),
      s = sp * dt;
    if (d <= s) {
      w.x = tx;
      w.y = ty;
      const nx = wNext(w.to).filter(j => j !== w.at);
      w.at = w.to;
      w.to = vpick(nx.length && Math.random() < 0.85 ? nx : wNext(w.at));
      if (Math.random() < WANDER.pause) w.wait = 1 + Math.random() * 4;
    } else {
      w.x += (dx / d) * s;
      w.y += (dy / d / 1.5) * s;
    }
    w.flip = dx < 0;
  }
}
/** @type {Champion[]} */
let visibleWalkers = [];
let walkFrame = 0;
export function walkersHtml() {
  const living = new Set(allC().map(c => c.name));
  for (const n in WALK) if (!living.has(n)) delete WALK[n];
  visibleWalkers = wanderers().slice(0, WANDER.show);
  if (visibleWalkers.length && !walkFrame) walkFrame = requestAnimationFrame(walkLoop);
  return visibleWalkers
    .map(c => {
      const w = walkOf(c),
        nw = (S.wlog || []).some(
          x => x.n === c.name && x.f && worldNow() - x.t < WANDER.fresh * 36e5,
        );
      return `<button class="wkr ${nw ? 'found' : ''} ${UI.msel === 'w:' + c.name ? 'on' : ''}" data-sel="w:${c.name}" style="left:${w.x}%;top:${w.y}%" aria-label="${t('wander.aria', { name: c.name })}">${ico(c)}</button>`;
    })
    .join('');
}
let walkT = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
// Walkers stroll slowly, so 30 moves a second look the same as 60 and cost half.
function walkLoop(t) {
  const isl = document.getElementById('island');
  if (UI.view === 'lobby' || UI.tab !== 'town' || !isl || !isl.querySelector('.wkr')) {
    walkFrame = walkT = 0;
    visibleWalkers = [];
    return;
  }
  walkFrame = requestAnimationFrame(walkLoop);
  if (walkT && t - walkT < 1000 / 30 - 2) return;
  const dt = Math.min(0.1, walkT ? (t - walkT) / 1000 : 0);
  walkT = t;
  if (!UI.busy && SET.anim !== false && !still.matches) {
    walkStep(dt);
    isl.querySelectorAll('.wkr').forEach(b => {
      const w = WALK[(b.dataset.sel || '').slice(2)];
      if (!w) return;
      b.style.left = w.x + '%';
      b.style.top = w.y + '%';
      b.classList.toggle('flip', !!w.flip);
      b.classList.toggle('idle', w.wait > 0);
    });
  }
}
export function wanderPanel(n) {
  const c = allC().find(x => x.name === n);
  if (!c) return null;
  const mine = (S.wlog || [])
      .filter(x => x.n === n)
      .slice(-3)
      .reverse(),
    m = mood(c);
  return {
    t: c.name + ' ' + '★'.repeat(c.star),
    d: `${c.pers || t('wander.who')}: ${PERS[c.pers] || ''} ${t(S.champs.includes(c) ? 'wander.party' : 'wander.reserve')}`,
    body:
      `<p class="pn">${m.e} ${m.n} · ${resolve(c).e} ${resolve(c).n}</p>` +
      (mine.length
        ? '<p class="pn">' + mine.map(x => `${x.e} ${x.s}`).join('<br>') + '</p>'
        : `<p class="pn">${t('wander.nothing')}</p>`),
  };
}
