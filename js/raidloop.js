// A battle's screen: its every frame (js/raidscreen.js starts it as the battle opens; closing the
// battle stops it).
import { save } from './core.js';
import { turnShown } from './dom.js';
import { raidStep } from './raidfight.js';
import { raidDraw } from './raiddraw.js';
import { T3, t3Safe } from './town3d.js';
import { gfxSkip } from './town3dgfx.js';
import { D3, d3Want } from './delve3d.js';
import { d3Draw } from './delve3dframe.js';
import { nextFace } from './raidparty.js';
import { R } from './raid.js';
import { packIsOpen } from './packview.js';
import { trip, tripRun } from './trip.js';
import { picture, saveOwed } from './mistrecovery.js';
import { worldNow } from './clock.js';
import { raidHud } from './raidscreen.js';
import { fxHeld } from './fx.js';

// The battle's every frame: the fight (or the trip) moves on, the picture is drawn in 3D when it can
// be, else flat, and ten times a second the HUD is written anew.
/** @param {HTMLElement} o the battle's screen */
export function raidLoopStart(o) {
  let openingFrames = 12; // About 200 ms at 60 fps for the first map interaction.
  const loop = now => {
    if (!R) return;
    // Asked for first, so one bad frame cannot freeze the battle (closing it cancels this).
    R.raf = requestAnimationFrame(loop);
    // Held upright, the phone shows only the page asking to turn it: the fight waits as it stands,
    // like a pause. The whole world waits with it (js/main.js); on a trip into the Mist its clock is
    // still read, so that the time that went by here is never owed.
    if (turnShown()) {
      R.last = now;
      if (R.mist) worldNow();
      return;
    }
    if (gfxSkip(now, R.last, true)) return;
    // (The first frame's time can be from before the battle opened, on a slow phone.)
    const dt = Math.min(0.05, Math.max(0, now - R.last) / 1000);
    R.last = now;
    // (A heavy blow's freeze frame: nothing moves on for a moment. A trip's clock makes it up.)
    const still = fxHeld(dt);
    if (!still && !R.mist) for (let i = 0; i < R.speed; i++) raidStep(dt);
    else if (!still && trip()) {
      picture.on = true;
      try {
        tripRun(true);
      } finally {
        // (in a turn of its own, straight after this picture)
        if (saveOwed()) setTimeout(save);
      }
    }
    if ((R.road || R.roadTown) && !R.over && R.t - (R.savedAt ?? 0) >= 2) save();
    // Read back at most one portrait before submitting more 3D work. Leave
    // the opening frames free for the map and controls, even if art loads late.
    if (openingFrames > 0) openingFrames--;
    else nextFace();
    // In 3D when it can be (js/delve3d.js), else the flat map. (Nothing of it shows under the open
    // pack: the phone draws one figure then, not a battle too.)
    if (!packIsOpen() && !(d3Want() && t3Safe(d3Draw))) {
      if (D3 && T3 && T3.ren.domElement.parentNode === o.querySelector('.rwrap'))
        T3.ren.domElement.remove();
      raidDraw();
    }
    // (Before a town's defense starts no time passes, but a message still goes.)
    if (R.brief) R.msgT = Math.max(0, R.msgT - dt);
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
  };
  R.raf = requestAnimationFrame(loop);
}
