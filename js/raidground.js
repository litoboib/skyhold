// The ground of a battle on the flat map: the scorched town with its road and plazas, the Mist's
// woods, snow and leaf litter, and a town defense's scenery (the broken portal, the wall and gate,
// the houses behind it). Drawn by js/raiddraw.js; the 3D battle paints its floor from raidGround too
// (js/delve3d.js).
import { R, raidRng } from './raid.js';

// Open ground: the scorched town (or old bare-rock levels) with its road and plazas.
export function raidGround(x, ox, oy, V, vh, vis, baked = false) {
  const m = R.map;
  if (R.road) return roadFloor(x, m, ox, oy, V, vh, vis, baked);
  if (!m.divide) return paintRegion(x, ox, oy, V, vh, vis, R.mist?.region === 'frost', m.road);
  for (const frost of [false, true]) {
    if (frost ? ox + V <= m.divide : ox >= m.divide) continue; // (that half is off the screen)
    x.save();
    x.beginPath();
    x.rect(frost ? m.divide : 0, 0, m.divide, m.h);
    x.clip();
    paintRegion(x, ox, oy, V, vh, vis, frost, frost ? m.eastRoad : m.road);
    x.restore();
  }
  x.save();
  // A strip of frost softens the join between the two painted terrains.
  const thaw = x.createLinearGradient(m.divide - 95, 0, m.divide + 95, 0);
  thaw.addColorStop(0, '#64797900');
  thaw.addColorStop(0.5, '#647979');
  thaw.addColorStop(1, '#64797900');
  x.fillStyle = thaw;
  x.fillRect(m.divide - 95, 0, 190, m.h);
  x.strokeStyle = '#4a5046';
  x.lineWidth = 54;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(430, 1290);
  x.bezierCurveTo(710, 1220, 1000, 1360, 1260, 1290);
  x.stroke();
  x.lineWidth = 43;
  x.strokeStyle = '#928775';
  x.stroke();
  x.strokeStyle = '#776d60';
  x.lineWidth = 26;
  x.stroke();
  x.restore();
}
// The snow lying in the Frozen Reach: soft uneven drifts (and blue hollows between them) where the
// map has patches, and flecks of every size strewn about, thicker on the drifts. Shaped once for
// each map, by dice of its own, so it stays put from frame to frame and changes nothing else.
/** @typedef {{ x: number, y: number, r: number, col: string, path: Path2D }} Snow */
/** @type {WeakMap<object, { drifts: Snow[], flecks: Snow[] }>} */
const SNOW = new WeakMap();
/** @param {NonNullable<typeof R>['map']} m */
function snowOf(m) {
  const made = SNOW.get(m);
  if (made) return made;
  const rnd = raidRng(4099),
    left = m.divide || 0,
    here = m.patches.filter(p => p.x + p.r * 1.4 > left),
    /** @type {Snow[]} */
    drifts = [],
    /** @type {Map<string, Snow>} */
    flecks = new Map();
  for (const p of here) {
    // An uneven outline, drawn twice, the second smaller: the edge fades instead of ending.
    const n = 9,
      turn = rnd() * 7,
      rim = Array.from({ length: n }, (_, i) => {
        const a = turn + ((i + rnd() * 0.6) / n) * Math.PI * 2,
          far = p.r * (0.7 + rnd() * 0.55);
        return [Math.cos(a) * far, Math.sin(a) * far * 0.6];
      });
    for (const k of [1.08, 0.72]) {
      const path = new Path2D(),
        mid = (/** @type {number} */ i) => {
          const a = rim[i % n],
            b = rim[(i + 1) % n];
          return [p.x + ((a[0] + b[0]) / 2) * k, p.y + ((a[1] + b[1]) / 2) * k];
        };
      path.moveTo(mid(0)[0], mid(0)[1]);
      for (let i = 1; i <= n; i++) {
        const at = rim[i % n],
          to = mid(i);
        path.quadraticCurveTo(p.x + at[0] * k, p.y + at[1] * k, to[0], to[1]);
      }
      drifts.push({
        x: p.x,
        y: p.y,
        r: p.r * 1.3,
        col: p.d < 0.5 ? '#d8f4ff30' : '#41678c24',
        path,
      });
    }
  }
  // Flecks close together and equally bright are one shape, so a frame draws only a few.
  const cell = 120,
    banks = here.filter(p => p.d < 0.5);
  for (let i = 0; i < 1800; i++) {
    const bank = i % 5 < 2 ? banks[Math.floor(rnd() * banks.length)] : null,
      a = rnd() * 7,
      far = bank ? (rnd() + rnd()) * bank.r * 0.8 : 0,
      x = bank ? bank.x + Math.cos(a) * far : left + rnd() * (m.w - left),
      y = bank ? bank.y + Math.sin(a) * far * 0.6 : rnd() * m.h,
      size = 0.6 + rnd() ** 4 * 3.4,
      col = rnd() < 0.6 ? '#eefaff58' : '#f6fcffa8',
      cx = Math.floor(x / cell),
      cy = Math.floor(y / cell),
      key = cx + ',' + cy + col;
    let f = flecks.get(key);
    if (!f) {
      f = { x: (cx + 0.5) * cell, y: (cy + 0.5) * cell, r: cell * 0.6, col, path: new Path2D() };
      flecks.set(key, f);
    }
    // A big one is a small clump, not an oval.
    for (let j = size > 1.8 ? 3 : 1; j > 0; j--) {
      const px = x + (rnd() - 0.5) * size * 1.6,
        py = y + (rnd() - 0.5) * size,
        s = size * (0.6 + rnd() * 0.4);
      f.path.moveTo(px + s, py);
      f.path.ellipse(px, py, s, s * (0.55 + rnd() * 0.3), 0, 0, 7);
    }
  }
  const all = { drifts, flecks: [...flecks.values()] };
  SNOW.set(m, all);
  return all;
}
// The woods' leaf litter, strewn round each patch in the same way: green leaves and some tan ones.
/** @type {WeakMap<object, Snow[]>} */
const LITTER = new WeakMap();
/** @param {NonNullable<typeof R>['map']} m */
function litterOf(m) {
  const made = LITTER.get(m);
  if (made) return made;
  const rnd = raidRng(6073),
    /** @type {Snow[]} */
    all = [];
  for (const p of m.patches) {
    if (m.divide && p.x - p.r * 1.2 > m.divide) continue;
    for (const [col, n] of /** @type {[string, number][]} */ ([
      ['#81935169', 10],
      ['#d4a65275', 5],
    ])) {
      const path = new Path2D();
      for (let i = 0; i < n; i++) {
        const a = rnd() * 7,
          far = Math.sqrt(rnd()) * p.r * 1.15,
          lx = p.x + Math.cos(a) * far,
          ly = p.y + Math.sin(a) * far,
          long = 2.2 + rnd() * 2.6,
          turn = rnd() * 7;
        path.moveTo(lx + Math.cos(turn) * long, ly + Math.sin(turn) * long);
        path.ellipse(lx, ly, long, long * (0.3 + rnd() * 0.2), turn, 0, 7);
      }
      all.push({ x: p.x, y: p.y, r: p.r * 1.2 + 5, col, path });
    }
  }
  LITTER.set(m, all);
  return all;
}
/** @param {CanvasRenderingContext2D} x @param {Snow[]} list */
function paintSnow(x, list, vis) {
  for (const s of list) {
    if (!vis(s.x, s.y, s.r)) continue;
    x.fillStyle = s.col;
    x.fill(s.path);
  }
}
function paintRegion(x, ox, oy, V, vh, vis, frost, road) {
  const dun = R.map.theme === 'dungeon',
    dfn = R.map.theme === 'defense';
  x.fillStyle = frost
    ? '#889eaf'
    : R.mist
      ? '#253e37'
      : dun
        ? '#1d1b19'
        : dfn
          ? '#3b4430'
          : '#4a3d31';
  x.fillRect(ox, oy, V, vh);
  const snow = frost ? snowOf(R.map) : null;
  if (snow) paintSnow(x, snow.drifts, vis);
  else
    R.map.patches.forEach(p => {
      if (!vis(p.x, p.y, p.r)) return;
      x.fillStyle = dun
        ? p.d < 0.5
          ? 'rgba(0,0,0,.35)'
          : 'rgba(70,64,58,.25)'
        : p.d < 0.5
          ? 'rgba(30,24,20,.35)'
          : 'rgba(110,96,70,.25)';
      x.beginPath();
      x.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, 7);
      x.fill();
    });
  // Cobbled road through the districts.
  x.lineCap = 'round';
  x.lineJoin = 'round';
  (frost
    ? [
        ['#b4cad8', 95],
        ['#658097', 77],
        ['#52647a', 46],
      ]
    : R.mist
      ? [
          ['#324638', 97],
          ['#53583d', 74],
          ['#736446', 49],
        ]
      : dun
        ? [
            ['#0e0d0c', 92],
            ['#3a3530', 76],
          ]
        : [
            ['#2f2720', 64],
            ['#7b6d5c', 54],
          ]
  ).forEach(([c, w]) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.beginPath();
    road.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
    x.stroke();
  });
  if (snow) return paintSnow(x, snow.flecks, vis);
  if (R.mist) {
    // Moss banks with damp leaf litter along the trail.
    return paintSnow(x, litterOf(R.map), vis);
  }
  x.setLineDash([3, 9]);
  x.strokeStyle = 'rgba(40,32,26,.5)';
  x.lineWidth = 40;
  x.beginPath();
  road.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
  x.stroke();
  x.setLineDash([]);
  // Plazas, or underground chambers.
  R.map.camps.forEach(k => {
    if (dfn || !vis(k.x, k.y, 180)) return;
    if (dun) {
      x.fillStyle = '#0e0d0c';
      x.beginPath();
      x.ellipse(k.x, k.y, 166, 132, 0, 0, 7);
      x.fill();
      x.fillStyle = k.freed ? '#4a443d' : '#3a3530';
      x.beginPath();
      x.ellipse(k.x, k.y, 154, 120, 0, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(0,0,0,.25)';
      x.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) {
        x.beginPath();
        x.moveTo(k.x - 136, k.y + i * 30);
        x.lineTo(k.x + 136, k.y + i * 30);
        x.stroke();
      }
      return;
    }
    x.fillStyle = '#6d604f';
    x.beginPath();
    x.arc(k.x, k.y, 95, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(30,24,20,.4)';
    x.lineWidth = 3;
    x.stroke();
  });
}
export function raidDrawDefense(x, vis) {
  const m = R.map,
    p = m.portal,
    gt = m.gate;
  if (vis(p.x, p.y, 120)) {
    const pulse = Math.sin(R.t * 3) * 0.5 + 0.5;
    x.fillStyle = '#2a2622';
    x.beginPath();
    x.ellipse(p.x, p.y, 110, 70, 0, 0, 7);
    x.fill();
    const g = x.createRadialGradient(p.x, p.y, 4, p.x, p.y, 80);
    g.addColorStop(0, `rgba(190,90,255,${0.6 + 0.3 * pulse})`);
    g.addColorStop(1, 'rgba(60,20,90,0)');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(p.x, p.y, 90, 56, 0, 0, 7);
    x.fill();
    x.strokeStyle = '#6a635b';
    x.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      x.beginPath();
      x.moveTo(p.x + Math.cos(a) * 95, p.y + Math.sin(a) * 60);
      x.lineTo(p.x + Math.cos(a + 0.4) * 118, p.y + Math.sin(a + 0.4) * 76);
      x.stroke();
    }
  }
  if (vis(gt.x, gt.y, 500)) {
    // Town wall with an open gate.
    x.fillStyle = '#6d665e';
    x.fillRect(0, gt.y - 12, gt.x - 60, 24);
    x.fillRect(gt.x + 60, gt.y - 12, m.w - gt.x - 60, 24);
    x.fillStyle = '#4e4842';
    for (let i = 0; i < m.w; i += 60)
      if (Math.abs(i + 7 - gt.x) > 70) x.fillRect(i, gt.y - 20, 14, 10);
    x.fillStyle = '#7a5a3a';
    x.fillRect(gt.x - 64, gt.y - 18, 10, 36);
    x.fillRect(gt.x + 54, gt.y - 18, 10, 36);
  }
  m.town.forEach(h => {
    if (!vis(h.x, h.y, 80)) return;
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.fillRect(h.x - h.w / 2 + 4, h.y - h.h / 2 + 6, h.w, h.h);
    x.fillStyle = '#8a7058';
    x.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    x.fillStyle = h.c < 0.5 ? '#9b4a3a' : '#5c6a8a';
    x.beginPath();
    x.moveTo(h.x - h.w / 2 - 4, h.y - h.h / 2 + 4);
    x.lineTo(h.x, h.y - h.h / 2 - 16);
    x.lineTo(h.x + h.w / 2 + 4, h.y - h.h / 2 + 4);
    x.fill();
    x.fillStyle = '#ffd98a';
    x.fillRect(h.x - 6, h.y - 4, 12, 10);
  });
}

