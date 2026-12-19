// Cache a single copy of the game per installation. Directory, index.html and
// launch URLs with query parameters all use the same offline page.
const VERSION = '@@VERSION@@',
  SCOPE = self.registration.scope,
  PREFIX = 'skyhold:' + encodeURIComponent(SCOPE) + ':',
  CACHE = PREFIX + VERSION,
  PAGE = new URL('index.html', SCOPE).href,
  ASSETS = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png'].map(
    f => new URL(f, SCOPE).href,
  );

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll([PAGE, ...ASSETS]))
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
      .then(() => self.clients.claim()),
  );
});

async function navigate(req) {
  // The new worker refreshes the offline copy at install time. An unsuccessful
  // fetch must not replace it with an error document or a sign-in redirect.
  let response;
  try {
    response = await fetch(req);
    if (response.status < 500) return response;
  } catch {
    // Offline.
  }
  return (await caches.match(PAGE, { cacheName: CACHE })) || response || Response.error();
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = url.hash = '';
  if (req.mode === 'navigate' && (url.href === SCOPE || url.href === PAGE)) {
    e.respondWith(navigate(req));
  } else if (ASSETS.includes(url.href)) {
    e.respondWith(caches.match(url.href, { cacheName: CACHE }).then(r => r || fetch(req)));
  }
});
