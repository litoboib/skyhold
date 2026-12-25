// Graphics quality for every 3D view (Settings, Graphics): the levels, the watch on the pace that
// steps Auto down, the battery saver, and shadows at the level chosen (js/town3d.js has the
// renderer they share).
import { UI } from './dom.js';
import { SET } from './settings.js';
import { T3 } from './town3d.js';
import { D3 } from './delve3d.js';
import { I3 } from './inside3d.js';

// ---------- graphics quality ----------
// Presets for the 3D views (Settings, Graphics). res: the most screen pixels drawn per CSS pixel
// (phones have 2 or 3; fewer is faster and keeps the phone cooler). shadow: shadow detail in
// pixels (0: no shadows).
// fps: the most frames drawn a second (0: as many as the screen shows).
export const GFX = {
  low: { n: 'Low', res: 1, shadow: 0, fps: 30 },
  medium: { n: 'Medium', res: 1.5, shadow: 1024 },
  high: { n: 'High', res: 2, shadow: 2048 },
};
// Auto: Medium on touch screens (phones and tablets), High elsewhere, then one level lower for
// each step down gfxPace took because this device could not keep up.
const LEVELS = ['high', 'medium', 'low'],
  COARSE = matchMedia('(pointer: coarse)');
export const gfxAuto = () => LEVELS[Math.min(2, (COARSE.matches ? 1 : 0) + UI.gfxDown)];
/** The level in use now. */
export const gfx = () => GFX[SET.gfx] || GFX[gfxAuto()];
// Watching the pace on Auto: when GFX_PACE.frames frames drawn without any cap take longer than
// GFX_PACE.slow ms each on average (under about 30 a second), quality steps down one level. It
// never steps back up during a visit, so it cannot flicker between levels. One long wait says
// nothing about the device: the longest gap is left out, and any other counts for GFX_PACE.long
// ms at most. Not counted at all: the GFX_PACE.rest frames after a view opens, the page was
// hidden or the quality changed, and any behind the town's loading screen.
export const GFX_PACE = { frames: 90, slow: 34, long: 250, rest: 20 };
const pace = { n: 0, sum: 0, worst: 0, rest: GFX_PACE.rest, now: 0, last: 0 };
/** Starts counting afresh (also as each of the town's models comes in: js/square3dbuild.js). */
export const paceRest = () => Object.assign(pace, { n: 0, sum: 0, worst: 0, rest: GFX_PACE.rest });
document.addEventListener('visibilitychange', paceRest);
export function gfxPace(gap) {
  if (!UI.gfxAdapt || SET.gfx || gfxAuto() === 'low' || gap <= 0) return;
  if (pace.rest > 0) return void pace.rest--;
  const ms = Math.min(gap, GFX_PACE.long);
  pace.n++;
  pace.sum += ms;
  pace.worst = Math.max(pace.worst, ms);
  // As soon as the frames so far have used up the time of all of them, the answer is known: at
  // half a second a frame, waiting for the rest would take most of a minute.
  if (pace.sum - pace.worst > GFX_PACE.slow * (GFX_PACE.frames - 1)) {
    paceRest();
    UI.gfxDown++;
    gfxApply();
  } else if (pace.n >= GFX_PACE.frames) pace.n = pace.sum = pace.worst = 0;
}
// Follows the views' loops from frame to frame. A view whose last frame was not the last one seen
// here has just opened. The town's loop may run behind a battle: two views, one frame.
function pacePass(/** @type {number} */ now, /** @type {number} */ last) {
  const again = now === pace.now;
  if (last !== (again ? pace.last : pace.now)) paceRest();
  if (!again) Object.assign(pace, { now, last });
  // (left for a battle or a room, the town's loading screen stands still, out of sight)
  const up = (/** @type {string} */ id) => document.getElementById(id)?.hidden === false;
  if (up('sqload') && !UI.busy && !up('inside')) paceRest();
  if (!again && last) gfxPace(now - last);
}
// Battery saver: whether a view's loop should skip this frame. Low quality draws at most 30
// frames a second; the town and rooms (not battles) drop to 20 after a minute untouched, and
// any touch brings them back at once, and a thumb kept on the stick is touching all along. `last`
// is when the loop last drew.
['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(ev =>
  addEventListener(ev, () => (UI.gfxTouched = performance.now()), { passive: true, capture: true }),
);
export const GFX_IDLE = { after: 60000, fps: 20 };
export function gfxSkip(now, last, battle) {
  let fps = gfx().fps || 0;
  if (!battle && now - UI.gfxTouched > GFX_IDLE.after)
    fps = fps ? Math.min(fps, GFX_IDLE.fps) : GFX_IDLE.fps;
  if (!fps) pacePass(now, last);
  return !!(fps && last && now - last < 1000 / fps - 2);
}
// The pixel ratio to draw the 3D views at.
export const gfxDpr = () => Math.min(gfx().res, window.devicePixelRatio || 1);
// Sets a light's shadows to the current quality; size is its most detailed shadow map.
export function gfxLight(l, size) {
  if (!l) return;
  const s = Math.min(size, gfx().shadow);
  l.castShadow = s > 0;
  // (with shadows off, the last shadow picture is let go too: 32 MB of it at High)
  if (l.shadow.mapSize.x !== s) {
    if (s) l.shadow.mapSize.set(s, s);
    if (l.shadow.map) {
      l.shadow.map.dispose();
      l.shadow.map = null;
    }
  }
}
// Applies the quality to whatever 3D is showing (called when the setting changes).
// Other 3D views' lights and scenes, for a change of quality (Stonebridge's, js/square3d.js).
/** @type {{ id: string, light: () => any, scene: () => any }[]} */
export const GFX_VIEWS = [];
export function gfxApply() {
  if (!T3 || !T3.ren) return;
  T3.ren.shadowMap.enabled = gfx().shadow > 0;
  for (const v of GFX_VIEWS) gfxLight(v.light(), 2048);
  if (typeof D3 !== 'undefined' && D3) (gfxLight(D3.spot, 1024), gfxLight(D3.sun, 1024));
  if (typeof I3 !== 'undefined' && I3) gfxLight(I3.sun, 1024);
  // Materials are rebuilt for the new shadow setting.
  [
    T3.scene,
    D3 && D3.scene,
    typeof I3 !== 'undefined' && I3 && I3.scene,
    ...GFX_VIEWS.map(v => v.scene()),
  ].forEach(
    sc =>
      sc &&
      sc.traverse(x => {
        const o = /** @type {Partial<import('three').Mesh>} */ (x);
        if (o.material)
          /** @type {any[]} */ ([]).concat(o.material).forEach(m => (m.needsUpdate = true));
      }),
  );
  // Force a resize at the new resolution.
  T3.ren.setSize(1, 1, false);
}
