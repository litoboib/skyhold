// Town polish: how the streets look and feel. Grass with tufts and flowers, worn verges, stone
// walls, trees that sway and turn see-through when you walk behind them, house fronts with
// windows that light up at night, banners in your hero's colour, flickering lamps, dust where you
// walk, butterflies by day, fireflies by night, leaves on the wind and clouds passing over.
// Purely visual. The moving parts stop with Animations turned off or reduced motion on the phone.
import { emit } from './hooks.js';
import { allC, S } from './core.js';
import { wxNow } from './weather.js';
import { HR, seasonAt } from './wildgate.js';
import { RCOL } from './raid.js';
import { EMOJI_FONT, iEmoji, rrect } from './interior.js';
import { TFIX, TLOT, TPLOT, TSTREETS, TTREES, TW, TWALL, TWH, TWW, tfxStreet } from './townwalk.js';
import { shade } from './townwalkdraw.js';
import { SET } from './settings.js';

const STILL = matchMedia('(prefers-reduced-motion: reduce)');
export const tfxOn = () => SET.anim !== false && !STILL.matches;

// ---------- the ground (drawn once, into the static canvas) ----------
// Soft patches of light and dark grass, tufts and little clusters of flowers. Streets and lots
// are painted over them afterwards.
export function tfxGround(g, rr) {
  for (let i = 0; i < 70; i++) {
    const x = rr() * TWW,
      y = rr() * TWH,
      r = 40 + rr() * 90,
      c = rr() < 0.5 ? '130,160,74' : '62,94,40',
      gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${c},.25)`);
    gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.lineWidth = 1.2;
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = rr() * TWW,
      y = TWALL + rr() * (TWH - TWALL);
    g.strokeStyle = rr() < 0.5 ? 'rgba(46,76,28,.5)' : 'rgba(160,190,96,.5)';
    g.beginPath();
    g.moveTo(x - 3, y - 4);
    g.lineTo(x, y);
    g.lineTo(x + 1, y - 6);
    g.moveTo(x, y);
    g.lineTo(x + 4, y - 3);
    g.stroke();
  }
  const FL = ['#f4e27a', '#f2a7c0', '#ffffff', '#b9a0f0', '#f08a5d'];
  for (let i = 0; i < 90; i++) {
    const cx = 40 + rr() * (TWW - 80),
      cy = TWALL + 30 + rr() * (TWH - TWALL - 60),
      c = FL[Math.floor(rr() * FL.length)];
    for (let j = 0; j < 6; j++) {
      const x = cx + (rr() - 0.5) * 28,
        y = cy + (rr() - 0.5) * 18;
      g.fillStyle = 'rgba(40,70,30,.5)';
      g.fillRect(x - 0.5, y, 1, 3);
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, 1.9, 0, 7);
      g.fill();
    }
  }
  // The portal field beyond the wall: heather and old standing stones.
  for (let i = 0; i < 140; i++) {
    g.fillStyle = rr() < 0.5 ? 'rgba(120,80,140,.35)' : 'rgba(60,40,80,.35)';
    g.beginPath();
    g.arc(rr() * TWW, rr() * (TWALL - 20), 2 + rr() * 3, 0, 7);
    g.fill();
  }
  [
    [420, 70],
    [470, 125],
    [730, 125],
    [780, 70],
  ].forEach(([x, y]) => {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.beginPath();
    g.ellipse(x + 5, y + 6, 10, 5, 0, 0, 7);
    g.fill();
    g.fillStyle = '#6d6a7a';
    rrect(g, x - 7, y - 16, 14, 22, 5);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.15)';
    g.fillRect(x - 5, y - 14, 4, 16);
  });
}
// Worn, muddy verges where the streets meet the grass: drawn under the cobbles.
export function tfxVerges(g) {
  TSTREETS.forEach(([x, y, w, h]) => {
    g.fillStyle = 'rgba(110,92,62,.45)';
    rrect(g, x - 7, y - 7, w + 14, h + 14, 10);
    g.fill();
    g.fillStyle = 'rgba(70,58,40,.35)';
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
  });
}
// A ring of paler stones around the well.
export function tfxSquare(g) {
  const cx = 600,
    cy = 800;
  for (let k = 0; k < 2; k++)
    for (let a = 0; a < 40; a++) {
      const r = 52 + k * 11,
        t = (a / 40) * Math.PI * 2 + k * 0.08;
      g.fillStyle = k ? '#b6a894' : '#c4b6a0';
      g.beginPath();
      g.ellipse(cx + Math.cos(t) * r, cy + Math.sin(t) * r, 5, 4, t, 0, 7);
      g.fill();
    }
}
// Bushes and stones scattered on the grass, kept off the streets, lots and buildings.
export function tfxScatter(g, rr) {
  const clear = (x, y) =>
    !tfxStreet(x, y, 16) &&
    !TPLOT.some(
      ([cx, cy]) => Math.abs(x - cx) < TLOT.w / 2 + 24 && Math.abs(y - cy) < TLOT.h / 2 + 24,
    ) &&
    !Object.values(TFIX).some(
      q => x > q.x - 24 && x < q.x + q.w + 24 && y > q.y - 24 && y < q.y + q.h + 40,
    ) &&
    !TTREES.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 40);
  let n = 0;
  for (let i = 0; i < 400 && n < 46; i++) {
    const x = 40 + rr() * (TWW - 90),
      y = TWALL + 30 + rr() * (TWH - TWALL - 70);
    if (!clear(x, y)) continue;
    n++;
    if (rr() < 0.65) {
      // A bush: a few overlapping blobs, darkest at the back.
      g.fillStyle = 'rgba(0,0,0,.2)';
      g.beginPath();
      g.ellipse(x + 3, y + 6, 13, 5, 0, 0, 7);
      g.fill();
      /** @type {[string, number, number, number][]} */ ([
        ['#355d2e', 0, 0, 10],
        ['#355d2e', -7, 2, 7],
        ['#355d2e', 7, 2, 7],
        ['#4a7d3f', -2, -3, 7],
        ['#62994f', -4, -5, 3.5],
      ]).forEach(([c, dx, dy, r]) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x + dx, y + dy, r, 0, 7);
        g.fill();
      });
      if (rr() < 0.4) {
        g.fillStyle = rr() < 0.5 ? '#d0453a' : '#f4e27a';
        for (let j = 0; j < 3; j++) {
          g.beginPath();
          g.arc(x + (rr() - 0.5) * 14, y - 2 + (rr() - 0.5) * 8, 1.6, 0, 7);
          g.fill();
        }
      }
    } else {
      // A stone.
      const r = 4 + rr() * 4;
      g.fillStyle = 'rgba(0,0,0,.2)';
      g.beginPath();
      g.ellipse(x + 2, y + 3, r + 1, r * 0.5, 0, 0, 7);
      g.fill();
      g.fillStyle = '#8a867c';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.75, 0, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.beginPath();
      g.ellipse(x - r * 0.3, y - r * 0.25, r * 0.45, r * 0.3, 0, 0, 7);
      g.fill();
    }
  }
}

// ---------- trees ----------
const TFXLEAF = [
  ['#2f5a2a', '#447a3a', '#5f9a4c'],
  ['#3a6630', '#548a40', '#79ad57'],
  ['#8a4a22', '#b0662c', '#d89040'],
];
const tfxWind = () => {
  const k = wxNow().k;
  return k === 'storm' ? 3.5 : k === 'wind' ? 2.8 : k === 'rain' ? 1.8 : 1;
};
// One tree, its canopy swaying, pines every third. It turns see-through while you stand behind it.
export function tfxTree(g, x, y, i) {
  const sw = tfxOn() ? Math.sin(TW.t * 0.9 + i * 1.7) * 1.4 * TW.wind : 0,
    you = TW.you,
    behind = you.y < y + 8 && you.y > y - 70 && Math.abs(you.x - x) < 34;
  g.fillStyle = 'rgba(0,0,0,.22)';
  g.beginPath();
  g.ellipse(x + 9, y + 12, 28, 11, 0, 0, 7);
  g.fill();
  g.fillStyle = '#5a4030';
  g.fillRect(x - 3, y + 2, 6, 12);
  g.globalAlpha = behind ? 0.45 : 1;
  const cy = y - 6;
  if (i % 3 === 2) {
    /** @type {[number, string][]} */ ([
      [27, '#2a4d2c'],
      [20, '#356238'],
      [12, '#4a7d48'],
      [5, '#5f9a58'],
    ]).forEach(([r, c], k) => {
      const cx = x + sw * (1 + k * 0.4);
      g.fillStyle = c;
      g.beginPath();
      for (let j = 0; j < 18; j++) {
        const a = (j / 18) * Math.PI * 2 + i,
          rr = j % 2 ? r * 0.72 : r;
        g.lineTo(cx + Math.cos(a) * rr, cy - k * 3 + Math.sin(a) * rr * 0.92);
      }
      g.closePath();
      g.fill();
    });
  } else {
    const [d, m, l] = TFXLEAF[i % 7 === 4 ? 2 : i % 2],
      blob = (c, dx, dy, r, k) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x + dx + sw * k, cy + dy, r, 0, 7);
        g.fill();
      };
    blob(d, 0, 0, 22, 1);
    blob(d, -14, 5, 13, 1);
    blob(d, 14, 5, 13, 1);
    blob(d, -9, -12, 13, 1.1);
    blob(d, 10, -11, 13, 1.1);
    blob(m, -3, -4, 16, 1.3);
    blob(m, 8, 2, 10, 1.2);
    blob(m, -11, 0, 9, 1.2);
    blob(l, -8, -11, 8, 1.6);
    blob(l, 2, -14, 5, 1.6);
    if (wxNow().k === 'snow') {
      blob('rgba(255,255,255,.75)', -6, -12, 9, 1.6);
      blob('rgba(255,255,255,.6)', 8, -8, 6, 1.4);
    }
  }
  g.globalAlpha = 1;
}

// ---------- buildings ----------
// Where a house's front windows are (none on round towers, wrecks, lots, gates or the portal).
export function tfxWindows(q) {
  if (q.empty || q.gate || q.portal || q.round || (q.p && q.p.hp <= 0)) return [];
  const y = q.y + q.h + 2,
    n = q.w > 200 ? 4 : 2,
    out = [];
  for (let i = 0; i < n; i++) {
    const side = i < n / 2 ? -1 : 1,
      k = i < n / 2 ? i : i - n / 2;
    out.push({ x: q.x + q.w / 2 + side * (50 + k * 58) - 6, y });
  }
  return out;
}
// The front of a house below its roof: plaster, timber beams and windows, with shingles and a
// ridge drawn over the roof itself. Called by twBuilding for square buildings.
export function tfxHouse(g, q, col, wreck) {
  const fy = q.y + q.h - 6;
  // Shingles: staggered rows over both slopes of the roof.
  g.strokeStyle = 'rgba(0,0,0,.16)';
  g.lineWidth = 1;
  for (let y = q.y - 6 + 8, r = 0; y < fy; y += 8, r++) {
    g.beginPath();
    g.moveTo(q.x - 6, y);
    g.lineTo(q.x + q.w + 6, y);
    for (let x = q.x - 6 + (r % 2) * 7; x < q.x + q.w + 6; x += 14) {
      g.moveTo(x, y - 8);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Ridge and the light on the upper slope.
  g.fillStyle = 'rgba(255,255,255,.08)';
  g.fillRect(q.x - 6, q.y - 6, q.w + 12, q.h / 2 + 6);
  g.fillStyle = wreck ? '#2a2622' : shade(col, -0.45);
  g.fillRect(q.x - 6, q.y + q.h / 2 - 2, q.w + 12, 4);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(q.x - 6, q.y + q.h / 2 - 3, q.w + 12, 1.5);
  // The front wall.
  g.fillStyle = wreck ? '#6a6058' : '#e2d3b2';
  g.fillRect(q.x, fy, q.w, 16);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(q.x - 6, fy, q.w + 12, 3);
  g.fillStyle = wreck ? '#3a3028' : '#5a3e28';
  g.fillRect(q.x, fy + 13, q.w, 3);
  for (let x = q.x; x <= q.x + q.w - 4; x += Math.max(24, (q.w - 4) / 6)) g.fillRect(x, fy, 4, 16);
  g.fillRect(q.x + q.w - 4, fy, 4, 16);
  if (wreck) return;
  const night = { night: 1, dusk: 0.6, dawn: 0.4 }[wxNow().phase] || 0;
  tfxWindows(q).forEach(w => {
    g.fillStyle = '#4a3322';
    g.fillRect(w.x - 1, w.y - 1, 14, 11);
    g.fillStyle = night
      ? `rgba(255,${200 + Math.sin(TW.t * 3 + w.x) * 12},110,1)`
      : 'rgba(120,150,180,.9)';
    g.fillRect(w.x + 1, w.y + 1, 10, 7);
    g.fillStyle = '#4a3322';
    g.fillRect(w.x + 5.5, w.y + 1, 1, 7);
    g.fillRect(w.x + 1, w.y + 4, 10, 1);
    // A flower box under each window.
    g.fillStyle = '#6a4a30';
    g.fillRect(w.x - 1, w.y + 10, 14, 3);
    g.fillStyle = ['#f2a7c0', '#f4e27a', '#d0453a'][Math.floor(w.x) % 3];
    for (let i = 0; i < 4; i++) g.fillRect(w.x + i * 3.5, w.y + 8.5, 2, 2);
  });
}
// A banner on a pole, waving: on the gate towers and the lodge, in your hero's colour.
export function tfxBanner(g, x, y, i) {
  const hero = allC().find(c => c.hero),
    col = (hero && hero.col) || '#b0403a',
    t = tfxOn() ? TW.t : 0,
    wind = TW.wind || 1;
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(x + 3, y - 2, 3, 6);
  g.fillStyle = '#4a3322';
  g.fillRect(x - 1.5, y - 34, 3, 36);
  g.fillStyle = '#e8c35a';
  g.beginPath();
  g.arc(x, y - 35, 2.5, 0, 7);
  g.fill();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x + 1, y - 32);
  for (let k = 0; k <= 6; k++)
    g.lineTo(x + 1 + k * 4, y - 32 + Math.sin(t * 4 * wind + k * 0.9 + i) * 1.6 * (k / 6) * wind);
  for (let k = 6; k >= 0; k--)
    g.lineTo(x + 1 + k * 4, y - 20 + Math.sin(t * 4 * wind + k * 0.9 + i) * 1.6 * (k / 6) * wind);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.fillRect(x + 1, y - 22, 24, 2);
  if (hero && hero.crest) {
    g.font = '8px ' + EMOJI_FONT;
    g.fillText(hero.crest, x + 12, y - 26);
  }
}
// A street lamp: a post, a lantern and, after dark, a flickering flame.
export function tfxLamp(g, x, y, i) {
  const night = wxNow().phase !== 'day',
    fl =
      night && tfxOn()
        ? 0.75 + Math.sin(TW.t * 9 + i * 2.1) * 0.12 + Math.sin(TW.t * 23 + i) * 0.08
        : 1;
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.ellipse(x + 3, y + 12, 5, 2, 0, 0, 7);
  g.fill();
  g.fillStyle = '#2e2620';
  g.fillRect(x - 1.5, y - 2, 3, 14);
  g.fillRect(x - 3, y + 10, 6, 2);
  g.fillStyle = '#3a3028';
  g.fillRect(x - 4, y - 11, 8, 2);
  g.fillRect(x - 3.5, y - 4, 7, 2);
  g.fillStyle = night ? `rgba(255,${190 + fl * 40},${90 + fl * 30},${0.7 + fl * 0.3})` : '#c9b48a';
  g.fillRect(x - 3, y - 9, 6, 5);
  return fl;
}
// The market stalls get striped awnings, the well water, the board its papers.
export function tfxProp(g, q) {
  if (q.n === 'Well') {
    const cx = q.x + q.w / 2,
      cy = q.y + q.h / 2;
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.beginPath();
    g.ellipse(cx + 4, cy + 6, 27, 22, 0, 0, 7);
    g.fill();
    g.fillStyle = '#8a867c';
    g.beginPath();
    g.arc(cx, cy, 25, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)';
    g.lineWidth = 1;
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(t) * 16, cy + Math.sin(t) * 16);
      g.lineTo(cx + Math.cos(t) * 25, cy + Math.sin(t) * 25);
      g.stroke();
    }
    g.fillStyle = '#2c4a66';
    g.beginPath();
    g.arc(cx, cy, 16, 0, 7);
    g.fill();
    g.strokeStyle = `rgba(200,230,255,${0.35 + Math.sin(TW.t * 2) * 0.15})`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(cx, cy, 6 + ((TW.t * 4) % 9), 0, 7);
    g.stroke();
    // The winch.
    g.fillStyle = '#5a3e28';
    g.fillRect(cx - 24, cy - 2, 48, 4);
    g.fillStyle = '#7a5a3a';
    g.fillRect(cx - 4, cy - 5, 8, 10);
    return;
  }
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(q.x + 4, q.y + 5, q.w, q.h);
  g.fillStyle = '#7a5a3a';
  rrect(g, q.x, q.y, q.w, q.h, 4);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.2)';
  g.lineWidth = 1;
  for (let x = q.x + 6; x < q.x + q.w; x += 8) {
    g.beginPath();
    g.moveTo(x, q.y);
    g.lineTo(x, q.y + q.h);
    g.stroke();
  }
  if (q.n.endsWith('stall')) {
    const c = q.n.startsWith('Fruit') ? '#b0403a' : q.n.startsWith('Cloth') ? '#3d5aa0' : '#2f7a6a';
    for (let i = 0; i < q.w + 8; i += 10) {
      g.fillStyle = (i / 10) % 2 ? '#efe4cc' : c;
      g.fillRect(q.x - 4 + i, q.y - 10, 10, 14);
    }
    g.fillStyle = 'rgba(0,0,0,.2)';
    g.fillRect(q.x - 4, q.y + 4, q.w + 8, 3);
    for (let i = 0; i < q.w + 8; i += 10) {
      g.fillStyle = (i / 10) % 2 ? '#efe4cc' : c;
      g.beginPath();
      g.arc(q.x + 1 + i, q.y + 4, 5, 0, Math.PI);
      g.fill();
    }
  } else {
    g.fillStyle = '#efe4cc';
    [
      [6, 4, 12, 14],
      [22, 3, 14, 12],
      [40, 5, 12, 15],
    ].forEach(([x, y, w, h]) => g.fillRect(q.x + x, q.y + y, w, h));
    g.fillStyle = '#b0403a';
    [8, 24, 42].forEach(x => g.fillRect(q.x + x + 3, q.y + 3, 2, 2));
  }
}

// ---------- people ----------
// One champion in the streets: shadow, a token with a rim and shine, their emoji, name and any
// speech bubble.
export function tfxMan(g, m) {
  const bob = m.mv ? Math.abs(Math.sin(TW.t * 12 + (m.x % 7))) * 3 : 0,
    sel = TW.sel && TW.sel.m === m;
  if (m.mine) {
    const p = tfxOn() ? 1 + Math.sin(TW.t * 3) * 0.08 : 1;
    g.strokeStyle = 'rgba(255,211,77,.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(m.x, m.y + 12, 17 * p, 6.5 * p, 0, 0, 7);
    g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.beginPath();
  g.ellipse(m.x, m.y + 12, 11 - bob * 0.8, 4 - bob * 0.3, 0, 0, 7);
  g.fill();
  const y = m.y - bob;
  g.fillStyle = RCOL[m.c.role];
  g.beginPath();
  g.arc(m.x, y, 13, 0, 7);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)';
  g.beginPath();
  g.ellipse(m.x - 4, y - 6, 6, 3.5, -0.5, 0, 7);
  g.fill();
  if (m.c.hero) {
    g.strokeStyle = m.c.col;
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(m.x, y, 13, 0, 7);
    g.stroke();
  }
  if (m.mine || sel) {
    g.strokeStyle = m.mine ? '#ffd34d' : '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(m.x, y, m.c.hero ? 16.5 : 15, 0, 7);
    g.stroke();
  }
  g.save();
  g.translate(m.x, y);
  if (m.flip) g.scale(-1, 1);
  g.fillStyle = '#fff';
  g.font = '15px ' + EMOJI_FONT;
  g.fillText(iEmoji(m.c), 0, 1);
  g.restore();
  g.font = '600 10px system-ui, sans-serif';
  g.strokeStyle = 'rgba(0,0,0,.6)';
  g.lineWidth = 3;
  const label = (m.c.hero ? m.c.crest + ' ' : '') + m.c.name;
  g.strokeText(label, m.x, m.y + 24);
  g.fillStyle = m.mine ? '#ffe9a8' : '#fff';
  g.fillText(label, m.x, m.y + 24);
  if (m.say) {
    // A speech bubble that pops in.
    const a = Math.min(1, Math.max(0, (2.5 - m.say.t) / 0.15)),
      bx = m.x + 16,
      by = y - 28,
      s = 0.6 + 0.4 * a;
    g.save();
    g.translate(bx, by);
    g.scale(s, s);
    g.fillStyle = 'rgba(255,250,238,.95)';
    g.strokeStyle = 'rgba(60,40,20,.45)';
    g.lineWidth = 1.2;
    rrect(g, -14, -12, 28, 22, 9);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-8, 9);
    g.lineTo(-13, 16);
    g.lineTo(-2, 9);
    g.closePath();
    g.fill();
    g.font = '15px ' + EMOJI_FONT;
    g.fillStyle = '#000';
    g.fillText(m.say.s, 0, -1);
    g.restore();
  }
}

// ---------- life in the air ----------
// Moves dust puffs and leaves, and makes new ones. Called every frame from twStep.
export function tfxStep(dt) {
  TW.wind = tfxWind();
  const you = TW.you,
    w = wxNow();
  if (you?.mv && (you.step = (you.step || 0) - dt) <= 0) {
    const surface = ['rain', 'storm'].includes(w.k)
      ? 'wet'
      : w.k === 'snow'
        ? 'snow'
        : tfxStreet(you.x, you.y, 0)
          ? 'stone'
          : 'grass';
    emit('sound', surface + 'Step');
    you.step = 0.26;
  }
  if (you && (TW.ambient = (TW.ambient ?? 3) - dt) <= 0) {
    const near = TW.men.some(m => !m.mine && Math.hypot(m.x - you.x, m.y - you.y) < 85);
    if (near) emit('sound', 'murmur');
    else if (!['storm', 'rain', 'snow'].includes(w.k))
      emit('sound', w.phase === 'night' ? 'crickets' : 'birds');
    TW.ambient = 7 + 3 * Math.sin(TW.t);
  }
  if (!tfxOn()) {
    TW.puffs = [];
    TW.leaves = [];
    return;
  }
  const wq = wxNow(),
    wet = wq.k === 'rain' || wq.k === 'storm',
    snow = wq.k === 'snow';
  TW.puffs = TW.puffs || [];
  TW.men.forEach(m => {
    if (!m.mv) return;
    if ((m.dust = (m.dust || 0) - dt) > 0) return;
    m.dust = m.mine ? 0.18 : 0.32;
    TW.puffs.push({
      x: m.x + (Math.random() - 0.5) * 6,
      y: m.y + 11,
      t: 0,
      life: wet ? 0.5 : 0.6,
      k: wet ? 'splash' : snow ? 'snow' : 'dust',
    });
  });
  // Raindrops splashing on the ground in view.
  if (wet && TW.vp && Math.random() < dt * (wq.k === 'storm' ? 40 : 22)) {
    const { x0, y0, sc } = TW.vp,
      cv = document.getElementById('tcv');
    if (cv)
      TW.puffs.push({
        x: x0 + Math.random() * (cv.clientWidth / sc),
        y: y0 + Math.random() * (cv.clientHeight / sc),
        t: 0,
        life: 0.4,
        k: 'splash',
      });
  }
  TW.puffs.forEach(p => (p.t += dt));
  TW.puffs = TW.puffs.filter(p => p.t < p.life).slice(-90);
  // Leaves blown off the trees in autumn or on windy days.
  TW.leaves = TW.leaves || [];
  const windy = TW.wind > 1.5 || seasonAt(worldNow() / HR).n === 'Autumn';
  if (windy && !snow && TW.leaves.length < 24 && Math.random() < dt * 3) {
    const [x, y] = TTREES[Math.floor(Math.random() * TTREES.length)];
    TW.leaves.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y - 10,
      z: 18,
      t: 0,
      r: Math.random() * 7,
      c: TFXLEAF[Math.random() < 0.5 ? 2 : 1][Math.floor(Math.random() * 3)],
    });
  }
  TW.leaves.forEach(l => {
    l.t += dt;
    l.x += (14 + Math.sin(l.t * 2 + l.r) * 10) * TW.wind * dt;
    l.y += Math.cos(l.t * 1.7 + l.r) * 8 * dt;
    l.z = Math.max(0, l.z - 6 * dt);
    l.r += dt * 3;
  });
  TW.leaves = TW.leaves.filter(l => l.t < 7);
}
// Dust, splashes and fallen leaves on the ground: drawn under the people.
export function tfxGroundFx(g) {
  (TW.puffs || []).forEach(p => {
    const k = p.t / p.life;
    if (p.k === 'splash') {
      g.strokeStyle = `rgba(200,220,255,${0.5 * (1 - k)})`;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(p.x, p.y, 2 + k * 7, 1 + k * 3, 0, 0, 7);
      g.stroke();
    } else {
      g.fillStyle =
        p.k === 'snow'
          ? `rgba(255,255,255,${0.6 * (1 - k)})`
          : `rgba(190,170,130,${0.45 * (1 - k)})`;
      g.beginPath();
      g.arc(p.x, p.y - k * 4, 2.5 + k * 5, 0, 7);
      g.fill();
    }
  });
}
// Leaves in the air, butterflies by day and cloud shadows drifting over: drawn above the people.
export function tfxAir(g, x0, y0, vw, vh) {
  if (!tfxOn()) return;
  const wq = wxNow(),
    t = TW.t;
  (TW.leaves || []).forEach(l => {
    g.save();
    g.globalAlpha = Math.min(1, (7 - l.t) / 1.5);
    g.translate(l.x, l.y - l.z);
    g.rotate(l.r);
    g.scale(1, Math.abs(Math.sin(l.r * 1.3)) * 0.7 + 0.3);
    g.fillStyle = l.c;
    g.beginPath();
    g.ellipse(0, 0, 3.5, 2, 0, 0, 7);
    g.fill();
    g.restore();
  });
  g.globalAlpha = 1;
  const day = wq.phase === 'day' || wq.phase === 'dawn';
  if (day && !['rain', 'storm', 'snow'].includes(wq.k)) {
    // Butterflies flitting about their trees.
    TTREES.forEach(([tx, ty], i) => {
      if (i % 2) return;
      const x = tx + Math.sin(t * 0.5 + i) * 46 + Math.sin(t * 1.9 + i * 2) * 10,
        y = ty + 30 + Math.cos(t * 0.4 + i * 1.3) * 30 + Math.sin(t * 2.3 + i) * 6;
      if (x < x0 - 10 || x > x0 + vw + 10 || y < y0 - 10 || y > y0 + vh + 10) return;
      const f = Math.abs(Math.sin(t * 16 + i)),
        c = ['#f4e27a', '#f2a7c0', '#ffffff', '#b9a0f0'][i % 4];
      g.fillStyle = 'rgba(0,0,0,.15)';
      g.beginPath();
      g.arc(x + 6, y + 14, 1.5, 0, 7);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x - 2.2 * f, y, 2.4 * f + 0.4, 2.2, 0, 0, 7);
      g.ellipse(x + 2.2 * f, y, 2.4 * f + 0.4, 2.2, 0, 0, 7);
      g.fill();
    });
  }
  if (wq.phase === 'day' && ['clear', 'cloudy', 'wind', 'heat'].includes(wq.k)) {
    // Shadows of clouds sliding across the town.
    const n = wq.k === 'cloudy' ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const w = TWW + 600,
        x = ((i * 523 + t * 9 * TW.wind) % w) - 300,
        y = ((i * 677) % TWH) + Math.sin(t * 0.05 + i) * 40,
        r = 150 + (i % 3) * 50;
      if (x + r < x0 || x - r > x0 + vw || y + r < y0 || y - r > y0 + vh) continue;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(20,30,50,.14)');
      gr.addColorStop(1, 'rgba(20,30,50,0)');
      g.fillStyle = gr;
      g.save();
      g.translate(x, y);
      g.scale(1, 0.6);
      g.translate(-x, -y);
      g.fillRect(x - r, y - r, r * 2, r * 2);
      g.restore();
    }
  }
}
// After dark: fireflies by the trees, glowing through the night. Drawn over the darkness.
export function tfxNight(g, x0, y0, vw, vh, dark) {
  if (!tfxOn() || !dark || ['rain', 'storm', 'snow'].includes(wxNow().k)) return;
  const t = TW.t;
  g.globalCompositeOperation = 'lighter';
  TTREES.forEach(([tx, ty], i) => {
    for (let j = 0; j < 2; j++) {
      const p = i * 3.1 + j * 5.3,
        x = tx + Math.sin(t * 0.35 + p) * 50 + Math.sin(t * 1.3 + p) * 8,
        y = ty + Math.cos(t * 0.3 + p * 1.7) * 40,
        a = Math.max(0, Math.sin(t * 1.6 + p * 2)) * dark;
      if (a < 0.05 || x < x0 || x > x0 + vw || y < y0 || y > y0 + vh) continue;
      const gr = g.createRadialGradient(x, y, 0, x, y, 9);
      gr.addColorStop(0, `rgba(220,255,140,${a})`);
      gr.addColorStop(1, 'rgba(220,255,140,0)');
      g.fillStyle = gr;
      g.fillRect(x - 9, y - 9, 18, 18);
    }
  });
  g.globalCompositeOperation = 'source-over';
}
// A soft darkening at the screen's edges.
export function tfxVignette(g, x0, y0, vw, vh) {
  const cx = x0 + vw / 2,
    cy = y0 + vh / 2,
    r = Math.hypot(vw, vh) / 2,
    gr = g.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  gr.addColorStop(0, 'rgba(20,14,30,0)');
  gr.addColorStop(1, 'rgba(20,14,30,.35)');
  g.fillStyle = gr;
  g.fillRect(x0, y0, vw, vh);
}
// Sparks rising out of the dungeon portal.
export function tfxPortal(g, q) {
  if (!tfxOn()) return;
  const cx = q.x + q.w / 2,
    cy = q.y + q.h / 2;
  for (let i = 0; i < 10; i++) {
    const k = (TW.t * 0.35 + i / 10) % 1,
      a = i * 2.4 + TW.t * 0.6,
      r = (q.w / 2) * (1 - k * 0.6);
    g.fillStyle = `rgba(230,210,255,${0.8 * (1 - k)})`;
    g.beginPath();
    g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7 - k * 30, 1.8, 0, 7);
    g.fill();
  }
}
// The tapped spot: a ring closing in on a little marker.
export function tfxTap(g, tp) {
  const k = Math.max(0, tp.t) * 2;
  g.strokeStyle = `rgba(255,211,77,${k})`;
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(tp.x, tp.y, 16 - (1 - k) * 8, (16 - (1 - k) * 8) * 0.45, 0, 0, 7);
  g.stroke();
  g.fillStyle = `rgba(255,211,77,${k})`;
  g.beginPath();
  g.moveTo(tp.x, tp.y - 2);
  g.lineTo(tp.x - 5, tp.y - 10 - k * 4);
  g.lineTo(tp.x + 5, tp.y - 10 - k * 4);
  g.closePath();
  g.fill();
}

// Shared ground decoration for both town cameras. Project world coordinates first
// so rain, paving, flowers and water stay fixed as the camera moves.
import { dayId } from './hold.js';
import { worldNow } from './clock.js';
export function marketScene(g, project) {
  const j = S.journal,
    has = k => j?.decor.includes(k),
    t = tfxOn() ? TW.t : 0,
    w = wxNow();
  const anchor = project(600, 0, 800);
  if (!anchor.ok) return;
  const scale =
    Math.hypot(project(620, 0, 800).x - anchor.x, project(620, 0, 800).y - anchor.y) / 20;
  if (scale < 0.1 || scale > 10) return;
  g.save();
  function oval(x, y, h, r, color, flat = 0.52, ring = false) {
    const p = project(x, h, y);
    if (!p.ok) return;
    g.beginPath();
    g.ellipse(p.x, p.y, r * scale, r * scale * flat, 0, 0, 7);
    if (ring) {
      g.lineWidth = scale;
      g.strokeStyle = color;
      g.stroke();
    } else {
      g.fillStyle = color;
      g.fill();
    }
  }
  if (has('road'))
    for (let i = 0; i < 20; i++)
      for (let k = 0; k < 2; k++)
        oval(
          456 + 15 * i + 6 * k,
          753 + 11 * k,
          0,
          7.8,
          (i + k) % 3 ? '#998b756e' : '#e2d7bb85',
          0.62,
        );
  if (has('garden'))
    for (let i = 0; i < 24; i++) {
      const x = 520 + 7 * (i % 6) + (i > 11 ? 126 : 0),
        y = 823 + 9 * (Math.floor(i / 6) % 2);
      oval(x, y, 0, 6, '#2e573d');
      oval(x, y, 4, 4, '#6b9849', 0.9);
      oval(x + Math.sin(t * TW.wind + i), y, 8, 2, ['#ffe269', '#fff6d8', '#ff9184'][i % 3], 1);
    }
  if (has('fountain')) {
    oval(600, 881, 0, 23, '#525567');
    oval(600, 881, 5, 22, '#c5bdac');
    oval(600, 881, 6, 19, '#408ba1');
    for (let i = 0; i < 3; i++)
      oval(600, 881, 7, 1 + ((6 * i + t * 8) % 18), '#d2faff99', 0.5, true);
    for (let i = 0; i < 13; i++) {
      const f = (i / 13 + t * 0.9) % 1;
      oval(
        600 + Math.cos(i * 7) * 12 * f,
        881 + Math.sin(i * 7) * 10 * f,
        8 + 72 * f * (1 - f),
        1.6,
        '#cbf6ff',
        1.4,
      );
    }
  }
  if (has('banner') || j?.festival === dayId()) {
    for (let i = 0; i <= 16; i++) {
      const p = project(490 + i * 14, 46 - 11 * Math.sin(i * 0.196), 743);
      if (!p.ok) continue;
      g.fillStyle = ['#c95344', '#ffce61', '#278483'][i % 3];
      g.beginPath();
      g.moveTo(p.x - 6 * scale, p.y);
      g.lineTo(p.x + 6 * scale, p.y);
      g.lineTo(p.x + 3 * scale * Math.sin(t * 3 + i), p.y + 13 * scale);
      g.fill();
    }
  }
  if ((j?.vigilUntil || 0) > worldNow())
    for (let i = 0; i < 8; i++) {
      oval(547 + 15 * i, 848, 2, 3, '#fff2bd', 1.6);
      oval(547 + 15 * i, 848, 9, 2, '#ffad4c', 1.7 + 0.4 * Math.sin(t * 7 + i));
    }
  if (['rain', 'storm', 'snow'].includes(w.k))
    for (let i = 0; i < 65; i++) {
      const x = 452 + ((i * 37) % 300),
        y = 750 + ((i * 53) % 104);
      if (w.k === 'snow') oval(x, y, 0, 4, '#f4f7ff9a');
      else oval(x, y, 0, 1 + ((i * 1.7 + t * 9) % 8), '#c0e8ff77', 0.4, true);
    }
  g.restore();
}
