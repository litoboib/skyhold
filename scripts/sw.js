// Cache a single copy of the game per installation. Directory, index.html and
// launch URLs with query parameters all use the same offline page.
const VERSION = '@@VERSION@@',
  SCOPE = self.registration.scope,
  PREFIX = 'skyhold:' + encodeURIComponent(SCOPE) + ':',
  CACHE = PREFIX + VERSION,
  PAGE = new URL('index.html', SCOPE).href,
  ASSETS = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'].map(
    f => new URL(f, SCOPE).href,
  ),
  // Models kept as files of their own (scripts/packs.mjs). Their names carry a fingerprint of
  // their content, so a kept copy never goes stale: they live in a store of their own that
  // outlasts game updates (an unchanged model is not downloaded again), and models the current
  // game no longer lists are removed from it.
  PACKS = /** @type {string[]} */ (JSON.parse('@@PACKS@@')).map(f => new URL(f, SCOPE).href),
  PACK_CACHE = 'skyhold-packs:' + encodeURIComponent(SCOPE),
  // On a weak signal the kept copy opens after this long (ms), not a blank screen for a minute.
  PATIENCE = 5000,
  // A file the game cannot start without counts as broken off when nothing of it comes for this long.
  STALL = 15000;

// Gives up when that takes longer than STALL: for one step of a download, never for all of it (a slow
// connection that goes on is no fault).
const soon = (/** @type {Promise<any>} */ step) =>
  Promise.race([
    step,
    new Promise((_, no) => setTimeout(() => no(new Error('the connection stalled')), STALL)),
  ]);
// Whether a file is what its name says. The names of the models, the 3D art and three.js carry a
// fingerprint of their content: what does not match it (a Wi-Fi's sign-in page in the file's place,
// half a file) is never kept, or it would stand in the file's place for good.
async function right(/** @type {string} */ url, /** @type {ArrayBuffer} */ body) {
  const want = /\.([0-9a-f]{8})\.\w+$/.exec(url);
  if (!want) return true;
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-1', body)).subarray(0, 4);
  return [...sum].map(b => b.toString(16).padStart(2, '0')).join('') === want[1];
}
// A file from the website, all of it and the right one, or an error; asked for once more past what
// the browser itself holds if it was another. (stalls: whether it may be given up on, see soon.)
async function download(/** @type {string} */ url, stalls = false) {
  const step = stalls ? soon : (/** @type {Promise<any>} */ p) => p;
  for (const cache of /** @type {RequestCache[]} */ (['default', 'reload'])) {
    const r = /** @type {Response} */ (await step(fetch(url, { cache })));
    if (!r.ok) throw new Error('status ' + r.status);
    const parts = [],
      reader = /** @type {ReadableStream<Uint8Array>} */ (r.body).getReader();
    try {
      for (let got; !(got = await step(reader.read())).done;) parts.push(got.value);
    } catch (e) {
      reader.cancel().catch(() => {});
      throw e;
    }
    const body = await new Blob(parts).arrayBuffer();
    if (await right(url, body))
      return new Response(body, {
        headers: { 'Content-Type': r.headers.get('Content-Type') || '' },
      });
  }
  throw new Error('not the file: ' + url);
}
// The copy in a store, if it is there and the right one; one that is not is thrown out.
async function keptIn(/** @type {Cache} */ c, /** @type {string} */ url) {
  const r = await c.match(url);
  if (!r || (await right(url, await r.clone().arrayBuffer()))) return r;
  await c.delete(url);
}

