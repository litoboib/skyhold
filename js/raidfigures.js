// Everyone on the flat map of a battle (js/raiddraw.js): the fallen, the monsters with their bars and
// signs, shadow clones and the risen, and the champions.
import { gradeOf, itemIcon } from './inventory.js';
import { RI } from './champions.js';
import { famOf, kindOf } from './combat.js';
import { R, RCOL } from './raid.js';
import { raidMonster, raidShade } from './raidmonsterdraw.js';
import { raidUnitMarks } from './raidunitmarks.js';
import { delveShown } from './delve.js';
import { hitFlash } from './hitfx.js';
import { buffMotes, selfHealGlow, woundMarks } from './woundmarks.js';
import { crowded, kegMark, trickMarks, urgent } from './castmarks.js';
import { shieldMark } from './trickmarks.js';
import { supportMarks } from './supportmarks.js';
import { guardDot } from './openingstreetview.js';
import { fxOffset } from './fx.js';
import { gobSize } from './roadside.js';

// Fallen monsters.
export function drawFallen(x, vis) {
  R.gobs.forEach(g => {
    const dw = kindOf(g).draw || famOf(g.family || R.mon).draw;
    if (!g.dead || g.breach || g.risen || !vis(g.x, g.y, 20) || dw === 'ghost') return;
    x.fillStyle = dw === 'bones' ? 'rgba(220,214,196,.45)' : 'rgba(40,30,25,.55)';
    x.beginPath();
    x.ellipse(g.x, g.y + 4, 9, 4, 0, 0, 7);
    x.fill();
  });
}
// Monsters. Returns those whose signs must be seen at once (the boss, a cast, a lit fuse), each with
// its size: js/raiddraw.js draws those last.
export function drawMonsters(x, vis) {
  const mcol = famOf(R.mon).col;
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
      r = (g.boss ? 17 : 10) * (famOf(g.family || R.mon).size || 1) * (K.size || 1) * gobSize(g),
      bob = Math.sin(g.wob) * (g.aggro ? 1.5 : 0.6);
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.beginPath();
    x.ellipse(g.x, g.y + r * 0.8, r, r * 0.4, 0, 0, 7);
    x.fill();
    raidMonster(x, g, r, bob, hitFlash(g) > 0.18 ? '#f2f2d8' : g.boss ? raidShade(kc) : kc);
    if (g.boss && !g.mini) {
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
  return last;
}
// Shadow clones.
export function drawClones(x, vis) {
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
}
// Champions.
export function drawChampions(x, vis, hv, sleeping) {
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
}
