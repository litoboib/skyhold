// A building's room in numbers: its size and grids, the furniture standing in it (ROOMS and
// FURNITURE in js/buildings.js) and who is inside right now.

import { JOB } from './jobtables.js';
import { FURNITURE, FURN_TILE, ROOMS } from './roomtables.js';
import { S, allC } from './core.js';
import { UI } from './dom.js';
import { atSpot } from './wander.js';
import { isOut } from './wildgate.js';

export const IW = 360,
  IH = 480,
  IWALL = 100,
  IG = 20; // path grid cell
// A room's furniture: its built-in pieces plus any the player has placed (S.decor, keyed by
// plot index or 'lodge'/'guard'). Placing furniture is planned; the hook is ready.
export const roomProps = key => {
  const p = typeof key === 'number' ? S.plots[key] : null;
  return ROOMS[p ? p.k : key].props.concat(((S.decor || {})[key] || []).map(decorProp));
};
// A placed piece { f, x, y } as a prop the room can draw and walk around.
const decorProp = d => {
  const F = FURNITURE[d.f];
  return { ...F, x: d.x, y: d.y, w: F.w * FURN_TILE, h: F.h * FURN_TILE, decor: d };
};

/** Whether walking up to a piece of furniture does or says anything: all else is only for looks. */
export const propUse = (/** @type {any} */ q) =>
  !!(q.say || q.act || q.rest || q.job || q.cook || q.decor);

// Who is inside building `key` right now, and what they are there for.
export function roomPeople(key) {
  const by = n => allC().find(c => c.name === n),
    out = [],
    add = (c, r) => c && !out.some(o => o.c === c) && out.push({ c, r });
  const p = typeof key === 'number' ? S.plots[key] : null,
    k = p ? p.k : key;
  if (p && JOB[p.k]) (p.w || []).forEach(n => add(by(n), 'job'));
  if (k === 'barracks' && !UI.busy)
    (S.champs || []).filter(c => !isOut(c.name)).forEach(c => add(c, 'job'));
  if (k === 'watch') (S.def?.guards || []).filter(g => g.pat).forEach(g => add(by(g.n), 'job'));
  if (k === 'guard') (S.def?.guards || []).filter(g => !g.pat).forEach(g => add(by(g.n), 'job'));
  if (k === 'memorial')
    allC()
      .filter(c => c.grief && !UI.busy && !isOut(c.name))
      .forEach(c => add(c, 'rest'));
  if (k === 'lodge') {
    (S.lodge?.chefs || []).filter(Boolean).forEach(n => add(by(n), 'cook'));
    atSpot('lodge').forEach(c => add(c, 'rest'));
  }
  return out;
}

// Build mode's grid (js/interiorbuild.js): its square, and where it starts.
export const FT = FURN_TILE,
  FX0 = 0,
  FY0 = IWALL;