// Downloads the models not kept yet. A model that cannot be fetched now is skipped: the game
// shows the usual body for it and tries again when it is next needed.
async function keepPacks() {
  const c = await caches.open(PACK_CACHE);
  await Promise.all(
    PACKS.map(async u => {
      if (await keptIn(c, u)) return;
      try {
        await c.put(u, await download(u));
      } catch {
        // Offline or refused: left for later.
      }
    }),
  );
}
async function prunePacks() {
  const c = await caches.open(PACK_CACHE);
  await Promise.all((await c.keys()).filter(r => !PACKS.includes(r.url)).map(r => c.delete(r)));
}
// The packed 3D art (and three.js and Emberlyn's portrait, the same way), kept by any version or else from the website. The
// game cannot do without it, so it is kept with the page of its version. Its name carries a
// fingerprint of its content: one that an older version kept is as good as new.
// One that is missing here (the phone threw it out) is put back once it can be had.
async function art(/** @type {string} */ url) {
  for (const name of (await caches.keys()).filter(k => k.startsWith(PREFIX))) {
    const kept = await keptIn(await caches.open(name), url);
    if (kept) return kept;
  }
  const r = await download(url, true);
  await keep(url, r.clone());
  return r;
}
// Into this version's store, if it still has one (a newer helper may have cleared it away).
async function keep(/** @type {string} */ url, /** @type {Response} */ r) {
  if (await caches.has(CACHE)) await (await caches.open(CACHE)).put(url, r).catch(() => {});
}
// Checks that all of a page is here: its own text, and the files it names in its first line (the 3D
// art, three.js that draws it, and Emberlyn's portrait). They go into the store given. False for a page that names none:
// it is not the game (a Wi-Fi's sign-in page).
async function whole(/** @type {Response} */ r, /** @type {Cache | undefined} */ c) {
  const page = await r.clone().blob(),
    start = await page.slice(0, 500).text(),
    names = [...start.matchAll(/SKYHOLD_(?:ART|LIB|PIC) = '([\w.]+)'/g)];
  await Promise.all(
    names.map(async name => {
      const url = new URL(name[1], SCOPE).href,
        file = await art(url);
      if (c) await c.put(url, file);
    }),
  );
  return !!names.length;
}
async function pack(/** @type {string} */ url) {
  const c = await caches.open(PACK_CACHE),
    kept = await keptIn(c, url);
  if (kept) return kept;
  const r = await download(url);
  await c.put(url, r.clone()).catch(() => {}); // (no room left: played without keeping it)
  return r;
}

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Always asked of the website: the browser may still hold the version before this one, and it
      // would be kept as the offline copy until the next update. ('no-cache': what the browser
      // holds is used only if the website says it is still the one, so the page the player has just
      // opened is not downloaded a second time.)
      .then(c =>
        Promise.all([
          c.addAll(ASSETS.map(u => new Request(u, { cache: 'no-cache' }))),
          // By the address the app opens at, which is the one the browser holds it under.
          // (The art is the one this page names, not the one this helper was built with: just after
          // an update the website may still hand out the old helper with the new page.)
          fetch(SCOPE, { cache: 'no-cache' }).then(async r => {
            if (!r.ok) throw new Error('status ' + r.status);
            if (!(await whole(r, c))) throw new Error('not the game');
            return c.put(PAGE, r);
          }),
        ]),
      )
      .then(keepPacks)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', e => {
  // CacheStorage is shared by every app on this origin. Only remove our own
  // previous versions, never caches belonging to a different scope.
  e.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim())
      // This version is here whole. A game open now may still be the one before it, and its start
      // screen then offers to restart (js/newest.js).
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then(open => open.forEach(c => c.postMessage('ready'))),
  );
});

async function navigate(req) {
  // The models of the version before go now, not when this helper takes over: that version may
  // still be open then, and the website no longer has them. The page opened here is this version
  // or a later one, and an older window stops (js/onewindow.js).
  prunePacks().catch(() => {});
  // The new worker refreshes the offline copy at install time. An unsuccessful
  // fetch must not replace it with an error document or a sign-in redirect.
  // Always asked of the website ('no-cache': an unchanged page costs one short answer): GitHub Pages
  // lets the browser keep every file for 10 minutes, and an update stayed hidden behind that copy.
  // The page counts only once all of it is here: one that breaks off on the way is not a game.
  const online = fetch(req.url, { cache: 'no-cache', redirect: 'manual' })
      .then(async r => {
        // (The kept page is put back too, should the phone have thrown it out.)
        if (r.ok && (await whole(r)) && !(await caches.match(PAGE, { cacheName: CACHE })))
          await keep(PAGE, r.clone());
        return r;
      })
      .catch(() => null), // (offline)
    response = await Promise.race([online, new Promise(late => setTimeout(late, PATIENCE))]);
  if (response && response.status < 500) return response;
  return (await caches.match(PAGE, { cacheName: CACHE })) || (await online) || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = url.hash = '';
  if (req.mode === 'navigate' && (url.href === SCOPE || url.href === PAGE)) {
    e.respondWith(navigate(req));
  } else if (url.href.startsWith(new URL('packs/', SCOPE).href)) {
    e.respondWith(pack(url.href));
  } else if (
    /^(?:art\.\w+\.js|three\.\w+\.js|emberlyn\.\w+\.webp)$/.test(url.href.slice(SCOPE.length))
  ) {
    e.respondWith(art(url.href));
  } else if (ASSETS.includes(url.href)) {
    e.respondWith(caches.match(url.href, { cacheName: CACHE }).then(r => r || fetch(req)));
  }
});
