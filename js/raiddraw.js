// Drawing a battle on the flat map (all original, procedural art): one picture, from the ground up.
// Its parts are in files of their own: the ground and a defense's scenery (js/raidground.js), a
// monster (js/raidmonsterdraw.js), the marks round a champion (js/raidunitmarks.js) and what flies
// and flashes (js/raidfxdraw.js).
import { lootDraw } from './loot.js';
import { contractTarget, contractBeacon } from './contractmarker.js';
import { gradeOf, itemIcon } from './inventory.js';
import { RI } from './champions.js';
import { DELVE, RAID } from './dungeons.js';
import { famOf, kindOf } from './combat.js';
import { R, RCOL, rclamp } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidDrawRings } from './raidcontrol.js';
import { raidGround } from './raidground.js';
import { drawScenery } from './raidscenery.js';
import { raidMonster, raidShade } from './raidmonsterdraw.js';
import { drawBivouac, raidUnitMarks } from './raidunitmarks.js';
import { flat, raidDrawFx } from './raidfxdraw.js';
import { delveShown } from './delve.js';
import { delveDark, delveFloor, delveMarks } from './delvedraw.js';
import { hitFlash, hitGlints } from './hitfx.js';
import { buffMotes, selfHealGlow, woundMarks } from './woundmarks.js';
import { hitNumbers } from './hitnumbers.js';
import { bossBar, crowded, kegMark, trickMarks, urgent } from './castmarks.js';
import { shieldMark } from './trickmarks.js';
import { bannersUp, supportMarks } from './supportmarks.js';
import { beyondDots, guardDot, streetFloor } from './openingstreetview.js';
import { fxDraw, fxJolt, fxMotes, fxOffset, fxSnow, fxTick } from './fx.js';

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
  // Stone halls (js/delve.js), or the open ground of the town and the old dungeon.
  if (R.map.theme === 'street') streetFloor(x, ox, oy, V, vh);
  else if (R.map.rooms) delveFloor(x, ox, oy, V, vh);
  else raidGround(x, ox, oy, V, vh, vis);
  drawScenery(x, vis);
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
