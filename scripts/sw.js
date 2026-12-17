// The offline helper for dist/app (copied there by scripts/build.js, which fills in VERSION).
// The game is one page: it is kept on the device, so the game opens with no connection. Online,
// the newest page is fetched first, so updates arrive by themselves.
const VERSION = '@@VERSION@@',
  CACHE = 'skyhold-' + VERSION,
  FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', e => {
  // Old versions are cleared away.
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url),
    keep = res => {
      if (res && (res.ok || res.type === 'opaque')) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    };
  if (req.mode === 'navigate')
    // The page: newest when online, the kept copy when not.
    e.respondWith(
      fetch(req)
        .then(keep)
        .catch(() => caches.match(req).then(r => r || caches.match('index.html'))),
    );
  else if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.host))
    // Icons and the game's fonts: the kept copy first, fetched and kept when missing.
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(keep)));
});
