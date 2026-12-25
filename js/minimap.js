// The map of a battle: a small button opens it over the whole screen, a sheet of parchment that a
// finger drags about and two fingers (or the buttons) make larger and smaller. It shows only what
// the party has seen (R.fog in js/delve.js): unexplored ground is blank parchment. The battle goes
// on meanwhile, and the map is put away when a fight begins.
import { contractTarget, contractBeacon } from './contractmarker.js';
import { t } from './text.js';
import { byId, ctx2d, qs } from './dom.js';
import { R, RCOL } from './raid.js';
import { delveVis } from './delve.js';
import { raidToast } from './raidfight.js';
import { hunted } from './tripgear.js';

const MAP = {
  span: 900, // how much of the level stands from top to bottom of the map when it opens...
  near: 320, // ...and at its largest
  step: 1.5, // how much one tap on + or − changes it
  edge: 46, // pixels of blank paper past the level's edge
  road: 34, // how wide trails are drawn
  paper: '#8d7d5d',
  ground: '#cbbb91',
  frost: '#b3bfc6',
  wall: '#5a4a35',
  trail: '#efe4c3',
  house: '#8a7452',
  door: '#7a4a22',
  chest: '#ffd34d',
  mon: '#c8301f',
};
// The spot of the level in the middle of the sheet, and pixels for each unit of the level.
// follow: it stays with whoever leads until it is dragged.
const V = { x: 0, y: 0, sc: 0, follow: true, fight: false };
/** @type {Map<number, {x: number, y: number}>} */
const fingers = new Map();

// Whether the button shows: only while exploring (the party goes where you send it), and not once
// it is over (the map would lie on the report).
export const miniOn = () => !!(R && R.ex && !R.auto && R.fog && !R.map.lit && !R.over);
export const miniIsOpen = () => !byId('rmini').hidden;

/** @param {boolean} [open] */
export function miniToggle(open) {
  const box = byId('rmini');
  box.hidden = open == null ? !box.hidden : !open;
  if (!box.hidden && !miniOn()) box.hidden = true;
  fingers.clear();
  if (box.hidden) return;
  V.sc = 0;
  V.follow = true;
  V.fight = hunted(R);
  miniDraw();
}

// ---------- the paper and the ground ----------
let paper = /** @type {HTMLCanvasElement | null} */ (null);
// Blotches of old parchment, the same every time (the game's dice are not touched).
function paperTile() {
  if (paper) return paper;
  const small = document.createElement('canvas'),
    n = 32;
  small.width = small.height = n;
  const g = ctx2d(small);
  g.fillStyle = MAP.paper;
  g.fillRect(0, 0, n, n);
  for (let i = 0; i < n * n; i++) {
    const v = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    g.fillStyle = v < 0.5 ? `rgba(40,28,12,${v * 0.14})` : `rgba(255,240,205,${(v - 0.5) * 0.14})`;
    g.fillRect(i % n, Math.floor(i / n), 1, 1);
  }
  // (nine of them side by side, drawn large at once: the tiles meet without a seam)
  const nine = document.createElement('canvas');
  nine.width = nine.height = n * 3;
  for (let i = 0; i < 9; i++) ctx2d(nine).drawImage(small, (i % 3) * n, Math.floor(i / 3) * n);
  paper = document.createElement('canvas');
  paper.width = paper.height = 256;
  ctx2d(paper).drawImage(nine, -256, -256, 768, 768);
  return paper;
}
// One pixel for each square of the fog: what has been seen, what is seen now, walls. Drawn large
// they run into each other like ink.
const cells = /** @type {Record<string, HTMLCanvasElement>} */ ({});
function cellsOf(/** @type {string} */ name, /** @type {(i: number) => number[] | null} */ colour) {
  const F = R.fog,
    cv = cells[name] || (cells[name] = document.createElement('canvas'));
  // (with a clear border, so that the level's edge is soft too)
  if (cv.width !== F.cols + 2 || cv.height !== F.rows + 2) {
    cv.width = F.cols + 2;
    cv.height = F.rows + 2;
  }
  const g = ctx2d(cv),
    img = g.createImageData(F.cols + 2, F.rows + 2);
  for (let i = 0; i < F.seen.length; i++) {
    const c = colour(i);
    if (c) img.data.set(c, ((Math.floor(i / F.cols) + 1) * (F.cols + 2) + (i % F.cols) + 1) * 4);
  }
  g.putImageData(img, 0, 0);
  return cv;
}
let sheet = /** @type {HTMLCanvasElement | null} */ (null);

