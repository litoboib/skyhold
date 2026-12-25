// A skill button that covers an awake monster turns half see-through, so the monster (and what it
// is about to do) shows behind it. The button works as ever. On the smallest phone a monster stood
// under one in about 1 look in 90 (measured 25 December 2026); on bigger screens hardly ever.
import { byId } from './dom.js';
import { R } from './raid.js';
import { D3, d3Want } from './delve3d.js';
import { delveShown } from './delve.js';

const ROOM = 4, // pixels round a button that count as under it
  BODY = 14; // half a monster's width on the flat map, in level units
/** A wheel button's middle and width on the page. @typedef {{b: Element, x: number, y: number, w: number}} Spot */
/**
 * Where the picture's corner and the wheel's buttons lie on the page. Measured once and kept until
 * the screen, the picture or the wheel changes its size, the page scrolls, or the wheel has other
 * buttons: to measure is to have the browser lay the page out in the middle of a picture, and this
 * is asked ten times a second.
 * @type {{wh: HTMLElement, cv: HTMLElement, lesson: string, left: number, top: number, at: Spot[]} | null}
 */
let known = null;
const forget = () => void (known = null);
/** The size the wheel and the picture had when measured. @type {WeakMap<object, string>} */
const sizes = new WeakMap();
const box = (/** @type {any} */ e) => e.offsetWidth + 'x' + e.offsetHeight;
// (The watcher also speaks up when it starts to watch: only another size counts.)
const watch =
  typeof ResizeObserver === 'function'
    ? new ResizeObserver(all => {
        if (all.some(e => sizes.get(e.target) !== box(e.target))) forget();
      })
    : null;
window.addEventListener('resize', forget);
document.addEventListener('scroll', forget, true); // (the row of further skills is swiped sideways)
/** @param {HTMLElement} wh @param {Element[]} buttons @returns {NonNullable<typeof known>} */
function measure(wh, buttons) {
  const cv = byId('rcv'),
    c = cv.getBoundingClientRect(),
    at = buttons.map(b => {
      const r = b.getBoundingClientRect();
      return { b, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    });
  for (const e of [wh, cv]) {
    sizes.set(e, box(e));
    watch?.observe(/** @type {any} */ (e));
  }
  return { wh, cv, lesson: lesson(), left: c.left, top: c.top, at };
}
// (The opening's lessons give the row of further skills more room.)
const lesson = () => document.getElementById('raid')?.dataset.lesson || '';
/** Where the awake monsters stand on the screen: a few points up each body, in the page's pixels.
 * @param {{left: number, top: number}} cv the picture's corner on the page
 * @returns {{x: number, y: number}[]} */
function bodies(cv) {
  const at = (/** @type {{x: number, y: number}} */ p) => ({ x: p.x + cv.left, y: p.y + cv.top });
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
  const buttons = [...wh.querySelectorAll('.rwb:not(.none)')],
    el = /** @type {HTMLElement} */ (wh);
  if (
    !watch ||
    !known ||
    known.wh !== el ||
    known.cv !== byId('rcv') ||
    known.lesson !== lesson() ||
    known.at.length !== buttons.length ||
    known.at.some((k, i) => k.b !== buttons[i])
  )
    known = measure(el, buttons);
  const on = bodies(known);
  for (const k of known.at)
    k.b.classList.toggle(
      'thru',
      k.w > 0 && on.some(p => Math.hypot(p.x - k.x, p.y - k.y) < k.w / 2 + ROOM),
    );
}
