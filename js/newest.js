// Newer versions of the game, on the start screen: the offer to restart into one that came while
// the game was open (below), and a town this version cannot open.
//
// The town was saved by a newer version of the game than this one (core.js, saveProblem): nothing
// done here could be kept, so play does not start. The start screen says so, and its button gets
// the newest version. The saved town is not touched.
import { t } from './text.js';
import { on } from './hooks.js';
import { BUILD, S, save, saveProblem } from './core.js';
import { UI, byId } from './dom.js';
import { trip } from './trip.js';

const QUIET = 15000; // give up after this long (ms) without a word from the website
const button = /** @type {HTMLButtonElement} */ (byId('newest'));

// The game's page as the website has it now: never the copy the browser or the installed app keeps.
async function fetchPage() {
  const stop = new AbortController();
  let timer = setTimeout(() => stop.abort(), QUIET);
  try {
    const answer = await fetch(location.origin + location.pathname, {
      cache: 'reload',
      signal: stop.signal,
    });
    if (!answer.ok || !answer.body) throw new Error('status ' + answer.status);
    // A slow signal may take a while: only silence ends it.
    const reader = answer.body.getReader(),
      parts = [];
    for (let p = await reader.read(); !p.done; p = await reader.read()) {
      parts.push(p.value);
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(), QUIET);
    }
    const page = await new Blob(parts).text();
    // (A hotel's sign-in page also answers, and is not the game.)
    if (!page.includes('id="lobby"')) throw new Error('not the game');
    return page;
  } finally {
    clearTimeout(timer);
  }
}
// Where the installed app's helper (scripts/sw.js) keeps the game's page: its stores, one for each
// version it holds, and the page's name in them.
async function keptAt() {
  const scope = (await navigator.serviceWorker?.getRegistration())?.scope;
  if (!scope) return { stores: [], url: '' };
  const own = 'skyhold:' + encodeURIComponent(scope) + ':';
  return {
    stores: (await caches.keys()).filter(name => name.startsWith(own)),
    url: new URL('index.html', scope).href,
  };
}
// The installed app opens its kept copy when the signal is weak: that copy becomes the newest one
// too, or the button could bring back the very version it is to replace.
async function keepPage(/** @type {string} */ page) {
  const { stores, url } = await keptAt();
  for (const name of stores)
    await (
      await caches.open(name)
    ).put(url, new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
}
async function getNewest() {
  const say = (/** @type {string} */ line) => (byId('lnote').textContent = line);
  button.disabled = true;
  say(t('save.newestLooking'));
  try {
    const page = await fetchPage();
    // The website still has this very build: loading it again would change nothing.
    if (BUILD.commit && page.includes(BUILD.commit)) say(t('save.newestSame'));
    else {
      await keepPage(page).catch(() => {});
      location.reload();
      return;
    }
  } catch {
    say(t('save.newestOffline'));
  }
  button.disabled = false;
}
/** Puts the start screen in this state. Gives what it tells the player. */
export function onlyNewest() {
  document.body.classList.add('newer');
  // The single file, opened from the phone's own files, has no website to ask.
  const file = !/^https?:$/.test(location.protocol);
  button.hidden = file;
  button.onclick = getNewest;
  return t(file ? 'save.newerFile' : 'save.newer');
}

// ---------- a newer version while the game is open ----------
// A phone keeps the app open for days, and the website is asked for a newer version only as the
// app opens. So the game asks as well: each time the player comes back to it, and now and then
// while they play. The helper (scripts/sw.js) fetches a new version whole, then says so, and the
// start screen offers to restart into it. The game never restarts by itself.
const AGAIN = 30 * 60000; // between two questions while the game stays in view (ms)
let ready = false;
/** Shows the offer, or hides it: never in a battle, nor while a party is out on a trip. The dot
 * on the Lobby tab leads a player in the town to it. */
export function offerNewest() {
  byId('lnew').hidden = byId('tldot').hidden =
    !ready || UI.busy || !!trip() || saveProblem === 'newer';
}
/** A newer version is on the phone, ready to open. */
export function newestReady() {
  ready = true;
  offerNewest();
}
byId('lnew').onclick = () => {
  const offer = byId('lnew');
  offerNewest();
  // (A town the phone does not save would be lost: the warning says so, and the game stays.)
  if (offer.hidden || (S.started && !save())) return;
  // On a weak signal it takes a few seconds, and another tap would only start them over.
  offer.disabled = true;
  byId('lnewhow').textContent = t('lobby.updateGoing');
  location.reload();
};
on('trip:home', offerNewest);

const askWebsite = async () => {
  if (!document.hidden) await (await navigator.serviceWorker.getRegistration())?.update();
};
// The helper has a version whole. It may be this very one: it catches up after an update too.
async function compare() {
  const { stores, url } = await keptAt(),
    page = await (await caches.match(url, { cacheName: stores[0] }))?.text();
  if (page && BUILD.commit && !page.includes(BUILD.commit)) newestReady();
}
// Only the installed app has a helper (scripts/build.js adds both it and the manifest). Elsewhere
// even asking for one may be refused: the single file shown inside another page, say.
if (document.querySelector('link[rel=manifest]') && navigator.serviceWorker) {
  const quietly = (/** @type {() => Promise<void>} */ f) => () => void f().catch(() => {}); // (offline)
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data === 'ready') quietly(compare)();
  });
  document.addEventListener('visibilitychange', quietly(askWebsite));
  setInterval(quietly(askWebsite), AGAIN);
}
