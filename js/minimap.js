import { contractTarget, contractBeacon } from './contractmarker.js';
// The mini-map: a small map button in a battle that opens the whole level's layout, but only
// what the party has seen (R.fog in js/delve.js). Unexplored ground stays dark; champions,
// open doors, unopened chests and the monsters in sight show as dots. Tap the map or the
// button again to close it.
import { t } from './text.js';
import { byId, ctx2d, qs } from './dom.js';
import { R, RCOL } from './raid.js';
import { delveVis } from './delve.js';

// Colours: walkable ground seen, the wall at its edge, and the parts seen right now (brighter).
const MINI = {
  floor: '#7a6a58',
  now: '#a8937a',
  wall: '#2e251e',
  door: '#c9a36a',
  chest: '#ffd34d',
  mon: '#e04a3a',
  pad: 7, // the frame round the map (css/battle.css: 6 and a 1 px line)
};

// Whether the button shows: only while exploring (the party goes where you send it).
export const miniOn = () => !!(R && R.ex && !R.auto && R.fog);

/** @param {boolean} [open] */
export function miniToggle(open) {
  const box = byId('rmini');
  box.hidden = open == null ? !box.hidden : !open;
  byId('rmapb').classList.toggle('on', !box.hidden);
  if (!box.hidden) miniDraw();
}

// Draws the explored map into the open mini-map; called with the battle's other screen updates.
export function miniDraw() {
  const box = byId('rmini');
  byId('rmapb').hidden = !miniOn();
  if (!miniOn()) box.hidden = true;
  if (box.hidden || !R) return;
  const m = R.map,
    F = R.fog,
    cv = /** @type {HTMLCanvasElement} */ (byId('rmcv')),
    // Fit the whole level in the space the panel allows, keeping its shape.
    maxW = box.clientWidth - 2 * MINI.pad,
    maxH = innerHeight * 0.42,
    sc = Math.min(maxW / m.w, maxH / m.h),
    w = Math.round(m.w * sc),
    h = Math.round(m.h * sc),
    dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
  }
  const g = ctx2d(cv),
    cell = (m.w / F.cols) * sc;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  // The ground the party has seen: floor where it can walk, wall at the edges.
  for (let r = 0; r < F.rows; r++)
    for (let c = 0; c < F.cols; c++) {
      const i = r * F.cols + c;
      if (!F.seen[i]) continue;
      g.fillStyle = m.grid && !m.grid[i] ? MINI.wall : F.vis[i] ? MINI.now : MINI.floor;
      if (m.divide) {
        const east = c * cell >= m.divide * sc;
        g.fillStyle = east ? (F.vis[i] ? '#9ebed5' : '#48647c') : F.vis[i] ? '#8fae85' : '#435e51';
      }
      g.fillRect(c * cell, r * cell, cell + 0.5, cell + 0.5);
    }
  const dot = (x, y, rad, col, ring) => {
    g.beginPath();
    g.arc(x * sc, y * sc, rad, 0, Math.PI * 2);
    g.fillStyle = col;
    g.fill();
    if (ring) {
      g.lineWidth = 1.5;
      g.strokeStyle = ring;
      g.stroke();
    }
  };
  const seen = o => {
    const c = Math.floor(o.x / (m.w / F.cols)),
      r = Math.floor(o.y / (m.h / F.rows));
    return c >= 0 && r >= 0 && c < F.cols && r < F.rows && !!F.seen[r * F.cols + c];
  };
  (m.doors || []).forEach(d => {
    if (!seen(d)) return;
    g.fillStyle = MINI.door;
    const len = 60 * sc,
      th = Math.max(2, 8 * sc);
    if (d.vert) g.fillRect(d.x * sc - th / 2, d.y * sc - len / 2, th, len);
    else g.fillRect(d.x * sc - len / 2, d.y * sc - th / 2, len, th);
  });
  (m.chests || []).forEach(c => !c.open && seen(c) && dot(c.x, c.y, 2.5, MINI.chest));
  R.gobs.forEach(o => !o.dead && delveVis(o) && dot(o.x, o.y, 2, MINI.mon));
  const contract = contractTarget(R, true);
  if (contract) contractBeacon(g, contract, contract.x * sc, contract.y * sc, R.t, 0);
  R.units.forEach(
    u =>
      !u.dead &&
      dot(u.x, u.y, R.sel === u || R.lead === u ? 3.5 : 3, RCOL[u.c.role] || '#fff', '#fff'),
  );
}

// The button and panel, added to the battle screen once (raidOpen in js/raidscreen.js).
export function miniHtml() {
  return `<button class="rmapb" id="rmapb" hidden aria-label="${t('raid.minimap')}" title="${t('raid.minimap')}">🗺️</button><div class="rmini" id="rmini" hidden><canvas id="rmcv" aria-label="${t('raid.minimapOpen')}"></canvas></div>`;
}
// Tapping the button opens or closes the map; tapping the map closes it.
/** @param {HTMLElement} root */
export function miniBind(root) {
  qs(root, '#rmapb').onclick = () => miniToggle();
  qs(root, '#rmini').onclick = () => miniToggle(false);
}
