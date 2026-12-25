// A skill button that covers an awake monster turns half see-through, so the monster (and what it
// is about to do) shows behind it. The button works as ever. On the smallest phone a monster stood
// under one in about 1 look in 90 (measured 25 December 2026); on bigger screens hardly ever.
import { byId } from './dom.js';
import { R } from './raid.js';
import { D3, d3Want } from './delve3d.js';
import { delveShown } from './delve.js';

const ROOM = 4, // pixels round a button that count as under it
  BODY = 14; // half a monster's width on the flat map, in level units
/** Where the awake monsters stand on the screen: a few points up each body, in the page's pixels.
 * @returns {{x: number, y: number}[]} */
function bodies() {
  const cv = byId('rcv').getBoundingClientRect(),
    at = (/** @type {{x: number, y: number}} */ p) => ({ x: p.x + cv.left, y: p.y + cv.top });
  if (D3 && D3.R === R && d3Want())
    return /** @type {any[]} */ (D3.scr || [])
      .filter(e => !e.unit && e.o.aggro && !e.o.dead)
      .flatMap(e => [e.foot, e.mid, e.p].map(at));
  const v = R.vp;
  if (!v) return [];
  return R.gobs
    .filter(g => !g.dead && g.aggro && R.t >= g.spawnAt && delveShown(g))
    .flatMap(g =>
      [-BODY, 0, BODY].map(up =>
        at({ x: ((g.x - v.ox) * v.sc) / v.dpr, y: ((g.y + up - v.oy) * v.sc) / v.dpr }),
      ),
    );
}
/** Marks the buttons of wheel `wh` that cover a monster now. @param {ParentNode} wh */
export function seeThrough(wh) {
  const on = bodies();
  for (const b of wh.querySelectorAll('.rwb:not(.none)')) {
    const r = b.getBoundingClientRect(),
      x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    b.classList.toggle(
      'thru',
      r.width > 0 && on.some(p => Math.hypot(p.x - x, p.y - y) < r.width / 2 + ROOM),
    );
  }
}
