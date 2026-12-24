// The room drawn flat (2D), for when 3D is off or cannot run (js/inside3d.js draws it in 3D), and
// the small drawing helpers other views share.

import { t } from './text.js';
import { RI, SKINS } from './champions.js';
import { ctx2d, fitCanvas } from './dom.js';
import { RCOL } from './raid.js';
import { IW, IH, IWALL, FT, FX0, FY0 } from './interiorroom.js';
import { IN, inFree } from './interior.js';

export function inDraw() {
  const cv = document.getElementById('icv');
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const { bot, right } = inFree(W),
    sc = Math.min((W - right) / IW, (H - 56 - bot) / IH),
    ox = (W - right - IW * sc) / 2,
    oy = 56 + (H - 56 - bot - IH * sc) / 2;
  IN.vp = { sc, ox, oy };
  const g = ctx2d(cv),
    R0 = IN.room;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#15110e';
  g.fillRect(0, 0, W, H);
  g.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
  // Floor planks, walls and door.
  g.fillStyle = R0.floor;
  g.fillRect(0, 0, IW, IH);
  g.strokeStyle = 'rgba(0,0,0,.12)';
  g.lineWidth = 1;
  for (let y = IWALL; y < IH; y += 24) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(IW, y);
    g.stroke();
    for (let x = ((y / 24) % 2) * 45; x < IW; x += 90) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 24);
      g.stroke();
    }
  }
  g.fillStyle = R0.wall;
  g.fillRect(0, 0, IW, IWALL - 10);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(0, IWALL - 10, IW, 10);
  g.fillStyle = 'rgba(255,240,200,.18)';
  [60, IW - 100].forEach(x => g.fillRect(x, 18, 40, 30));
  g.fillStyle = '#2a1d14';
  g.fillRect(IW / 2 - 30, IH - 6, 60, 6);
  g.fillStyle = '#7a3a2a';
  g.fillRect(IW / 2 - 34, IH - 26, 68, 18);
  // Furniture.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  R0.props.forEach(q => {
    g.fillStyle = q.c || '#8a6648';
    g.globalAlpha = q.solid === false ? 0.45 : 1;
    rrect(g, q.x, q.y, q.w, q.h, 8);
    g.fill();
    g.globalAlpha = 1;
    if (q.solid === false && q.decor) {
      // A rug: a woven border.
      g.strokeStyle = 'rgba(255,230,180,.5)';
      g.lineWidth = 2;
      rrect(g, q.x + 6, q.y + 6, q.w - 12, q.h - 12, 5);
      g.stroke();
    }
    if (q.solid !== false) {
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(q.x + 4, q.y + q.h, q.w - 8, 5);
    }
    g.fillStyle = '#f3e9d6';
    g.font = Math.round(Math.min(34, Math.min(q.w, q.h) * 0.7)) + 'px ' + EMOJI_FONT;
    g.fillText(q.e, q.x + q.w / 2, q.y + q.h / 2 + 1);
    if (IN.sel && IN.sel.q === q) {
      g.strokeStyle = '#ffd34d';
      g.lineWidth = 2;
      rrect(g, q.x - 2, q.y - 2, q.w + 4, q.h + 4, 9);
      g.stroke();
    }
  });
  drawGrid(g);
  // Champions, back to front.
  [...IN.men]
    .sort((a, b) => a.y - b.y)
    .forEach(m => {
      const bob = m.mv ? Math.abs(Math.sin(IN.t * 12)) * 3 : Math.sin(IN.t * 2 + m.x) * 0.8,
        c = m.c,
        col = c ? RCOL[c.role] : '#c9bda8';
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.ellipse(m.x, m.y + 12, 11, 4, 0, 0, 7);
      g.fill();
      g.fillStyle = col;
      g.beginPath();
      g.arc(m.x, m.y - bob, 13, 0, 7);
      g.fill();
      if (m.mine || (IN.sel && IN.sel.m === m)) {
        g.strokeStyle = m.mine ? '#ffd34d' : '#fff';
        g.lineWidth = 2.5;
        g.stroke();
      }
      g.save();
      g.translate(m.x, m.y - bob);
      if (m.flip) g.scale(-1, 1);
      g.fillStyle = '#fff';
      g.font = '15px ' + EMOJI_FONT;
      g.fillText(c ? iEmoji(c) : '🧑', 0, 1);
      g.restore();
      g.font = '600 11px system-ui, sans-serif';
      g.fillStyle = '#fff';
      g.strokeStyle = 'rgba(0,0,0,.6)';
      g.lineWidth = 3;
      const nm = c ? c.name : t('in.you');
      g.strokeText(nm, m.x, m.y + 24);
      g.fillText(nm, m.x, m.y + 24);
      if (m.say) {
        g.font = '16px ' + EMOJI_FONT;
        g.fillText(m.say.s, m.x + 14, m.y - 24);
      }
    });
  if (IN.tap && IN.tap.t > 0) {
    g.strokeStyle = `rgba(255,211,77,${IN.tap.t * 2})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(IN.tap.x, IN.tap.y, 14 - IN.tap.t * 12, 0, 7);
    g.stroke();
  }
}
export const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
/** @param {Champion} c */
export const iEmoji = c => {
  const k = SKINS.find(x => x.id === c.skin);
  return k ? k.e : RI[c.role];
};
export function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function drawGrid(g) {
  if (!IN.build) return;
  g.strokeStyle = 'rgba(255,255,255,.22)';
  g.lineWidth = 1;
  for (let x = FX0; x <= IW; x += FT) {
    g.beginPath();
    g.moveTo(x, IWALL);
    g.lineTo(x, IH - 40);
    g.stroke();
  }
  for (let y = FY0; y <= IH - 40; y += FT) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(IW, y);
    g.stroke();
  }
  g.fillStyle = 'rgba(200,60,40,.18)';
  g.fillRect(IW / 2 - 40, IH - 80, 80, 40);
  IN.room.props.forEach(q => {
    if (!q.decor) return;
    g.strokeStyle = q.decor === IN.bsel ? '#ffd34d' : 'rgba(255,211,77,.5)';
    g.lineWidth = q.decor === IN.bsel ? 2.5 : 1.5;
    g.setLineDash([4, 3]);
    g.strokeRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
    g.setLineDash([]);
  });
}
