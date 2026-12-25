// Build mode inside a building: place furniture on a grid (FURNITURE in js/buildings.js), move it,
// or put it in storage.

import { t } from './text.js';
import { FURNITURE } from './roomtables.js';
import { RESI } from './life.js';
import { S, afford, have, save } from './core.js';
import { spend } from './money.js';
import { byId } from './dom.js';
import { IW, IH, IWALL, IG, roomProps, FT, FX0, FY0 } from './interiorroom.js';
import { IN, inPanel } from './interior.js';
import { iSpot, iBlocked, iPath } from './interiorwalk.js';

export function buildToggle() {
  IN.build = !IN.build;
  IN.pick = null;
  IN.bsel = null;
  IN.sel = null;
  IN.msg = IN.build ? '' : t('in.builtDone');
  byId('ibuild').classList.toggle('on', IN.build);
  inPanel();
}
const furnOwned = f => (S.furn || {})[f] || 0;
export function buildHtml() {
  const d = IN.bsel;
  if (d)
    return `<b>${FURNITURE[d.f].icon || FURNITURE[d.f].e} ${FURNITURE[d.f].n}</b><br><small>${t('in.placed')}</small><div class="irow"><button class="cta" data-ia="bstore">${t('in.toStorage')}</button><button class="cta" data-ia="bdone">${t('in.done')}</button></div>`;
  const row = Object.keys(FURNITURE)
    .map(f => {
      const F = FURNITURE[f],
        own = furnOwned(f),
        ok = own || afford(F.cost);
      return `<button class="ifur ${IN.pick === f ? 'on' : ''}" data-if="${f}" ${ok ? '' : 'disabled'}><b>${F.icon || F.e}</b><span>${F.n}</span><small>${
        own
          ? t('in.inStorage', { n: own })
          : Object.keys(F.cost)
              .map(k => RESI[k] + F.cost[k])
              .join(' ')
      }</small></button>`;
    })
    .join('');
  return `<div class="ibh">${t(IN.pick ? 'in.place' : 'in.pick')}${IN.bmsg ? ' <b>' + IN.bmsg + '</b>' : ''}</div><div class="ifurs">${row}</div>`;
}
// Can a w×h box go at (x, y)? '' when it can, or why not.
function fitWhy(x, y, w, h, skip) {
  if (x < 0 || x + w > IW || y < IWALL || y + h > IH - 40) return t('in.out');
  if (x < IW / 2 + 40 && x + w > IW / 2 - 40 && y + h > IH - 80) return t('in.door');
  if (
    IN.room.props.some(
      q => q.decor !== skip && x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y,
    )
  )
    return t('in.taken');
  return '';
}
// Would the room still let everyone reach every piece of built-in furniture and the door?
function roomOpen() {
  const door = { x: IW / 2, y: IH - 30 };
  return IN.room.props
    .filter(q => !q.decor && (q.act || q.job || q.rest || q.cook))
    .every(q => {
      const s = iSpot(q);
      return Math.hypot(s.x - door.x, s.y - door.y) < IG || iPath(door, s).length;
    });
}
export function buildTap(x, y) {
  const hit = IN.room.props.find(
    q => q.decor && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
  );
  IN.bmsg = '';
  if (hit && !IN.pick) {
    IN.bsel = IN.bsel === hit.decor ? null : hit.decor;
    return inPanel();
  }
  const f = IN.pick || (IN.bsel && IN.bsel.f);
  if (!f) return;
  const F = FURNITURE[f],
    w = F.w * FT,
    h = F.h * FT,
    gx = FX0 + Math.round((x - w / 2 - FX0) / FT) * FT,
    gy = FY0 + Math.round((y - h / 2 - FY0) / FT) * FT,
    why = fitWhy(gx, gy, w, h, IN.bsel);
  if (why) {
    IN.bmsg = why;
    return inPanel();
  }
  // (What the town had when it was picked may have gone since: on someone's tax, or to the smithy.)
  if (IN.pick && !furnOwned(f) && !afford(F.cost)) {
    IN.pick = null;
    IN.bmsg = t('in.short');
    return inPanel();
  }
  S.decor = S.decor || {};
  const list = (S.decor[IN.key] = S.decor[IN.key] || []),
    moving = !IN.pick && IN.bsel,
    d = moving ? IN.bsel : { f, x: gx, y: gy },
    old = { x: d.x, y: d.y };
  d.x = gx;
  d.y = gy;
  if (!moving) list.push(d);
  IN.room.props = roomProps(IN.key);
  if (!roomOpen()) {
    if (moving) Object.assign(d, old);
    else list.pop();
    IN.room.props = roomProps(IN.key);
    IN.bmsg = t('in.block');
    return inPanel();
  }
  if (!moving) {
    S.furn = S.furn || {};
    if (furnOwned(f)) S.furn[f]--;
    else spend(F.cost);
    if (!furnOwned(f) && !afford(F.cost)) IN.pick = null;
  }
  // A chair can land under someone or across a walk already in progress.
  // Replan from the current position so diagonal steps respect the new corners.
  IN.men.forEach(m => {
    if (iBlocked(m.x, m.y)) {
      const p = iPath({ x: m.x, y: m.y }, { x: IW / 2, y: IH - 40 });
      m.x = p.length ? p[0].x : IW / 2;
      m.y = p.length ? p[0].y : IH - 40;
      m.path = [];
    } else if (F.solid !== false && m.path.length) {
      const crosses = m.path.some((point, i) => {
        const from = i ? m.path[i - 1] : m;
        return iBlocked(point.x, point.y) || iBlocked(from.x, point.y) || iBlocked(point.x, from.y);
      });
      if (crosses) m.path = iPath(m, m.path[m.path.length - 1]);
    }
    if (m.mine && !m.path.length) IN.arrive = false;
  });
  save();
  inPanel();
}
export function buildAct(a, el) {
  if (a === 'bstore' && IN.bsel) {
    const d = IN.bsel;
    have(S.decor);
    S.decor[IN.key] = S.decor[IN.key].filter(x => x !== d);
    S.furn = S.furn || {};
    S.furn[d.f] = furnOwned(d.f) + 1;
    IN.room.props = roomProps(IN.key);
    IN.bsel = null;
    save();
  } else if (a === 'bdone') IN.bsel = null;
  else if (a === 'pick') {
    IN.pick = IN.pick === el ? null : el;
    IN.bsel = null;
  }
  inPanel();
}
