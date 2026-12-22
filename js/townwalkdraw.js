// Drawing the walkable town on the flat map (when the 3D view is off or not ready): the ground
// and streets drawn once (twStatic, also the 3D town's ground), buildings, people, the sky and
// the loading screen. The town's layout and walking are in js/townwalk.js.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { ctx2d, fitCanvas } from './dom.js';
import { wxNow } from './weather.js';
import { wildNow } from './wildgate.js';
import { EMOJI_FONT, rrect } from './interior.js';
import {
  tfxAir,
  tfxBanner,
  tfxGround,
  tfxGroundFx,
  tfxHouse,
  tfxLamp,
  tfxMan,
  tfxNight,
  tfxPortal,
  tfxProp,
  tfxScatter,
  tfxSquare,
  tfxTap,
  tfxTree,
  tfxVerges,
  tfxVignette,
  tfxWindows,
} from './townfx.js';
import { T3, t3Broken } from './town3d.js';
import {
  ROOF,
  TFIX,
  TLAMPS,
  TPLOT,
  TPROPS,
  TSTREETS,
  TTREES,
  TW,
  TWALL,
  TWH,
  TWW,
  TLOT,
  TSQ,
  TVIEW,
} from './townwalk.js';

// The ground, streets, walls, square and trees: drawn once into an offscreen canvas.
export function twStatic() {
  const c = document.createElement('canvas');
  c.width = TWW;
  c.height = TWH;
  const g = ctx2d(c);
  let seed = 7;
  const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Grass, with the portal field beyond the wall darker and misty.
  g.fillStyle = '#6f8f4a';
  g.fillRect(0, 0, TWW, TWH);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rr() < 0.5 ? 'rgba(40,70,30,.18)' : 'rgba(190,210,120,.12)';
    g.fillRect(rr() * TWW, rr() * TWH, 3, 2);
  }
  g.fillStyle = 'rgba(40,30,60,.35)';
  g.fillRect(0, 0, TWW, TWALL);
  tfxGround(g, rr);
  // Cobbled streets: the high street (north gate to the lodge), the cross street (to the
  // Wildgate) and lanes to each row of plots, with worn verges.
  const street = (x, y, w, h) => {
    // Staggered slate blocks with chipped edges and a fine lip catching the sun.
    const stone = ['#938777', '#938e83', '#857f76', '#a79b86', '#8a877f', '#9e9487'];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = '#534f47';
    g.fillRect(x, y, w, h);
    for (let row = 0; row * 10 < h; row++) {
      const yy = y + row * 10;
      for (let xx = x - (row % 2) * 8; xx < x + w;) {
        const span = 13 + Math.floor(rr() * 7);
        g.fillStyle = stone[Math.floor(rr() * stone.length)];
        rrect(g, xx, yy, span - 0.9, 9.1, 1 + rr() * 1.5);
        g.fill();
        g.fillStyle = 'rgba(249,237,209,.34)';
        g.fillRect(xx + 2, yy, span - 5, 1);
        g.fillStyle = 'rgba(44,38,40,.19)';
        g.fillRect(xx + 1.5, yy + 8, span - 4, 1);
        g.fillRect(xx + 2 + rr() * (span - 6), yy + 2 + rr() * 4, 2, 1);
        xx += span;
      }
    }
    const across = w > h;
    const grime = g.createLinearGradient(x, y, x + (across ? 0 : w), y + (across ? h : 0));
    grime.addColorStop(0, 'rgba(36,32,22,.45)');
    grime.addColorStop(0.18, 'rgba(36,32,22,0)');
    grime.addColorStop(0.82, 'rgba(36,32,22,0)');
    grime.addColorStop(1, 'rgba(36,32,22,.45)');
    g.fillStyle = grime;
    g.fillRect(x, y, w, h);
    g.restore();
  };
  tfxVerges(g);
  TSTREETS.forEach(s => street(...s));
  tfxSquare(g);
  g.strokeStyle = 'rgba(60,50,40,.4)';
  g.lineWidth = 3;
  g.strokeRect(TSQ.x, TSQ.y, TSQ.w, TSQ.h);
  // Plot lots: packed earth.
  TPLOT.forEach(([cx, cy]) => {
    g.fillStyle = '#8f7a58';
    g.beginPath();
    g.ellipse(cx, cy, TLOT.w / 2 + 8, TLOT.h / 2 + 6, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(70,56,36,.45)';
    g.lineWidth = 3;
    g.stroke();
    for (let i = 0; i < 60; i++) {
      g.fillStyle = rr() < 0.5 ? 'rgba(60,46,30,.3)' : 'rgba(190,170,130,.3)';
      g.fillRect(cx + (rr() - 0.5) * TLOT.w, cy + (rr() - 0.5) * TLOT.h, 2, 2);
    }
  });
  // Stone walls with crenellations, and the gates.
  const wall = (x, y, w, h) => {
    g.fillStyle = '#7d7a72';
    g.fillRect(x, y, w, h);
    // Courses of stone blocks, then the light along the top and the crenellations.
    g.strokeStyle = 'rgba(0,0,0,.2)';
    g.lineWidth = 1;
    const hz = w > h,
      len = hz ? w : h,
      dep = hz ? h : w;
    for (let r = 0; r * 8 < dep; r++) {
      g.beginPath();
      for (let i = (r % 2) * 8; i < len; i += 16)
        hz
          ? (g.moveTo(x + i, y + r * 8), g.lineTo(x + i, y + r * 8 + 8))
          : (g.moveTo(x + r * 8, y + i), g.lineTo(x + r * 8 + 8, y + i));
      hz
        ? (g.moveTo(x, y + r * 8), g.lineTo(x + w, y + r * 8))
        : (g.moveTo(x + r * 8, y), g.lineTo(x + r * 8, y + h));
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.14)';
    hz ? g.fillRect(x, y, w, 3) : g.fillRect(x, y, 3, h);
    g.fillStyle = '#9b978d';
    for (let i = 0; i < len; i += 22)
      hz ? g.fillRect(x + i, y - 6, 12, 6) : g.fillRect(x - 6, y + i, 6, 12);
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < len; i += 22)
      hz ? g.fillRect(x + i, y - 1, 12, 1) : g.fillRect(x - 1, y + i, 1, 12);
    g.strokeStyle = 'rgba(0,0,0,.3)';
    g.strokeRect(x, y, w, h);
  };
  wall(0, TWALL - 12, 555, 24);
  wall(645, TWALL - 12, TWW - 645, 24);
  wall(TWW - 24, TWALL, 24, 735 - TWALL);
  wall(TWW - 24, 865, 24, TWH - 865);
  wall(0, TWALL, 24, TWH - TWALL);
  wall(0, TWH - 24, TWW, 24);
  // Gate towers at the north gate.
  [
    [532, TWALL],
    [668, TWALL],
  ].forEach(([x, y]) => {
    g.fillStyle = '#6d6a63';
    g.beginPath();
    g.arc(x, y, 26, 0, 7);
    g.fill();
    g.fillStyle = '#8a867c';
    g.beginPath();
    g.arc(x, y, 18, 0, 7);
    g.fill();
  });
  tfxScatter(g, rr);
  return c;
}
function twBuilding(g, q) {
  const p = q.p,
    wreck = p && p.hp <= 0,
    col = p
      ? ROOF[p.k] || '#7a5a3a'
      : q.key === 'lodge'
        ? '#6a3a2a'
        : q.key === 'guard'
          ? '#56636e'
          : '#5a4a7a';
  if (q.empty) {
    g.setLineDash([8, 6]);
    g.strokeStyle = 'rgba(60,40,20,.55)';
    g.lineWidth = 2;
    rrect(g, q.x, q.y, q.w, q.h, 14);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(60,40,20,.5)';
    g.font = '600 13px system-ui, sans-serif';
    g.fillText(t('walk.emptyName'), q.x + q.w / 2, q.y + q.h / 2);
    return;
  }
  if (q.portal) {
    const pulse = 0.6 + 0.4 * Math.sin(TW.t * 2);
    g.fillStyle = '#4a4560';
    g.beginPath();
    g.ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2 + 10, q.h / 2 + 8, 0, 0, 7);
    g.fill();
    const gr = g.createRadialGradient(
      q.x + q.w / 2,
      q.y + q.h / 2,
      4,
      q.x + q.w / 2,
      q.y + q.h / 2,
      q.w / 2,
    );
    gr.addColorStop(0, `rgba(220,200,255,${pulse})`);
    gr.addColorStop(1, 'rgba(90,60,180,.9)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, q.h / 2, 0, 0, 7);
    g.fill();
    tfxPortal(g, q);
    return;
  }
  if (q.gate) {
    g.fillStyle = '#5b4a3a';
    g.fillRect(q.x + 18, q.y, 14, q.h);
    g.fillStyle = wildNow().open ? '#9be07a' : '#6d6a63';
    g.font = '28px ' + EMOJI_FONT;
    g.fillText(wildNow().open ? '🌿' : '🚪', q.x + 25, q.y + q.h / 2);
    return;
  }
  // Shadow, walls (the roof covers them from above) and roof.
  g.fillStyle = 'rgba(0,0,0,.25)';
  if (q.round) {
    const cx = q.x + q.w / 2,
      cy = q.y + q.h / 2,
      r = q.w / 2;
    g.beginPath();
    g.ellipse(cx + 8, cy + 10, r, r * 0.9, 0, 0, 7);
    g.fill();
    g.fillStyle = '#8c8478';
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fill();
    g.fillStyle = wreck ? '#4a4540' : col;
    g.beginPath();
    g.arc(cx, cy, r - 10, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)';
    for (let a = 0; a < 8; a++) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(
        cx + Math.cos((a * Math.PI) / 4) * (r - 10),
        cy + Math.sin((a * Math.PI) / 4) * (r - 10),
      );
      g.stroke();
    }
  } else {
    g.fillRect(q.x + 8, q.y + 10, q.w, q.h + 4);
    g.fillStyle = wreck ? '#4a4540' : col;
    g.fillRect(q.x - 6, q.y - 6, q.w + 12, q.h / 2 + 6);
    g.fillStyle = wreck ? '#3a3530' : shade(col, -0.25);
    g.fillRect(q.x - 6, q.y + q.h / 2, q.w + 12, q.h / 2 - 6);
    tfxHouse(g, q, col, wreck);
    // Chimney with smoke where work or cooking is going on.
    const smoky =
      !wreck && (q.key === 'lodge' || (p && ['forge', 'smithy', 'apoth'].includes(p.k)));
    g.fillStyle = '#6d625a';
    g.fillRect(q.x + q.w - 34, q.y + 8, 16, 16);
    if (smoky)
      for (let i = 0; i < 4; i++) {
        const k = (TW.t * 0.4 + i / 4) % 1;
        g.fillStyle = `rgba(220,220,225,${0.45 * (1 - k)})`;
        g.beginPath();
        g.arc(q.x + q.w - 26 + k * 18, q.y + 6 - k * 50, 6 + k * 10, 0, 7);
        g.fill();
      }
  }
  // Door and sign.
  const d = { x: q.x + q.w / 2, y: q.y + q.h };
  g.fillStyle = '#3a2618';
  rrect(g, d.x - 11, d.y - 6, 22, 16, 5);
  g.fill();
  g.fillStyle = '#5a3e28';
  g.fillRect(d.x - 8, d.y - 3, 16, 13);
  g.fillStyle = '#e8c35a';
  g.fillRect(d.x + 4, d.y + 3, 2, 2);
  g.font = '20px ' + EMOJI_FONT;
  g.fillStyle = '#fff';
  const e = p ? BLD[p.k].e : { chamber: '✨', synth: '⚗️', lodge: '🏠', guard: '🛡️' }[q.key] || '';
  g.fillStyle = '#f0e6d0';
  rrect(g, d.x + 16, d.y - 18, 26, 22, 4);
  g.fill();
  g.fillText(e, d.x + 29, d.y - 7);
  if (wreck) {
    g.font = '22px ' + EMOJI_FONT;
    g.fillText('💥', q.x + q.w / 2, q.y + q.h / 2);
  }
}
export const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16),
    c = [n >> 16, (n >> 8) & 255, n & 255].map(v =>
      Math.max(0, Math.min(255, Math.round(v * (1 + f)))),
    );
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
};
import { marketScene } from './townfx.js';
export function twDraw() {
  const cv = document.getElementById('tcv');
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  // Nothing to draw while the town has no size (it is hidden, or the screen is changing).
  if (!W || !H) return;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  if (!TW.static) TW.static = twStatic();
  const sc = W / TVIEW,
    vw = W / sc,
    vh = H / sc,
    pan = document.getElementById('tpan'),
    padB = pan && !pan.hidden ? pan.offsetHeight / sc : 0;
  // The camera follows you, kept a little above the panel and inside the town.
  const x0 = Math.max(0, Math.min(TWW - vw, TW.you.x - vw / 2)),
    y0 = Math.max(-40, Math.min(TWH - vh + padB + 20, TW.you.y - (vh - padB) / 2));
  TW.vp = { sc, x0, y0 };
  const g = ctx2d(cv);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#2b2236';
  g.fillRect(0, 0, W, H);
  g.setTransform(dpr * sc, 0, 0, dpr * sc, -x0 * dpr * sc, -y0 * dpr * sc);
  g.drawImage(TW.static, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  marketScene(g, (x, h, y) => ({ x, y: y - h, ok: true }));
  // Props: well, stalls, board.
  TPROPS.forEach(q => {
    tfxProp(g, q);
    g.font = '18px ' + EMOJI_FONT;
    g.fillStyle = '#fff';
    g.fillText(q.e, q.x + q.w / 2, q.y + q.h / 2 + (q.n === 'Well' ? -12 : 0));
  });
  TW.places.forEach(q => twBuilding(g, q));
  // Banners on the gate towers and the lodge.
  tfxBanner(g, 532, TWALL - 8, 0);
  tfxBanner(g, 668, TWALL - 8, 1);
  tfxBanner(g, TFIX.lodge.x + 30, TFIX.lodge.y + 20, 2);
  // Lamps.
  TW.flick = TLAMPS.map(([x, y], i) => tfxLamp(g, x, y, i));
  tfxGroundFx(g);
  if (TW.tap && TW.tap.t > 0) tfxTap(g, TW.tap);
  // Champions and trees, back to front, so you can walk behind a tree.
  [
    ...TW.men.map(m => ({ y: m.y, m })),
    ...TTREES.map(([x, y], i) => ({ y: y + 14, tr: [x, y, i] })),
  ]
    .sort((a, b) => a.y - b.y)
    .forEach(o => (o.m ? tfxMan(g, o.m) : tfxTree(g, ...o.tr)));
  tfxAir(g, x0, y0, vw, vh);
  twSky(g, x0, y0, vw, vh);
  tfxVignette(g, x0, y0, vw, vh);
  // While the 3D art is still loading, say so (the flat town is shown meanwhile).
  if (TW.on3d && T3 && !T3.ready && !t3Broken) twLoading(g, dpr, W);
}
// Under the resource bar, where the tips panel never covers it.
function twLoading(g, dpr, W) {
  const dots = '.'.repeat(1 + (Math.floor(performance.now() / 400) % 3)),
    txt = t('load.3d') + dots;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '700 13px "Nunito Sans", system-ui, sans-serif';
  const w = g.measureText(t('load.3d') + '...').width + 24;
  g.fillStyle = 'rgba(20, 30, 40, 0.72)';
  g.beginPath();
  g.roundRect((W - w) / 2, 52, w, 26, 13);
  g.fill();
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(txt, (W - w) / 2 + 12, 65);
  g.restore();
}
// Time of day and weather over the town: night darkness with lamp and window light, rain, snow, fog.
function twSky(g, x0, y0, vw, vh) {
  const wq = wxNow(),
    dark = { night: 0.72, dusk: 0.32, dawn: 0.25, day: 0 }[wq.phase] || 0;
  if (dark) {
    const c = (TW.dark = TW.dark || document.createElement('canvas'));
    c.width = Math.ceil(vw);
    c.height = Math.ceil(vh);
    const d = ctx2d(c);
    d.fillStyle = wq.phase === 'dusk' ? `rgba(60,30,60,${dark})` : `rgba(12,14,40,${dark})`;
    d.fillRect(0, 0, c.width, c.height);
    d.globalCompositeOperation = 'destination-out';
    const glow = (x, y, r) => {
      const gr = d.createRadialGradient(x - x0, y - y0, 2, x - x0, y - y0, r);
      gr.addColorStop(0, 'rgba(0,0,0,.9)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr;
      d.fillRect(x - x0 - r, y - y0 - r, r * 2, r * 2);
    };
    TLAMPS.forEach(([x, y], i) => glow(x, y, 80 * ((TW.flick && TW.flick[i]) || 1)));
    TW.places.forEach(q => {
      if (q.portal) glow(q.x + q.w / 2, q.y + q.h / 2, 130);
      else if (!q.empty && !q.gate && !(q.p && q.p.hp <= 0)) glow(q.x + q.w / 2, q.y + q.h + 6, 50);
      tfxWindows(q).forEach(w => glow(w.x + 6, w.y + 12, 34));
    });
    TW.men.forEach(m => m.mine && glow(m.x, m.y, 70));
    d.globalCompositeOperation = 'source-over';
    g.drawImage(c, x0, y0);
    // Warm light where the lamps are.
    g.globalCompositeOperation = 'lighter';
    TLAMPS.forEach(([x, y], i) => {
      const f = (TW.flick && TW.flick[i]) || 1,
        gr = g.createRadialGradient(x, y, 2, x, y, 60);
      gr.addColorStop(0, `rgba(255,180,80,${0.4 * dark * f})`);
      gr.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = gr;
      g.fillRect(x - 60, y - 60, 120, 120);
    });
    TW.places.forEach(q =>
      tfxWindows(q).forEach(w => {
        const gr = g.createRadialGradient(w.x + 6, w.y + 8, 1, w.x + 6, w.y + 14, 26);
        gr.addColorStop(0, `rgba(255,190,90,${0.35 * dark})`);
        gr.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = gr;
        g.fillRect(w.x - 20, w.y - 12, 52, 52);
      }),
    );
    g.globalCompositeOperation = 'source-over';
  }
  tfxNight(g, x0, y0, vw, vh, dark);
  if (wq.k === 'rain' || wq.k === 'storm' || wq.k === 'snow') {
    const n = wq.k === 'storm' ? 140 : 90,
      snow = wq.k === 'snow';
    g.strokeStyle = 'rgba(200,215,255,.45)';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.3 + TW.t * (snow ? 20 : 60)) % vw,
        sy = (i * 53.7 + TW.t * (snow ? 40 : 420)) % vh;
      if (snow) {
        g.beginPath();
        g.arc(x0 + sx, y0 + sy, 1.6, 0, 7);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(x0 + sx, y0 + sy);
        g.lineTo(x0 + sx - 4, y0 + sy + 12);
        g.stroke();
      }
    }
  }
  if (wq.k === 'fog') {
    g.fillStyle = 'rgba(220,220,230,.28)';
    g.fillRect(x0, y0, vw, vh);
  }
}
