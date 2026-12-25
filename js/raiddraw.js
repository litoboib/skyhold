import { lootDraw } from './loot.js';
import { contractTarget, contractBeacon } from './contractmarker.js';
// Drawing a battle on the flat map: ground, scenery, monsters, champions, marks and effects.
// ---------- drawing (all original, procedural art) ----------
// Dungeon break scenery: the broken portal, the town wall and gate, and the houses behind it.
import { drawCastRing, drawHeal } from './healcast.js';
import { gradeOf, itemIcon } from './inventory.js';
import { RI } from './champions.js';
import { DELVE, RAID } from './dungeons.js';
import { famOf, kindOf } from './combat.js';
import { R, RCOL, raidRng, rclamp, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidDrawRings, raidDrawSweep } from './raidcontrol.js';
import { delveSeen, delveShown } from './delve.js';
import { delveDark, delveFloor, delveMarks, delveProps } from './delvedraw.js';
import { boltMark, clawMark, dustPuff, hitFlash, hitGlints, slashMark } from './hitfx.js';
import { buffMotes, selfHealGlow, woundMarks } from './woundmarks.js';
import { fallMarks, ringMark } from './groundmarks.js';
import { hitNumbers } from './hitnumbers.js';
import { bossBar, crowded, kegMark, trickMarks, urgent } from './castmarks.js';
import { shieldMark } from './trickmarks.js';
import { underfoot } from './classskillsfx.js';
import { bannersUp, supportMarks } from './supportmarks.js';
import { beyondDots, guardDot, streetFloor } from './openingstreetview.js';
import { districtBanner, fxDraw, fxJolt, fxMotes, fxOffset, fxSnow, fxTick } from './fx.js';

