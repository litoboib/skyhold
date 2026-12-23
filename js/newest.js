// The town was saved by a newer version of the game than this one (core.js, saveProblem): nothing
// done here could be kept, so play does not start. The start screen says so, and its button gets
// the newest version. The saved town is not touched.
import { t } from './text.js';
import { BUILD } from './core.js';
import { byId } from './dom.js';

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
// The installed app opens its kept copy when the signal is weak (scripts/sw.js): that copy becomes
// the newest one too, or the button could bring back the very version it is to replace.
async function keepPage(/** @type {string} */ page) {
  const scope = (await navigator.serviceWorker?.getRegistration())?.scope;
  if (!scope) return;
  const own = 'skyhold:' + encodeURIComponent(scope) + ':';
  for (const name of await caches.keys())
    if (name.startsWith(own))
      await (
        await caches.open(name)
      ).put(
        new URL('index.html', scope).href,
        new Response(page, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      );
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