// The middle of the sheet, held so that only a strip of blank paper shows past the level's edge.
const keep = (/** @type {number} */ at, /** @type {number} */ size, /** @type {number} */ view) => {
  const half = (view / 2 - MAP.edge) / V.sc;
  return half * 2 >= size ? size / 2 : Math.max(half, Math.min(size - half, at));
};
/** Draws the open map; called with the battle's other screen updates, and as it is dragged. */
export function miniDraw() {
  const box = byId('rmini');
  byId('rmapb').hidden = !miniOn();
  if (!miniOn()) box.hidden = true;
  if (box.hidden || !R) return;
  const fight = hunted(R);
  if (fight && !V.fight) {
    // An ambush: the player must see it. (Opened in the middle of a fight, it stays.)
    miniToggle(false);
    return raidToast(t('raid.mapShut'));
  }
  V.fight = fight;
  const m = R.map,
    F = R.fog,
    cv = /** @type {HTMLCanvasElement} */ (byId('rmcv')),
    w = cv.clientWidth,
    h = cv.clientHeight,
    dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !h) return;
  const name = m.divide
    ? t(R.lead.x >= m.divide ? 'raid.map.frost' : 'raid.map.woods')
    : t(R.mode === 'raid' ? 'raid.hud.town' : 'raid.hud.level', { level: R.LS });
  const title = byId('rmapt');
  if (title.textContent !== name) title.textContent = name;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
  }
  const least = Math.min(w / m.w, h / m.h),
    most = Math.max(least, h / MAP.near);
  V.sc = Math.max(least, Math.min(most, V.sc || h / MAP.span));
  if (V.follow) Object.assign(V, { x: R.lead.x, y: R.lead.y });
  V.x = keep(V.x, m.w, w);
  V.y = keep(V.y, m.h, h);
  const sc = V.sc,
    cellW = m.w / F.cols,
    cellH = m.h / F.rows,
    ox = w / 2 - V.x * sc,
    oy = h / 2 - V.y * sc,
    X = (/** @type {number} */ x) => ox + x * sc,
    Y = (/** @type {number} */ y) => oy + y * sc,
    out = (/** @type {{x: number, y: number}} */ o) =>
      X(o.x) < -40 || Y(o.y) < -40 || X(o.x) > w + 40 || Y(o.y) > h + 40;

  // The ground, on a sheet of its own, then cut to what the party has seen.
  sheet ||= document.createElement('canvas');
  if (sheet.width !== cv.width || sheet.height !== cv.height) {
    sheet.width = cv.width;
    sheet.height = cv.height;
  }
  const s = ctx2d(sheet);
  s.setTransform(dpr, 0, 0, dpr, 0, 0);
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, w, h);
  s.fillStyle = MAP.ground;
  s.fillRect(0, 0, w, h);
  if (m.divide) {
    s.fillStyle = MAP.frost;
    s.fillRect(X(m.divide), 0, w * 9, h);
  }
  s.strokeStyle = MAP.trail;
  s.lineWidth = MAP.road * sc;
  s.lineJoin = s.lineCap = 'round';
  for (const road of [m.road, m.eastRoad]) {
    if (!road?.length) continue;
    s.beginPath();
    road.forEach((/** @type {{x: number, y: number}} */ p) => s.lineTo(X(p.x), Y(p.y)));
    s.stroke();
  }
  for (const o of m.trees || []) {
    if (out(o)) continue;
    // A small pine, as a mapmaker inks it.
    const k = 24 * (o.s || 1) * sc,
      x = X(o.x),
      y = Y(o.y);
    s.fillStyle = o.x >= m.divide ? '#6d8390' : '#77784c';
    s.beginPath();
    for (const [top, foot, half] of [
      [-1.1, -0.2, 0.5],
      [-0.6, 0.6, 0.75],
    ]) {
      s.moveTo(x, y + top * k);
      s.lineTo(x + half * k, y + foot * k);
      s.lineTo(x - half * k, y + foot * k);
      s.closePath();
    }
    s.fill();
  }
  for (const o of m.houses || []) {
    if (out(o)) continue;
    s.save();
    s.translate(X(o.x), Y(o.y));
    s.rotate(o.rot || 0);
    s.fillStyle = MAP.house;
    s.strokeStyle = MAP.wall;
    s.lineWidth = 1.5;
    s.beginPath();
    s.rect((-o.w / 2) * sc, (-o.h / 2) * sc, o.w * sc, o.h * sc);
    s.moveTo((-o.w / 2) * sc, 0);
    s.lineTo((o.w / 2) * sc, 0);
    s.fill();
    s.stroke();
    s.restore();
  }
  const lay = (/** @type {HTMLCanvasElement} */ c) =>
    s.drawImage(c, X(-cellW), Y(-cellH), c.width * cellW * sc, c.height * cellH * sc);
  s.imageSmoothingEnabled = true;
  if (m.land) m.land.chart?.(s, ox, oy, sc);
  else {
    if (m.grid)
      lay(cellsOf('wall', i => (F.seen[i] && !m.grid[i] ? [0x5a, 0x4a, 0x35, 255] : null)));
    lay(cellsOf('now', i => (F.vis[i] && !(m.grid && !m.grid[i]) ? [255, 248, 222, 90] : null)));
    s.globalCompositeOperation = 'destination-in';
    lay(cellsOf('seen', i => (F.seen[i] ? [0, 0, 0, 255] : null)));
  }

  const g = ctx2d(cv);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // (the blotches move with the map)
  const tile = paperTile(),
    x0 = (((ox % 256) + 256) % 256) - 256,
    y0 = (((oy % 256) + 256) % 256) - 256;
  for (let x = x0; x < w; x += 256) for (let y = y0; y < h; y += 256) g.drawImage(tile, x, y);
  g.drawImage(sheet, 0, 0, w, h);

  // ---------- what stands on it ----------
  const ts = parseFloat(document.documentElement.style.getPropertyValue('--ts')) || 1,
    seen = (/** @type {{x: number, y: number}} */ o) =>
      !!F.seen[Math.floor(o.y / cellH) * F.cols + Math.floor(o.x / cellW)],
    dot = (
      /** @type {{x: number, y: number}} */ o,
      /** @type {number} */ rad,
      /** @type {string} */ col,
      ring = '',
    ) => {
      g.beginPath();
      g.arc(X(o.x), Y(o.y), rad, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
      if (!ring) return;
      g.lineWidth = 2;
      g.strokeStyle = ring;
      g.stroke();
    },
    word = (
      /** @type {string} */ text,
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ size,
      colour = '#fff6df',
    ) => {
      g.font = `${Math.round(size * ts)}px MedievalSharp, Georgia, serif`;
      g.textAlign = 'center';
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(38,26,12,0.85)';
      g.strokeText(text, X(x), Y(y));
      g.fillStyle = colour;
      g.fillText(text, X(x), Y(y));
    };
  if (m.divide) {
    word(t('raid.map.woods'), m.divide / 2, m.h / 2, 22);
    word(t('raid.map.frost'), (m.w + m.divide) / 2, m.h / 2, 22);
  }
  for (const d of m.doors || []) {
    if (!seen(d)) continue;
    g.fillStyle = MAP.door;
    const len = 60 * sc,
      th = Math.max(3, 10 * sc);
    if (d.vert) g.fillRect(X(d.x) - th / 2, Y(d.y) - len / 2, th, len);
    else g.fillRect(X(d.x) - len / 2, Y(d.y) - th / 2, len, th);
  }
  for (const c of m.chests || []) {
    if (c.open || !seen(c) || out(c)) continue;
    g.fillStyle = MAP.chest;
    g.strokeStyle = '#3a240e';
    g.lineWidth = 1.5;
    g.beginPath();
    g.rect(X(c.x) - 7, Y(c.y) - 5, 14, 10);
    g.moveTo(X(c.x) - 7, Y(c.y) - 1);
    g.lineTo(X(c.x) + 7, Y(c.y) - 1);
    g.fill();
    g.stroke();
  }
  // Names of places the party has found.
  // (Of a big land's many, only the great ones while the map is small: js/bigland.js.)
  // There a name that would run over another, the title or the buttons goes under its place instead, or
  // waits until the map is larger or has been moved. The great ones choose first.
  /** @type {number[][]} */
  const taken = [];
  if (m.land)
    for (const el of box.querySelectorAll('h3, button')) {
      const [a, b] = [el.getBoundingClientRect(), cv.getBoundingClientRect()];
      taken.push([a.left - b.left, a.top - b.top, a.right - b.left, a.bottom - b.top]);
    }
  const frame = taken.length;
  if (m.land)
    for (const c of m.chests)
      if (!c.open && seen(c) && !out(c))
        taken.push([X(c.x) - 7, Y(c.y) - 5, X(c.x) + 7, Y(c.y) + 5]);
  const chests = taken.length,
    named = [...(m.camps || [])];
  if (m.land) named.sort((a, b) => +!!b.far - +!!a.far);
  for (const k of named) {
    if (!k.name || !(m.land && V.sc < 0.2 ? k.far : seen(k) || k.far)) continue;
    let [x, y] = [k.x, k.y - 34];
    if (m.land) {
      if (out(k)) continue;
      g.font = `${Math.round(14 * ts)}px MedievalSharp, Georgia, serif`;
      const half = g.measureText(k.name).width / 2 + 5,
        // (clear of the buttons on the right)
        px = Math.max(half + 4, Math.min(w - half - 58, X(k.x))),
        at = [Y(y), Y(k.y) + 24 * ts, Y(k.y) + 42 * ts].find(py => {
          const me = [px - half, py - 14 * ts, px + half, py + 6];
          if (me[1] < 0 || me[3] > h) return false;
          if (
            taken.some(
              (o, i) =>
                !(k.far && i >= frame && i < chests) &&
                me[0] < o[2] &&
                me[2] > o[0] &&
                me[1] < o[3] &&
                me[3] > o[1],
            )
          )
            return false;
          return taken.push(me);
        });
      if (at == null) continue;
      [x, y] = [(px - X(0)) / sc, (at - Y(0)) / sc];
    }
    word(k.name, x, y, 14, '#f3dfae');
  }
  for (const o of R.gobs) if (!o.dead && delveVis(o)) dot(o, o.boss ? 7 : 4.5, MAP.mon, '#3d0d06');
  const contract = contractTarget(R, true);
  if (contract) contractBeacon(g, contract, X(contract.x), Y(contract.y), R.t, 0);
  for (const u of R.units)
    if (!u.dead && u !== R.lead) dot(u, 5.5, RCOL[u.c.role] || '#fff', '#fff');
  if (!R.lead.dead) {
    dot(R.lead, 11, 'rgba(255,211,77,0.35)');
    dot(R.lead, 7, RCOL[R.lead.c.role] || '#fff', '#ffd34d');
  }
}