// The designer's test sheet. The same paint goes under the 3D figures and on the flat map.
function roadFloor(x, m, ox, oy, V, vh, vis, baked) {
  if (m.daylight && !baked) {
    // One painting per instance, including on the flat view. The map is never saved.
    if (!m.paint) {
      const cv = document.createElement('canvas');
      cv.width = m.w / 2;
      cv.height = m.h / 2;
      const ctx = cv.getContext('2d');
      if (ctx) {
        ctx.scale(0.5, 0.5);
        roadFloor(ctx, m, 0, 0, m.w, m.h, () => true, true);
        m.paint = cv;
      }
    }
    if (m.paint) x.drawImage(m.paint, 0, 0, m.w, m.h);
  }
  x.save();
  x.fillStyle = m.daylight ? '#848b42' : '#374637';
  if (!m.daylight || baked) x.fillRect(ox, oy, V, vh);
  for (const p of m.daylight && !baked ? [] : m.patches) {
    if (!vis(p.x, p.y, p.r)) continue;
    x.fillStyle = m.daylight
      ? p.d < 0.5
        ? '#52683555'
        : '#b8a64b66'
      : p.d < 0.5
        ? '#1f342a77'
        : '#7d794d55';
    x.beginPath();
    x.ellipse(p.x, p.y, p.r, p.r * 0.55, 0, 0, 7);
    x.fill();
  }
  if (m.blocks) furrows(x, m, vis, baked);
  for (const p of m.tiles) {
    x.fillStyle = '#766447';
    x.fillRect(p.x - 50, p.y - 50, 100, 100);
    for (let j = -1; j < 2; j++) {
      x.fillStyle = '#907757';
      x.fillRect(p.x - 45, p.y + 32 * j - 14, 90, 28);
    }
  }
  for (const p of m.walls) {
    x.fillStyle = '#191d1b';
    x.fillRect(p.x - 50, p.y - 50, 100, 100);
    x.fillStyle = '#77756c';
    x.fillRect(p.x - 47, p.y - 47, 94, 94);
  }
  for (const p of [m.circle, m.entrance, m.exit]) {
    x.strokeStyle = p === m.circle || (p === m.exit && m.finalCircle) ? '#83fff3' : '#ffe69f';
    x.lineWidth = 5;
    x.beginPath();
    x.arc(p.x, p.y, m.blocks ? 43 : 55, 0, 7);
    x.stroke();
    x.beginPath();
    x.arc(p.x, p.y, m.blocks ? 34 : 44, 0, 7);
    x.stroke();
    const d = p === m.entrance ? -1 : 1;
    x.beginPath();
    x.moveTo(p.x - 21, p.y);
    x.lineTo(p.x, p.y - 23 * d);
    x.lineTo(p.x + 21, p.y);
    if (p === m.circle) {
      x.lineTo(p.x, p.y + 23);
      x.closePath();
    }
    x.stroke();
  }
  x.restore();
}

