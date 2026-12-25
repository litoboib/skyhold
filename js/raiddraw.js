// Drawing a battle on the flat map (all original, procedural art): one picture, from the ground up.
// Here are the camera and the order of the layers; each layer is in a file of its own: the ground and
// a defense's scenery (js/raidground.js), what stands on it (js/raidscenery.js), everyone on the map
// (js/raidfigures.js, with js/raidmonsterdraw.js and js/raidunitmarks.js) and what flies and flashes
// (js/raidfxdraw.js).
import { lootDraw } from './loot.js';
import { contractTarget, contractBeacon } from './contractmarker.js';
import { DELVE, RAID } from './dungeons.js';
import { R, rclamp } from './raid.js';
import { raidAlive } from './raidfight.js';
import { raidDrawRings } from './raidcontrol.js';
import { raidGround } from './raidground.js';
import { drawScenery } from './raidscenery.js';
import { drawChampions, drawClones, drawFallen, drawMonsters } from './raidfigures.js';
import { drawBivouac } from './raidunitmarks.js';
import { flat, raidDrawFx } from './raidfxdraw.js';
import { delveDark, delveFloor, delveMarks } from './delvedraw.js';
import { hitGlints } from './hitfx.js';
import { hitNumbers } from './hitnumbers.js';
import { bossBar, gateWarning, trickMarks } from './castmarks.js';
import { bannersUp } from './supportmarks.js';
import { beyondDots, streetFloor } from './openingstreetview.js';
import { fxDraw, fxJolt, fxMotes, fxSnow, fxTick } from './fx.js';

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
  drawFallen(x, vis);
  const last = drawMonsters(x, vis);
  beyondDots(x);
  drawClones(x, vis);
  raidDrawRings(x);
  const hv = R.pv && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  const sleeping = R.mist?.sleepUntil && !R.over;
  if (sleeping) drawBivouac(x, R.lead || R.units[0]);
  drawChampions(x, vis, hv, sleeping);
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
  gateWarning(x, flat);
  // What must be seen at once: the boss's health, casts and lit fuses.
  for (const [g, r] of last) {
    const over = { x: g.x, y: g.y - r - 6 };
    if (g.boss && g.aggro) bossBar(x, g, { x: g.x, y: g.y - r - 24 }, 0.8);
    trickMarks(x, g, over, { x: g.x, y: g.y - r }, 0.8);
  }
}