function raidDrawDefense(x, vis) {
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
function raidShade(hex) {
  const n = parseInt(hex.slice(1), 16),
    f = v => Math.round(v * 0.72);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
// One monster, drawn by kind. c is its body colour.
function raidMonster(x, g, r, bob, c) {
  // The drawing style: the kind's own, else its family's (see FAMILY in js/monsters.js).
  const m = kindOf(g).draw || famOf(g.family || R.mon).draw,
    y = g.y + bob;
  x.fillStyle = c;
  if (m === 'wolf') {
    // Long body facing its target, pointed ears, tail.
    const a = g.tgt ? Math.atan2(g.tgt.y - g.y, g.tgt.x - g.x) : (g.face ?? Math.PI / 2);
    x.save();
    x.translate(g.x, y);
    x.rotate(a);
    x.beginPath();
    x.ellipse(0, 0, r * 1.4, r * 0.7, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(r * 1.3, 0, r * 0.62, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(r * 1.1, -r * 0.4);
    x.lineTo(r * 1.2, -r * 1.05);
    x.lineTo(r * 1.5, -r * 0.45);
    x.moveTo(r * 1.1, r * 0.4);
    x.lineTo(r * 1.2, r * 1.05);
    x.lineTo(r * 1.5, r * 0.45);
    x.fill();
    x.strokeStyle = c;
    x.lineWidth = r * 0.35;
    x.beginPath();
    x.moveTo(-r * 1.3, 0);
    x.lineTo(-r * 2, Math.sin(g.wob) * r * 0.5);
    x.stroke();
    if (g.k === 'thornhart') {
      x.lineWidth = 2;
      x.strokeStyle = '#ffe493';
      for (const side of [-1, 1]) {
        x.beginPath();
        x.moveTo(r, 0);
        x.lineTo(0.7 * r, side * r);
        x.lineTo(0, side * r * 1.5);
        x.moveTo(0.7 * r, side * r);
        x.lineTo(0.9 * r, side * r * 1.55);
        x.stroke();
      }
    }
    x.fillStyle = '#ffd34d';
    x.fillRect(r * 1.45, -r * 0.3, r * 0.2, r * 0.18);
    x.fillRect(r * 1.45, r * 0.12, r * 0.2, r * 0.18);
    x.restore();
  } else if (m === 'bones') {
    // Skull with dark sockets over a ribcage.
    x.fillRect(g.x - r * 0.55, y + r * 0.35, r * 1.1, r * 0.9);
    x.fillStyle = '#3a342c';
    for (let i = 0; i < 3; i++)
      x.fillRect(g.x - r * 0.45, y + r * 0.5 + i * r * 0.26, r * 0.9, r * 0.09);
    x.fillStyle = c;
    x.beginPath();
    x.arc(g.x, y - r * 0.1, r * 0.8, 0, 7);
    x.fill();
    x.fillStyle = '#1a1612';
    x.beginPath();
    x.arc(g.x - r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.arc(g.x + r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.fill();
    x.fillRect(g.x - r * 0.3, y + r * 0.3, r * 0.6, r * 0.1);
  } else if (m === 'ghost') {
    // Hooded, see-through shape with a ragged hem.
    x.globalAlpha = 0.75;
    x.beginPath();
    x.moveTo(g.x - r, y + r);
    x.quadraticCurveTo(g.x - r * 1.1, y - r * 1.3, g.x, y - r * 1.2);
    x.quadraticCurveTo(g.x + r * 1.1, y - r * 1.3, g.x + r, y + r);
    for (let i = 4; i >= 0; i--)
      x.lineTo(g.x - r + (i * r) / 2, y + r + (i % 2 ? 0 : -r * 0.35) + Math.sin(g.wob + i) * 2);
    x.fill();
    x.globalAlpha = 1;
    x.fillStyle = '#0c0e1c';
    x.beginPath();
    x.ellipse(g.x, y - r * 0.35, r * 0.55, r * 0.45, 0, 0, 7);
    x.fill();
    x.fillStyle = '#8ff0ff';
    x.fillRect(g.x - r * 0.3, y - r * 0.45, r * 0.18, r * 0.14);
    x.fillRect(g.x + r * 0.12, y - r * 0.45, r * 0.18, r * 0.14);
  } else {
    // Goblins and orcs: round head with ears; orcs get tusks.
    const ear = m === 'tusks' ? 1.25 : 1.7;
    x.beginPath();
    x.moveTo(g.x - r * 0.8, y - r * 0.3);
    x.lineTo(g.x - r * ear, y - r * 0.9);
    x.lineTo(g.x - r * 0.5, y - r * 0.9);
    x.moveTo(g.x + r * 0.8, y - r * 0.3);
    x.lineTo(g.x + r * ear, y - r * 0.9);
    x.lineTo(g.x + r * 0.5, y - r * 0.9);
    x.fill();
    x.beginPath();
    x.arc(g.x, y, r, 0, 7);
    x.fill();
    x.fillStyle = m === 'tusks' ? '#ff5a3a' : '#ffdf3a';
    x.fillRect(g.x - r * 0.45, y - r * 0.2, r * 0.25, r * 0.2);
    x.fillRect(g.x + r * 0.2, y - r * 0.2, r * 0.25, r * 0.2);
    if (m === 'tusks') {
      x.fillStyle = '#f1ead8';
      x.beginPath();
      x.moveTo(g.x - r * 0.4, y + r * 0.35);
      x.lineTo(g.x - r * 0.3, y + r * 0.05);
      x.lineTo(g.x - r * 0.2, y + r * 0.35);
      x.moveTo(g.x + r * 0.2, y + r * 0.35);
      x.lineTo(g.x + r * 0.3, y + r * 0.05);
      x.lineTo(g.x + r * 0.4, y + r * 0.35);
      x.fill();
    }
  }
}
// Open ground: the scorched town (or old bare-rock levels) with its road and plazas.
export function raidGround(x, ox, oy, V, vh, vis) {
  const m = R.map;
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
// The marks on the ground around champion u: retreating, selected, their order, a shield, and
// whether a previewed heal reaches them (returned). Shared by the 2D and 3D views.
export function raidUnitMarks(x, u, hv) {
  if (u.cast) drawCastRing(x, u);
  if (u.state === 'retreat') {
    x.strokeStyle = 'rgba(125,255,168,.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  if (R.sel === u) {
    x.strokeStyle = '#ffd34d';
    x.lineWidth = 2.5;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.arc(u.x, u.y, 20, R.t * 2, R.t * 2 + 7);
    x.stroke();
    x.setLineDash([]);
  }
  // Before a town's defense starts: where they will go. (In the fight that is not marked.)
  if (R.brief && u.order?.k === 'move') {
    x.strokeStyle = '#ffd34d';
    x.lineWidth = 2;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(u.order.x, u.order.y);
    x.stroke();
    x.beginPath();
    x.arc(u.order.x, u.order.y, 12, 0, 7);
    x.stroke();
    x.setLineDash([]);
  }
  // An attack order: a dashed line to the monster. (Where they walk is not marked.)
  if (u.order && u.order.k === 'attack') {
    const g = u.order.g;
    x.strokeStyle = 'rgba(255,110,90,.7)';
    x.lineWidth = 1.5;
    x.setLineDash([4, 5]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(g.x, g.y);
    x.stroke();
    x.setLineDash([]);
  }
  // A Shield Bubble: a faint blue bubble round them while it lasts (flickering out at the end).
  if (u.bubT > 0) {
    const a = u.bubT < 1 ? 0.5 + 0.5 * Math.sin(R.t * 20) : 1;
    x.fillStyle = `rgba(143,216,255,${0.16 * a})`;
    x.strokeStyle = `rgba(190,235,255,${0.55 * a})`;
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(u.x, u.y, 21, 0, 7);
    x.fill();
    x.stroke();
  }
  if (u.sh > 0) {
    x.strokeStyle = 'rgba(159,196,255,.8)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 16, 0, 7);
    x.stroke();
  }
  // While a heal is previewed: allies it can reach glow, the rest fade.
  const reach = hv && R.pv && rdist(u, R.pv.u) < hv.r;
  if (reach) {
    x.strokeStyle = 'rgba(125,255,168,.95)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  return reach;
}
// Arrows, bolts, beams, slashes, claws, rings, heals and puffs, in level coordinates.
function raidDrawFx(x) {
  R.fx.forEach(f => {
    if (f.k === 'arrow' || f.k === 'bolt' || f.k === 'beam') {
      const p = f.k === 'beam' ? 1 : 1 - f.t / (f.k === 'arrow' ? 0.18 : 0.22);
      const hx = f.x + (f.x2 - f.x) * p,
        hy = f.y + (f.y2 - f.y) * p,
        a = Math.atan2(f.y2 - f.y, f.x2 - f.x),
        tail = { x: hx - Math.cos(a) * 12, y: hy - Math.sin(a) * 12 };
      if (f.k === 'bolt') return boltMark(x, tail, { x: hx, y: hy }, f.col, 0.8);
      x.strokeStyle = f.k === 'beam' ? 'rgba(125,255,168,.7)' : '#e8dcc0';
      x.lineWidth = 2;
      x.beginPath();
      if (f.k === 'beam') {
        x.moveTo(f.x, f.y);
        x.lineTo(f.x2, f.y2);
      } else {
        x.moveTo(tail.x, tail.y);
        x.lineTo(hx, hy);
      }
      x.stroke();
    } else if (f.k === 'sweep') raidDrawSweep(x, f);
    else if (f.k === 'slash') slashMark(x, f.x, f.y, f.a, f.t / 0.2, 0.85);
    else if (f.k === 'claw') clawMark(x, f.x, f.y, f.t / 0.15, 0.8);
    else if (f.k === 'ring') {
      if (!underfoot(f)) ringMark(x, f);
      fallMarks(x, f, flat);
    } else if (f.k === 'heal') drawHeal(x, f.x, f.y, f.t);
    else if (f.k === 'puff') dustPuff(x, f.x, f.y, f.t, 0.8);
  });
}
// Where something h high over a spot is drawn on the flat map.
const flat = (/** @type {number} */ px, /** @type {number} */ h, /** @type {number} */ py) => ({
  x: px,
  y: py - h * 12,
});
export function raidDraw() {
  const cv = document.getElementById('rcv');
  if (!cv || !R) return;
  const dpr = window.devicePixelRatio || 1,
    cw = cv.clientWidth,
    ch = cv.clientHeight;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
  }
  // Exploring, the camera stays close on the leader; otherwise it frames the whole party.
  const V = R.ex && !R.auto ? DELVE.view : RAID.view,
    x = cv.getContext('2d'),
    sc = (cw / V) * dpr,
    vh = (ch * dpr) / sc;
  // The camera stays on the selected champion, else (exploring) the leader, else the party,
  // in the middle of the screen.
  const al =
    R.sel && !R.sel.dead
      ? [R.sel]
      : R.ex && R.lead && !R.lead.dead
        ? [R.lead]
        : raidAlive().length
          ? raidAlive()
          : R.units;
  const fx = al.reduce((a, u) => a + u.x, 0) / al.length,
    fy = al.reduce((a, u) => a + u.y, 0) / al.length,
    // Up to the map's edges; the camera may look a little past the bottom edge, so the party
    // never sits under the buttons.
    cx = (/** @type {number} */ v) => rclamp(v, V / 2, R.map.w - V / 2),
    cy = (/** @type {number} */ v) => rclamp(v, vh / 2, R.map.h - vh / 2 + 150),
    tx = cx(fx),
    ty = cy(fy);
  if (!R.camSet) {
    R.camSet = true;
    R.cam = { x: tx, y: ty };
  }
  const k = 0.08;
  R.cam.x += (tx - R.cam.x) * k;
  R.cam.y += (ty - R.cam.y) * k;
  const now = performance.now();
  fxTick(Math.min(0.05, (now - (R.fxLast || now)) / 1000));
  R.fxLast = now;
  const jolt = fxJolt(),
    ox = R.cam.x - V / 2 + jolt.x,
    oy = R.cam.y - vh / 2 + jolt.y,
    vis = (px, py, m) => px > ox - m && px < ox + V + m && py > oy - m && py < oy + vh + m;
  R.vp = { sc, ox, oy, dpr };
  x.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  const dun = R.map.theme === 'dungeon',
    dfn = R.map.theme === 'defense',
    town = R.map.theme === 'town';
  // Stone halls (js/delve.js), or the open ground of the town and the old dungeon.
  if (R.map.theme === 'street') streetFloor(x, ox, oy, V, vh);
  else if (R.map.rooms) delveFloor(x, ox, oy, V, vh);
  else raidGround(x, ox, oy, V, vh, vis);
  // Broken town wall and gate at the south edge.
  if (dun && !R.map.rooms && vis(R.map.w / 2, R.map.h - 20, 300)) {
    // Stairs down from the portal.
    for (let i = 0; i < 5; i++) {
      x.fillStyle = i % 2 ? '#4f4943' : '#5c564f';
      x.fillRect(R.map.w / 2 - 50, R.map.h - 12 - i * 9, 100, 9);
    }
  }
  if (dfn) raidDrawDefense(x, vis);
  if (town)
    for (let edge = 0; edge < R.map.w; edge += RAID.w) {
      if (!vis(edge + RAID.w / 2, RAID.h - 20, 500)) continue;
      x.save();
      x.translate(edge, 0);
      x.fillStyle = '#5d5650';
      x.fillRect(0, RAID.h - 30, RAID.w / 2 - 60, 18);
      x.fillRect(RAID.w / 2 + 60, RAID.h - 30, RAID.w / 2 - 60, 18);
      x.fillStyle = '#3a3531';
      for (let i = 0; i < RAID.w; i += 70)
        if (Math.abs(i - RAID.w / 2) > 70) x.fillRect(i, RAID.h - 36, 14, 8);
      x.restore();
    }
  if (R.mist)
    for (const p of R.map.trees) {
      if (!vis(p.x, p.y, 105)) continue;
      x.save();
      x.translate(p.x, p.y);
      x.scale(p.s, p.s);
      x.fillStyle = '#061c1b77';
      x.beginPath();
      x.ellipse(0, 0, 34, 14, 0, 0, 7);
      x.fill();
      x.fillStyle = '#51392b';
      x.fillRect(-5, -36, 10, 36);
      for (let i = 0; i < 3; i++) {
        const w = 31 - i * 6,
          h = -13 - i * 16;
        x.fillStyle = (R.map.divide ? p.x >= R.map.divide : R.mist.region === 'frost')
          ? ['#304965', '#7298af', '#d9effa'][i]
          : ['#112928', '#184037', '#285446'][i];
        x.beginPath();
        x.moveTo(-w, h);
        x.lineTo(0, h - 41);
        x.lineTo(w, h);
        x.lineTo(0, h - 5);
        x.fill();
      }
      x.restore();
    }
  // Ruined houses.
  R.map.rubble.forEach(r => {
    if (!vis(r.x, r.y, 10)) return;
    x.fillStyle = '#6e665e';
    x.fillRect(r.x, r.y, r.s, r.s * 0.7);
  });
  R.map.houses.forEach(h => {
    if (!vis(h.x, h.y, 140)) return;
    const freed = R.map.camps[h.camp].freed;
    x.save();
    x.translate(h.x, h.y);
    x.rotate(h.rot);
    x.fillStyle = '#2b2420';
    x.fillRect(-h.w / 2 + 4, -h.h / 2 + 6, h.w, h.h);
    x.fillStyle = freed ? '#6b5a48' : '#3d332b';
    x.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    x.strokeStyle = '#8f8478';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(-h.w / 2, -h.h / 2 + h.h * h.br * 0.6);
    x.lineTo(-h.w / 2, -h.h / 2);
    x.lineTo(h.w / 2 - h.w * 0.3 * h.br, -h.h / 2);
    x.moveTo(h.w / 2, -h.h / 2 + h.h * 0.3);
    x.lineTo(h.w / 2, h.h / 2);
    x.lineTo(-h.w / 2 + h.w * 0.4, h.h / 2);
    x.stroke();
    x.strokeStyle = '#1e1915';
    x.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      x.beginPath();
      x.moveTo(i * h.w * 0.25 - 10, -h.h / 2 + 8);
      x.lineTo(i * h.w * 0.25 + 12, h.h / 2 - 8);
      x.stroke();
    }
    x.restore();
  });
  // Stone pillars in the chambers.
  (R.map.pillars || []).forEach(p => {
    if (!vis(p.x, p.y, 30)) return;
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.beginPath();
    x.ellipse(p.x + 4, p.y + 6, p.r, p.r * 0.7, 0, 0, 7);
    x.fill();
    x.fillStyle = '#6a635b';
    x.beginPath();
    x.arc(p.x, p.y, p.r, 0, 7);
    x.fill();
    x.fillStyle = '#857d73';
    x.beginPath();
    x.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.55, 0, 7);
    x.fill();
  });
  if (R.ex) delveProps(x, vis);
  // Town hall at the north end.
  const th = R.map.camps[R.map.camps.length - 1];
  if (!R.mist && town && vis(th.x, th.y - 150, 200)) {
    x.fillStyle = th.freed ? '#7c6a55' : '#3a302a';
    x.fillRect(th.x - 130, th.y - 230, 260, 110);
    x.strokeStyle = '#a19582';
    x.lineWidth = 8;
    x.strokeRect(th.x - 130, th.y - 230, 260, 110);
    x.fillStyle = '#2a231e';
    x.fillRect(th.x - 25, th.y - 150, 50, 30);
  }
  // Fires in districts still held by goblins.
  // Underground, wall torches stay lit.
  R.map.fires.forEach(f => {
    if ((!dun && R.map.camps[f.camp].freed) || !vis(f.x, f.y, 40)) return;
    const fl = Math.sin(R.t * 9 + f.p) * 0.5 + 0.5;
    if (dun) {
      x.fillStyle = '#4a3a2a';
      x.fillRect(f.x - 2, f.y, 4, 14);
    }
    const g = x.createRadialGradient(f.x, f.y, 2, f.x, f.y, dun ? 70 : 34);
    g.addColorStop(0, 'rgba(255,190,80,.55)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(f.x, f.y, dun ? 70 : 34, 0, 7);
    x.fill();
    x.fillStyle = '#ff7b22';
    x.beginPath();
    x.ellipse(f.x, f.y, 6 + fl * 3, 9 + fl * 4, 0, 0, 7);
    x.fill();
    x.fillStyle = '#ffd35a';
    x.beginPath();
    x.ellipse(f.x, f.y + 2, 3 + fl * 2, 5 + fl * 2, 0, 0, 7);
    x.fill();
  });
  // Liberated plazas: a raised banner and cheering townsfolk.
  R.map.camps.forEach(k => {
    if (R.mist || !town || !vis(k.x, k.y, 120) || !delveSeen(k)) return;
    districtBanner(x, k, k.x + 52, k.y - 10, 1);
    if (!k.freed) return;
    for (let i = 0; i < 4; i++) {
      const vx = k.x - 60 + i * 18,
        vy = k.y + 60 - Math.abs(Math.sin(R.t * 5 + i)) * (k.cheer > 0 ? 6 : 1.5);
      x.fillStyle = ['#c98f5e', '#8c5a3c', '#e0b48a', '#a8724e'][i];
      x.beginPath();
      x.arc(vx, vy, 5, 0, 7);
      x.fill();
      x.fillStyle = ['#7a9cc6', '#c6a47a', '#8fbf7a', '#c67a8f'][i];
      x.fillRect(vx - 4, vy + 4, 8, 9);
    }
  });
  // Fallen monsters.
  const mcol = famOf(R.mon).col;
  R.gobs.forEach(g => {
    const dw = kindOf(g).draw || famOf(g.family || R.mon).draw;
    if (!g.dead || g.breach || g.risen || !vis(g.x, g.y, 20) || dw === 'ghost') return;
    x.fillStyle = dw === 'bones' ? 'rgba(220,214,196,.45)' : 'rgba(40,30,25,.55)';
    x.beginPath();
    x.ellipse(g.x, g.y + 4, 9, 4, 0, 0, 7);
    x.fill();
  });
  // Monsters.
  const crowd = crowded(),
    /** @type {[any, number][]} */
    last = [];
  R.gobs.forEach(g => {
    if (g.dead || R.t < g.spawnAt || !vis(g.x, g.y, 30) || !delveShown(g)) return;
    const fo = fxOffset(g);
    x.save();
    x.translate(fo.x, fo.y);
    const K = kindOf(g),
      kc = K.col || mcol,
      r = (g.boss ? 17 : 10) * (famOf(g.family || R.mon).size || 1) * (K.size || 1),
      bob = Math.sin(g.wob) * (g.aggro ? 1.5 : 0.6);
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.beginPath();
    x.ellipse(g.x, g.y + r * 0.8, r, r * 0.4, 0, 0, 7);
    x.fill();
    raidMonster(x, g, r, bob, hitFlash(g) > 0.18 ? '#f2f2d8' : g.boss ? raidShade(kc) : kc);
    if (g.boss) {
      x.fillStyle = '#c9a227';
      x.beginPath();
      x.moveTo(g.x - 10, g.y - r + bob);
      x.lineTo(g.x - 10, g.y - r - 10 + bob);
      x.lineTo(g.x - 4, g.y - r - 4 + bob);
      x.lineTo(g.x, g.y - r - 12 + bob);
      x.lineTo(g.x + 4, g.y - r - 4 + bob);
      x.lineTo(g.x + 10, g.y - r - 10 + bob);
      x.lineTo(g.x + 10, g.y - r + bob);
      x.fill();
    }
    if (g.taunt > 0) {
      x.fillStyle = '#ffb347';
      x.font = 'bold 12px sans-serif';
      x.textAlign = 'center';
      x.fillText('!', g.x, g.y - r - 6);
    }
    const hurt = g.aggro && g.hp < g.max;
    if (hurt && !g.boss) {
      x.globalAlpha = crowd && !urgent(g) && g !== R.lead?.order?.g ? 0.5 : 1;
      x.fillStyle = '#300';
      x.fillRect(g.x - 11, g.y - r - 6, 22, 3);
      x.fillStyle = '#d33';
      x.fillRect(g.x - 11, g.y - r - 6, (22 * g.hp) / g.max, 3);
      x.globalAlpha = 1;
    }
    woundMarks(x, g, hurt ? { x: g.x - 11, y: g.y - r - 6 } : null, g, 0.8);
    kegMark(x, g, r);
    shieldMark(x, g, r);
    supportMarks(x, g, { x: g.x + 11, y: g.y - r - 6 }, 0.8);
    if (urgent(g) || g.boss) last.push([g, r]);
    else trickMarks(x, g, { x: g.x, y: g.y - r - 6 }, { x: g.x, y: g.y - r }, 0.8);
    x.restore();
  });
  beyondDots(x);
  // Shadow clones.
  R.clones.forEach(k => {
    if (!vis(k.x, k.y, 30)) return;
    if (k.guard) return guardDot(x, k);
    x.globalAlpha = k.minion ? 0.85 : 0.55;
    x.fillStyle = hitFlash(k) ? '#fff' : k.minion ? '#4a5a48' : '#3b2d52';
    x.beginPath();
    x.arc(k.x, k.y, k.minion ? 10 : 13, 0, 7);
    x.fill();
    x.strokeStyle = k.minion ? '#9dff9a' : '#b69cff';
    x.lineWidth = 2;
    x.stroke();
    x.globalAlpha = 1;
  });
  raidDrawRings(x);
  const hv = R.pv && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  const sleeping = R.mist?.sleepUntil && !R.over;
  if (sleeping) drawBivouac(x, R.lead || R.units[0]);
  // Champions.
  R.units.forEach(u => {
    if (!vis(u.x, u.y, 30)) return;
    if (u.dead) {
      x.fillStyle = 'rgba(120,120,130,.6)';
      x.beginPath();
      x.ellipse(u.x, u.y + 4, 11, 5, 0, 0, 7);
      x.fill();
      return;
    }
    const fo = fxOffset(u, true);
    x.save();
    x.translate(fo.x, fo.y);
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.ellipse(u.x, u.y + 10, 12, 5, 0, 0, 7);
    x.fill();
    const reach = raidUnitMarks(x, u, hv);
    x.globalAlpha = u.hid > 0 ? 0.3 : hv && !reach ? 0.4 : 1;
    x.fillStyle = hitFlash(u) ? '#fff' : RCOL[u.c.role];
    x.beginPath();
    x.arc(u.x, u.y, 13, 0, 7);
    x.fill();
    x.strokeStyle = u.c.hero ? u.c.col : '#f5efe6';
    x.lineWidth = u.c.hero ? 3.5 : 2.5;
    x.stroke();
    x.font = '13px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (sleeping) {
      const rise = (R.t * 0.7 + u.x) % 1;
      x.fillStyle = '#f5efe6';
      x.font = 'bold 15px Georgia';
      x.fillText('z', u.x, u.y + Math.sin(R.t * 3 + u.x) * 1.4);
      x.globalAlpha = 1 - rise;
      x.fillText('Z', u.x + 11 + rise * 5, u.y - 9 - rise * 15);
      x.globalAlpha = 1;
    } else {
      x.fillText(RI[u.c.role], u.x, u.y + 1);
      const main = u.c.eq?.main;
      if (main) {
        x.fillStyle = '#18171e';
        x.beginPath();
        x.arc(u.x + 12, u.y + 9, 7.5, 0, 7);
        x.fill();
        x.lineWidth = 1.5;
        x.strokeStyle = gradeOf(main).col;
        x.stroke();
        x.font = '10px sans-serif';
        x.fillText(itemIcon(main), u.x + 12, u.y + 9);
      }
    }
    x.fillStyle = '#111';
    x.fillRect(u.x - 14, u.y - 22, 28, 4);
    x.fillStyle = u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a';
    x.fillRect(u.x - 14, u.y - 22, (28 * u.hp) / u.max, 4);
    x.globalAlpha = 1;
    woundMarks(x, u, { x: u.x - 14, y: u.y - 22 }, u, 0.8);
    buffMotes(x, u, u, 0.8);
    supportMarks(x, u, { x: u.x + 14, y: u.y - 22 }, 0.8);
    selfHealGlow(x, u, u);
    x.restore();
  });
  if (R.ex && !R.auto) delveMarks(x);
  bannersUp(x, flat);
  raidDrawFx(x);
  fxDraw(x);
  hitGlints(x, flat);
  fxMotes(x, ox, oy, V, vh);
  if (R.mist) fxSnow(x, ox, oy, V, vh);
  if (R.ex && !R.auto) delveDark(x, cv, ox, oy, sc, V, vh);
  const contract = contractTarget(R);
  if (contract && vis(contract.x, contract.y, 50))
    contractBeacon(
      x,
      contract,
      contract.x,
      contract.y,
      R.t,
      Math.min(52, Math.max(18, contract.y - oy - 20)),
    );
  lootDraw(x, (px, h, py) => ({ x: px, y: py - h * 30 }), 11);
  hitNumbers(x, t => t, 11);
  // What must be seen at once: the boss's health, casts and lit fuses.
  for (const [g, r] of last) {
    const over = { x: g.x, y: g.y - r - 6 };
    if (g.boss && g.aggro) bossBar(x, g, { x: g.x, y: g.y - r - 24 }, 0.8);
    trickMarks(x, g, over, { x: g.x, y: g.y - r }, 0.8);
  }
}

function drawBivouac(x, lead) {
  x.save();
  x.translate(lead.x, lead.y - 58);
  const poly = (color, points) => {
    x.fillStyle = color;
    x.beginPath();
    for (const [a, b] of points) x.lineTo(a, b);
    x.closePath();
    x.fill();
  };
  poly('#294744', [
    [-85, 12],
    [-54, -31],
    [-27, -40],
    [4, 4],
    [-26, 16],
  ]);
  poly('#588c7e', [
    [-54, -31],
    [-27, -40],
    [4, 4],
    [-26, 16],
  ]);
  poly('#1b191e', [
    [-73, 13],
    [-54, -22],
    [-37, 15],
  ]);
  x.strokeStyle = '#e2b370';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-85, 12);
  x.lineTo(-54, -31);
  x.lineTo(-26, 16);
  x.stroke();
  x.translate(26, 0);
  const glow = x.createRadialGradient(0, 0, 0, 0, 0, 49);
  glow.addColorStop(0, 'rgba(255,148,47,.8)');
  glow.addColorStop(1, 'rgba(252,90,20,0)');
  x.fillStyle = glow;
  x.fillRect(-49, -49, 98, 98);
  for (let i = 0; i < 9; i++) {
    x.fillStyle = i % 2 ? '#766857' : '#968470';
    x.beginPath();
    x.arc(16 * Math.cos(i * 0.7), 10 * Math.sin(i * 0.7), 4, 0, 7);
    x.fill();
  }
  for (const i of [-1, 1, 0]) {
    const h = 22 + Math.sin(R.t * 16 + i * 4) * 4;
    poly(i ? '#ff771c' : '#ffdf63', [
      [i * 6 - 6, 4],
      [i * 8 + Math.cos(R.t * 8) * 3, -h],
      [i * 6 + 6, 4],
    ]);
    const age = (R.t + 1 + i / 3) % 1;
    x.fillStyle = '#ffc65b';
    x.fillRect(i * 6 + age * 7, -24 - age * 17, 2, 2);
  }
  x.restore();
}
