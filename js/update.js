// "New version ready": while the app stays open, a newer game may come out. When the player comes
// back to the app, or stands on the start screen for long, the app's helper (scripts/sw.js) is asked
// to look. It downloads the new version on its own; once that is kept whole, the start screen offers
// to restart into it. Never by itself, and never during a battle or a trip.
import { t } from './text.js';
import { BUILD, RUN, S, save, saveProblem } from './core.js';
import { UI, byId } from './dom.js';
import { trip } from './trip.js';

const MINUTE = 6e4;
const button = /** @type {HTMLButtonElement} */ (byId('update'));
let ready = false,
  looking = false,
  asked = -Infinity;

const away = () => UI.busy || !!trip();

// Shows the button, or takes it away (drawn with the start screen: js/ui.js).
export function updateDraw() {
  button.hidden = !ready || away() || saveProblem === 'newer';
  if (UI.view === 'lobby') updateLook(10 * MINUTE);
}

// Resolves once a helper being set up has taken over, or has given up (the download broke off).
const settled = (/** @type {ServiceWorker} */ w) =>
  new Promise(done => {
    const see = () => (w.state === 'activated' || w.state === 'redundant') && done(w.state);
    w.addEventListener('statechange', see);
    see();
  });

// What the helper keeps, by version (scripts/sw.js names its store after it), now and as this page
// opened.
async function stores() {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg?.active) return [];
  const own = 'skyhold:' + encodeURIComponent(reg.scope) + ':';
  return (await caches.keys()).filter(k => k.startsWith(own));
}
const atOpening = stores().catch(() => /** @type {string[]} */ ([]));

// Is the version the helper keeps another one than this page? Only the page itself can tell: an
// app that has just opened may be the new version already, with its helper a moment behind.
async function another() {
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active) return false; // (the first visit)
  await reg.update();
  const next = reg.installing || reg.waiting;
  if (next && (await settled(next)) !== 'activated') return false;
  const kept = await stores();
  if (kept.length !== 1) return false; // (the old one is just being put away: next time)
  // The same as when this page opened: then nothing newer has come. (For some minutes after a
  // release the website may give the new page and still the old helper.)
  if ((await atOpening).includes(kept[0])) return false;
  const page = await caches.match(new URL('index.html', reg.scope).href, { cacheName: kept[0] });
  return !!page && !(await page.text()).includes(BUILD.commit);
}
// Asks, unless it was asked less than `gap` ms ago; done once the answer is there.
export async function updateLook(/** @type {number} */ gap) {
  if (ready || looking || document.hidden || away() || RUN.closed) return;
  if (!BUILD.commit || !navigator.serviceWorker || performance.now() - asked < gap) return;
  looking = true;
  asked = performance.now();
  try {
    ready = await another();
  } catch {
    // No connection: asked again later.
  }
  looking = false;
  if (ready) updateDraw();
}
document.addEventListener('visibilitychange', () => updateLook(MINUTE));
button.onclick = () => {
  if (away()) return updateDraw();
  // (If the town cannot be saved the game says so, and nothing is thrown away by a restart.)
  if (S.started && !save()) return;
  button.disabled = true;
  button.textContent = t('update.going');
  location.reload();
};