// ---------- fingers ----------
// Makes it larger or smaller, holding the point (px, py) of the sheet where it is.
function zoom(/** @type {number} */ by, px = -1, py = -1) {
  const cv = byId('rmcv'),
    dx = px < 0 ? 0 : px - cv.clientWidth / 2,
    dy = py < 0 ? 0 : py - cv.clientHeight / 2,
    was = V.sc,
    least = Math.min(cv.clientWidth / R.map.w, cv.clientHeight / R.map.h);
  V.sc = Math.max(least, Math.min(Math.max(least, cv.clientHeight / MAP.near), was * by));
  V.x += dx / was - dx / V.sc;
  V.y += dy / was - dy / V.sc;
}
let frame = 0;
const redraw = () => (frame ||= requestAnimationFrame(() => ((frame = 0), miniDraw())));

// The button and the map, added to the battle screen once (raidOpen in js/raidscreen.js).
export function miniHtml() {
  return `<button class="rmapb" id="rmapb" hidden aria-label="${t('raid.minimap')}" title="${t('raid.minimap')}">🗺️</button>`;
}
export function miniSheet() {
  return `<section class="rmini" id="rmini" hidden aria-label="${t('raid.minimap')}"><canvas id="rmcv" role="img" aria-label="${t('raid.minimapOpen')}"></canvas><h3 id="rmapt"></h3><button class="dx" id="rmapx" aria-label="${t('raid.mapClose')}">✕</button><div class="rmapz"><button data-mz="in" aria-label="${t('raid.mapIn')}">+</button><button data-mz="out" aria-label="${t('raid.mapOut')}">−</button><button data-mz="me" aria-label="${t('raid.mapParty')}">⌖</button></div></section>`;
}
/** @param {HTMLElement} root */
export function miniBind(root) {
  const cv = qs(root, '#rmcv');
  qs(root, '#rmapb').onclick = () => miniToggle();
  qs(root, '#rmapx').onclick = () => miniToggle(false);
  qs(root, '.rmapz').onclick = e => {
    const b = /** @type {Element} */ (e.target).closest('button');
    if (!b || !R) return;
    if (b.dataset.mz === 'me') V.follow = true;
    else zoom(b.dataset.mz === 'in' ? MAP.step : 1 / MAP.step);
    miniDraw();
  };
  cv.addEventListener('pointerdown', e => {
    fingers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was || !R || !V.sc || fingers.size > 2) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1],
      now = { x: e.offsetX, y: e.offsetY },
      // With two fingers, each moves the sheet by half its own way.
      share = other ? 2 : 1;
    if (other) {
      const d0 = Math.hypot(was.x - other.x, was.y - other.y),
        d1 = Math.hypot(now.x - other.x, now.y - other.y);
      if (d0 > 8 && d1 > 8) zoom(d1 / d0, (now.x + other.x) / 2, (now.y + other.y) / 2);
    }
    V.x -= (now.x - was.x) / share / V.sc;
    V.y -= (now.y - was.y) / share / V.sc;
    V.follow = false;
    fingers.set(e.pointerId, now);
    redraw();
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    cv.addEventListener(k, e => fingers.delete(/** @type {PointerEvent} */ (e).pointerId));
  cv.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      if (!R || !V.sc) return;
      zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY);
      redraw();
    },
    { passive: false },
  );
}
