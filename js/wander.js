// Town wandering: idle champions stroll the island's roads (drawn over the map), and each hour
// they may turn up small finds or run into each other (WANDER in data.js).
// Road network in map percentages, following RD in map.js (the map's y is stretched 1.5×).
import { t } from './text.js';
import { CONSUMABLE } from './gear.js';
import { LEISURE, PERS, RESI, RESN, WANDER } from './life.js';
import { S, allC, pick, rand, rnd, vpick } from './core.js';
import { UI } from './dom.js';
import { resolve } from './units.js';
import { ico } from './unitsview.js';
import { newConsumable, stashAdd } from './inventory.js';
import { bondPairs, clash } from './relationships.js';
import { mood } from './lodge.js';
import { expEligible } from './wildgate.js';
import { SET } from './settings.js';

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
// Champions with free time: the reserve with no job, plus the party when it isn't fighting.
export const freeChamps = () => expEligible().concat(UI.busy ? [] : S.champs || []);
// Free-time spots open right now (LEISURE in data.js).
function leisureOpen() {
  return Object.keys(LEISURE.spots).filter(k => {
    const L = LEISURE.spots[k];
    if (!L.live) return false;
    if (k === 'lodge') return !!S.lodge && (S.lodge.hp ?? 0) > 0;
    return !L.bld || S.plots.some(p => p && p.k === L.bld && (p.hp ?? 0) > 0);
  });
}
// Where champion c is spending free time, choosing a new spot when the old one is up or closed.
/** @param {Champion} c */
function leisureOf(c) {
  const open = leisureOpen();
  if (!c.idle || !open.includes(c.idle.k)) {
    const lk = LEISURE.likes[c.pers] || {},
      ws = open.map(k => LEISURE.spots[k].w * (lk[k] ?? 1)),
      tot = ws.reduce((a, b) => a + b, 0);
    let r = rand() * tot,
      k = open[0] || 'wander';
    for (let i = 0; i < open.length; i++)
      if ((r -= ws[i]) < 0) {
        k = open[i];
        break;
      }
    const [a, b] = LEISURE.stay;
    c.idle = { k, h: a + rand() * (b - a) };
  }
  return c.idle.k;
}
/** @param {Champion} c */
export const leisureTxt = c => {
  const L = LEISURE.spots[leisureOf(c)];
  return L.e + ' ' + L.n;
};
export const wanderers = () => freeChamps().filter(c => leisureOf(c) === 'wander');
export const atSpot = k => freeChamps().filter(c => leisureOf(c) === k);
export const WALK = {}; // name → { x, y, to, wait }, kept in memory only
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
  for (const n in WALK) {
    const w = WALK[n],
      c = allC().find(x => x.name === n),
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
export function walkersHtml() {
  const list = wanderers().slice(0, WANDER.show);
  return list
    .map(c => {
      const w = walkOf(c),
        nw = (S.wlog || []).some(
          x => x.n === c.name && x.f && Date.now() - x.t < WANDER.fresh * 36e5,
        );
      return `<button class="wkr ${nw ? 'found' : ''} ${UI.msel === 'w:' + c.name ? 'on' : ''}" data-sel="w:${c.name}" style="left:${w.x}%;top:${w.y}%" aria-label="${c.name}, wandering">${ico(c)}</button>`;
    })
    .join('');
}
let walkT = 0;
const still = matchMedia('(prefers-reduced-motion: reduce)');
// Walkers stroll slowly, so 30 moves a second look the same as 60 and cost half.
function walkLoop(t) {
  requestAnimationFrame(walkLoop);
  if (walkT && t - walkT < 1000 / 30 - 2) return;
  const dt = Math.min(0.1, walkT ? (t - walkT) / 1000 : 0);
  walkT = t;
  const isl = UI.tab === 'town' && document.getElementById('island');
  if (isl && SET.anim !== false && !still.matches) {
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
// One hour of wandering for everyone free to wander: small finds, meetings and a little cheer.
export function wanderHour() {
  freeChamps().forEach(c => {
    leisureOf(c); // always sets c.idle
    const idle = /** @type {{ k: string, h: number }} */ (c.idle);
    idle.h -= 1;
    if (idle.h <= 0) delete c.idle;
  });
  leisureOpen().forEach(k => {
    const L = LEISURE.spots[k];
    if (k === 'wander') return;
    const here = atSpot(k);
    here.forEach(c => (c.hap = Math.min(100, (c.hap ?? 50) + (L.cheer || 0))));
    if (L.bond) bondPairs(here, L.bond);
  });
  const ws = wanderers();
  const wlog = (S.wlog = S.wlog || []);
  const log = (c, e, s, f) => {
    wlog.push({ n: c.name, e, s, t: Date.now(), f: f ? 1 : 0 });
    if (wlog.length > WANDER.log) wlog.shift();
  };
  ws.forEach(c => {
    const cu = c.pers === 'Curious' ? WANDER.curious : 1;
    c.hap = Math.min(100, (c.hap ?? 50) + WANDER.cheer);
    if (rand() < WANDER.find * cu) {
      const r = pick(WANDER.res),
        v = WANDER.amt[0] + rnd(WANDER.amt[1] - WANDER.amt[0] + 1);
      S.res[r] = (S.res[r] || 0) + v;
      log(c, RESI[r], `found ${v} ${RESN[r].toLowerCase()} behind the ${pick(WANDER.spots)}`, 1);
    } else if (rand() < WANDER.item * cu) {
      const it = newConsumable();
      stashAdd(it);
      log(
        c,
        CONSUMABLE[it.k].e,
        `found a ${CONSUMABLE[it.k].n.toLowerCase()} near the ${pick(WANDER.spots)}`,
        1,
      );
    }
  });
  for (let i = 0; i < ws.length; i++)
    for (let j = i + 1; j < ws.length; j++) {
      if (rand() >= WANDER.meet) continue;
      const a = ws[i],
        b = ws[j];
      bondPairs([a, b], WANDER.bond);
      const cl = clash(a, b);
      log(a, cl ? '⚡' : '💬', t(cl ? 'wander.argued' : 'wander.chatted', { name: b.name }));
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
        : '<p class="pn">Nothing found yet. Wanderers sometimes turn up loot or make friends.</p>'),
  };
}
// Starts once every script has loaded (the loop reads the settings from audio.js).
document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(walkLoop));
