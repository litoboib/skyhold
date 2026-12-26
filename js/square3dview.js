// Stonebridge's own camera and the hand on it: the buttons that turn and zoom, the wheel, a pinch,
// and which touches count as a tap (sqTap, js/square3d.js).

import { t } from './text.js';
import { SQ, sqTap } from './square3d.js';
import { GROWN } from './stonebridge.js';

// Stonebridge has its own camera. World navigation stays in the square's original coordinates.
// distance: how many times further back than in battles it stands (js/town3dcam.js). People are GROWN
// times as tall here, so at GROWN they are the same size on the screen as in a battle.
export const lens = { angle: 0, distance: GROWN },
  fingers = new Map();
let pinch = 0;
const scaleView = value => {
  lens.distance = Math.max(0.9, Math.min(2.5, value));
};
export const controls = document.createElement('div');
controls.className = 'sqLens';
for (const [label, icon, action] of /** @type {[string,string,()=>void][]} */ ([
  [t('sq.turnLeft'), '↶', () => (lens.angle -= Math.PI / 6)],
  [t('sq.zoomOut'), '−', () => scaleView(lens.distance + 0.22)],
  [
    t('sq.resetView'),
    '⌂',
    () => {
      lens.angle = 0;
      lens.distance = GROWN;
    },
  ],
  [t('sq.zoomIn'), '+', () => scaleView(lens.distance - 0.22)],
  [t('sq.turnRight'), '↷', () => (lens.angle += Math.PI / 6)],
])) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = icon;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = action;
  controls.append(b);
}
// The view's gestures: on Stonebridge's canvas in the street view only.
const onView = (/** @type {Event} */ e) =>
  SQ.open && !!SQ.host && e.target instanceof HTMLCanvasElement && e.target.parentNode === SQ.host;
document.addEventListener(
  'wheel',
  e => {
    if (!onView(e) || e.ctrlKey) return;
    e.preventDefault();
    scaleView(lens.distance * Math.exp(Math.sign(e.deltaY) * 0.11));
  },
  { passive: false },
);
function gap() {
  const [a, b] = fingers.values();
  return Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
}
document.addEventListener('pointerdown', e => {
  if (!onView(e) || e.button !== 0) return;
  /** @type {HTMLCanvasElement} */ (e.target).setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, tap: true });
  if (fingers.size > 1) {
    for (const f of fingers.values()) f.tap = false;
    pinch = gap();
  }
});
window.addEventListener(
  'pointermove',
  e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > 10) f.tap = false;
    if (fingers.size < 2) return;
    f.x = e.clientX;
    f.y = e.clientY;
    const next = gap();
    scaleView((lens.distance * pinch) / next);
    pinch = next;
  },
  true,
);
function lift(/** @type {PointerEvent} */ e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (fingers.size >= 2) pinch = gap();
  if (f.tap && e.type === 'pointerup' && SQ.open) sqTap(e.clientX, e.clientY);
}
window.addEventListener('pointerup', lift, true);
window.addEventListener('pointercancel', lift, true);
window.addEventListener('blur', () => fingers.clear());
