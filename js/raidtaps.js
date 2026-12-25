// A battle's screen: what a finger on the battle's picture does (js/raidscreen.js binds it once).
import { RAID } from './dungeons.js';
import { qs } from './dom.js';
import { raidTap } from './raidcontrol.js';
import { D3, d3Want } from './delve3d.js';
import { d3Ground, d3Pick } from './delve3dframe.js';
import { infoAt, infoShow } from './moninfo.js';
import { R } from './raid.js';

// The battle's picture under a finger: a short tap selects champions and gives orders, a finger held
// still on a monster shows its card, and one that slides is neither.
/** @param {HTMLElement} o the battle's screen */
export function raidTapsBind(o) {
  const cv = qs(o, '#rcv'),
    in3d = () => !!(D3 && D3.R === R && d3Want()),
    /** The map point under a screen point (pick: a figure there counts too). @param {MouseEvent} e */
    mapAt = (e, pick = false) => {
      const r = cv.getBoundingClientRect(),
        px = e.clientX - r.left,
        py = e.clientY - r.top;
      if (in3d()) return pick ? d3Pick(px, py) : d3Ground(px, py);
      const v = R.vp;
      return v ? { x: v.ox + (px * v.dpr) / v.sc, y: v.oy + (py * v.dpr) / v.sc } : null;
    };
  // A short tap selects champions and gives orders; a finger that slides is not a tap (the
  // camera stays on the selected champion, or the party).
  /** @type {{ id: number, x: number, y: number, last: PointerEvent, moved: boolean, t: number } | null} */
  let drag = null,
    dragged = false,
    /** @type {ReturnType<typeof setTimeout> | undefined} */
    hold;
  // A hold is never a tap, even when no monster is under the finger. The figure under it may
  // be a champion in front of the monster, so the floor point is tried too.
  const held = () => {
    if (!R || !drag || drag.moved) return;
    drag.moved = true;
    const g = infoAt(mapAt(drag.last, true)) || infoAt(mapAt(drag.last));
    if (g) infoShow(g);
  };
  cv.addEventListener('pointerdown', e => {
    if (!R || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e, moved: false, t: e.timeStamp };
    dragged = false;
    if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
    // Holding a finger still on a monster shows its card without giving an order.
    clearTimeout(hold);
    hold = setTimeout(held, RAID.holdMs);
  });
  cv.addEventListener('pointermove', e => {
    if (!R || !drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < RAID.dragMin) return;
    drag.moved = true;
    clearTimeout(hold);
    drag.last = e;
  });
  const endDrag = (/** @type {PointerEvent} */ e) => {
    if (!drag || drag.id !== e.pointerId) return;
    // On a busy phone the finger's release can come before the timer: go by the time held.
    if (e.timeStamp - drag.t >= RAID.holdMs) held();
    dragged = drag.moved;
    drag = null;
    clearTimeout(hold);
  };
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, endDrag));
  cv.addEventListener('click', e => {
    if (!R || dragged) return void (dragged = false);
    const p = mapAt(e, true),
      sel = R.sel;
    if (!p) return;
    raidTap(p.x, p.y);
    // A monster tapped (not picking a champion) shows its card.
    if (R && R.sel === sel) {
      const g = infoAt(p) || infoAt(mapAt(e));
      if (g) infoShow(g);
    }
  });
}