// Painted once for the 3D floor and directly for phones with the flat view.
function furrows(x, m, vis, baked) {
  const roll = raidRng(413);
  x.save();
  if (!m.daylight || baked) {
    if (m.daylight) {
      for (let i = 0; i < 45000; i++) {
        const a = roll() * m.w,
          b = roll() * m.h;
        x.fillStyle = roll() < 0.45 ? '#44552668' : '#e5d78085';
        x.fillRect(a, b, 2 + roll() * 4, 3 + roll() * 6);
      }
      for (const [left, top, w, h, straw] of [
        [0, 2570, 759, 430, 0],
        [946, 2650, 1054, 350, 1],
        [1190, 2230, 500, 380, 1],
        [0, 1520, 490, 600, 0],
      ]) {
        x.save();
        x.translate(left, top);
        x.fillStyle = straw ? '#ca993e' : '#885032';
        x.fillRect(0, 0, w, h);
        x.beginPath();
        x.rect(0, 0, w, h);
        x.clip();
        for (let j = -h; j < w + h; j += straw ? 21 : 28) {
          x.beginPath();
          x.moveTo(j, 0);
          x.lineTo(j + (straw ? -0.24 : 0.42) * h, h);
          x.strokeStyle = straw ? '#a77939' : '#593822';
          x.lineWidth = straw ? 5 : 14;
          x.stroke();
          x.strokeStyle = straw ? '#edc460' : '#bb7950';
          x.lineWidth = 5;
          x.translate(7, 0);
          x.stroke();
          x.translate(-7, 0);
        }
        for (let j = 0; j < (w * h) / 120; j++) {
          x.fillStyle = straw ? '#ffe492bf' : roll() < 0.5 ? '#40261665' : '#d4976390';
          x.fillRect(w * roll(), h * roll(), 3 + roll() * 4, straw ? 8 : 4);
        }
        x.restore();
      }
      x.fillStyle = '#4b532c';
      x.beginPath();
      x.ellipse(442, 2355, 224, 144, -0.22, 0, 7);
      x.fill();
    }
    x.lineCap = x.lineJoin = 'round';
    for (const line of [m.road, m.eastRoad, ...(m.sideRoad ? [m.sideRoad] : [])]) {
      const path = new Path2D();
      for (const p of line) path.lineTo(p.x, p.y);
      for (const [width, c] of m.daylight
        ? [
            [226, '#ac873933'],
            [209, '#cca35855'],
            [194, '#e1b87188'],
            [171, '#d9ad6ca8'],
            [146, '#cfa367'],
            [106, '#b98951'],
            [90, '#d3aa70'],
            [54, '#dbb47b'],
          ]
        : [
            [m.width, '#675536'],
            [m.width - 10, '#957849'],
            [m.width - 34, '#ac8955'],
            [90, '#8f6e43'],
            [80, '#a88a56'],
          ]) {
        x.strokeStyle = c;
        x.lineWidth = width;
        x.stroke(path);
      }
    }
    for (let i = 0; i < 6200; i++) {
      const a = roll() * m.w,
        b = roll() * m.h,
        r = roll();
      if (!vis(a, b, 8)) continue;
      x.fillStyle = r < 0.5 ? '#221b1338' : '#ffed992e';
      x.fillRect(a, b, 2 + 6 * r, 2);
    }
  }
  for (const b of m.blocks.concat(m.dressing || [])) {
    const { x: a, y: y, w, h, kind } = b;
    if (!vis(a, y, Math.max(w, h))) continue;
    x.save();
    x.translate(a, y);
    if (m.daylight && baked) {
      x.fillStyle = '#3828184f';
      x.beginPath();
      x.ellipse(-w * 0.14, h * 0.13, w * 0.62, h * 0.51, -0.16, 0, 7);
      x.fill();
      x.restore();
      continue;
    }
    if (!m.daylight) {
      x.fillStyle = '#211e1a69';
      x.fillRect(-w / 2, -h / 2, w, h);
    }
    if (kind === 'fence') {
      if (h > w) x.rotate(Math.PI / 2);
      const d = Math.max(w, h);
      x.fillStyle = '#b18553';
      x.fillRect(-d / 2, -5, d, 10);
      for (let j = 9; j < d; j += 45) {
        x.fillStyle = '#624329';
        x.fillRect(j - d / 2, -10, 14, 20);
      }
    } else if (kind === 'ruined') {
      x.strokeStyle = '#928773';
      x.lineWidth = 21;
      x.strokeRect(-w * 0.44, -h * 0.41, w * 0.88, h * 0.82);
      x.fillStyle = '#594632';
      x.fillRect(-w * 0.4, -10, w * 0.65, 14);
    } else if (kind === 'sack' || kind === 'baskets') {
      x.fillStyle = kind === 'sack' ? '#e2be80' : '#89582b';
      x.beginPath();
      x.ellipse(0, 0, w * 0.45, h * 0.43, 0, 0, 7);
      x.fill();
      x.strokeStyle = '#502f19';
      x.lineWidth = 4;
      x.stroke();
    } else if (kind === 'tent') {
      x.fillStyle = '#996643';
      x.beginPath();
      x.moveTo(-w * 0.45, h * 0.38);
      x.lineTo(0, -h * 0.45);
      x.lineTo(w * 0.45, h * 0.38);
      x.fill();
      x.fillStyle = '#33251d';
      x.fillRect(-12, 0, 24, h * 0.38);
    } else if (kind === 'campfire') {
      for (let i = 0; i < 8; i++) {
        x.rotate(Math.PI / 4);
        x.fillStyle = '#787165';
        x.fillRect(21, -9, 16, 18);
        x.fillStyle = '#3b2a20';
        x.fillRect(-16, -4, 32, 8);
      }
    } else if (kind === 'cart' || kind === 'crates') {
      x.fillStyle = '#7d4b2f';
      x.fillRect(-w * 0.35, -34, w * 0.7, 68);
      for (let j = -28; j < 32; j += 12) {
        x.fillStyle = '#ca995a';
        x.fillRect(-w * 0.33, j, w * 0.66, 8);
      }
      if (kind === 'cart')
        for (const sign of [-1, 1]) {
          x.fillStyle = '#352c20';
          x.fillRect(-31, sign * 36 - 6, 50, 12);
        }
    } else {
      const rnd = raidRng(a + y),
        rock = kind === 'rocks',
        tree = kind === 'trees' || kind === 'thicket';
      if (kind === 'thicket') {
        x.fillStyle = '#203d27';
        x.fillRect(-w / 2, -h / 2, w, h);
      }
      for (let j = 0; j < (w * h) / 1500; j++) {
        const u = (rnd() - 0.5) * (w - 46),
          v = (rnd() - 0.5) * (h - 46);
        x.fillStyle = rock ? '#605c54' : tree ? '#19372b' : '#384825';
        x.beginPath();
        x.arc(u, v, 25, 0, 7);
        x.fill();
        x.fillStyle = rock ? '#969284' : tree ? '#386044' : '#778345';
        x.beginPath();
        x.arc(u - 4, v - 6, 12 + rnd() * 8, 0, 7);
        x.fill();
      }
    }
    x.restore();
  }
  x.restore();
}
