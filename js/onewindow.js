// One window plays at a time. Opened twice, the game would keep two towns that overwrite each
// other, and someone who fell in one would still live in the other. So a window that opens says
// so, and any older one stops: nothing in it moves or is saved again. A tap there opens the town
// afresh, and the other window stops.
import { RUN, closeTown, ownsTown, saveProblem } from './core.js';
import { clockPause } from './clock.js';
import { UI, byId } from './dom.js';
import { newNumber } from './platform.js';
import { draw } from './ui.js';

function stop() {
  if (RUN.closed) return;
  closeTown();
  clockPause();
  // The town's 3D view is put away (a battle stays as it stood).
  if (!RUN.busy) {
    UI.view = 'lobby';
    draw();
  }
  // (A question or the journal would lie over the page and hold every tap.)
  for (const d of document.querySelectorAll('dialog')) d.close();
  const page = byId('stopped');
  for (const e of document.body.children) if (e !== page) e.setAttribute('inert', '');
  page.hidden = false;
  byId('stopped-go').onclick = () => location.reload();
  byId('stopped-go').focus();
}
// Called once, as the game starts.
export function oneWindow() {
  const me = newNumber(), // (it begins with the time)
    at = performance.now();
  if (typeof BroadcastChannel === 'function') {
    const others = new BroadcastChannel('skyhold');
    // Two that open together both hear of each other: the later one plays.
    others.onmessage = e => {
      if (performance.now() - at > 1000 || e.data > me) stop();
    };
    others.postMessage(me);
  }
  // Another window has saved the town, or did while this one was put away. (After a reload, word of
  // the last save of the page that was left can still come in: that is the town opened here.)
  window.addEventListener('storage', e => {
    // (Nothing is played here while the town needs a newer version: js/newest.js.)
    if (e.key === 'skyhold' && e.newValue && saveProblem !== 'newer' && !ownsTown()) stop();
  });
  window.addEventListener('pageshow', e => {
    if (e.persisted && !ownsTown()) stop();
  });
}
