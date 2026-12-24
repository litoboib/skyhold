// Wanderers on the town map: idle champions stroll its roads, and a tap shows what they found
// and lets you talk to them, as in the streets (js/townwalk.js).
// The rules (who wanders, the hourly finds) live in wander.js.
import { t } from './text.js';
import { PERS, WANDER } from './life.js';
import { S, allC, rnd, vpick } from './core.js';
import { UI, turnShown } from './dom.js';
import { resolve } from './units.js';
import { ico } from './unitsview.js';
import { SKINS } from './champions.js';
import { avatar } from './anim.js';
import { flatFace } from './flatface.js';
import { RCOL } from './raid.js';
import { mood } from './lodge.js';
import { wanderers } from './wander.js';
import { SET } from './settings.js';
import { worldNow } from './clock.js';
import { SB, at } from './stonebridge.js';
import { mapPct } from './sbmap.js';
import { conversation } from './interiortalk.js';

// Where wanderers walk, in map percentages (js/sbmap.js): round the Great Square's edge (eight
// points) and out along its streets to the ring of houses beyond.
const RING = [0, 45, 90, 135, 180, 225, 270, 315],
  OUT = [
    [88, 2],
    [140, 3],
    [180, 4],
    [228, 5],
    [272, 6],
  ];
const WN = [
  ...RING.map(deg => mapPct(...at(deg, SB.square - 2))),
  ...OUT.map(([deg]) => mapPct(...at(deg, SB.square + 10))),
];
const WE = [
  ...RING.map((_, i) => [i, (i + 1) % RING.length]),
  ...OUT.map(([, ring], i) => [ring, RING.length + i]),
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
      dy = ty - w.y,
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
      w.y += (dy / d) * s;
    }
    w.flip = dx < 0;
  }
}
/** @type {Champion[]} */
let visibleWalkers = [];
let walkFrame = 0;
// Their sign on the map (a skin's, a legend's picture); without 3D, their face ringed in their role's colour.
/** @param {Champion} c */
function walkerPic(c) {
  const face = c.legend || SKINS.some(k => k.id === c.skin) ? '' : flatFace(c);
  return face
    ? avatar(c, `<img class="pic" src="${face}" alt="" style="border-color:${RCOL[c.role]}">`)
    : ico(c);
}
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
      return `<button class="wkr ${nw ? 'found' : ''} ${UI.msel === 'w:' + c.name ? 'on' : ''}" data-sel="w:${c.name}" style="left:${w.x}%;top:${w.y}%" aria-label="${t('wander.aria', { name: c.name })}">${walkerPic(c)}</button>`;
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
  if (!UI.busy && !turnShown() && SET.anim !== false && !still.matches) {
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
// The talk going on from the map: with whom (sel.m.c), as whom (you.c), and what was last said.
/** @type {{ you: { c: Champion }, sel: { m: { c: Champion, r: string } } | null, msg: string, chats: object } | null} */
let talk = null;
const chats = {}; // who has already had a first chat this visit
/** Says something (a: 'chat', 'plans', ...; js/interiortalk.js) to the champion whose panel is open. */
export function wanderTalk(/** @type {string} */ a) {
  const c = allC().find(x => 'w:' + x.name === UI.msel),
    you = allC().find(x => x.name === S.walker) || S.champs[0];
  if (!c || !you || c === you) return;
  if (talk?.sel?.m.c !== c || talk.you.c !== you)
    talk = { you: { c: you }, sel: { m: { c, r: 'wander' } }, msg: '', chats };
  conversation(talk, a, 'mt');
  if (!talk.sel) talk = null;
}
export function wanderPanel(n) {
  const c = allC().find(x => x.name === n);
  if (!c) return null;
  const you = allC().find(x => x.name === S.walker) || S.champs[0];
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
        : `<p class="pn">${t('wander.nothing')}</p>`) +
      (talk?.sel?.m.c === c
        ? `<div class="pn">${talk.msg}</div>`
        : you && you !== c
          ? `<button class="cta" data-mt="chat">${t('walk.chat')}</button>`
          : ''),
  };
}
