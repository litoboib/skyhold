// The installed app's offline helper (scripts/sw.js), run here with a make-believe browser and
// website around it: what it keeps when it installs, and what it opens when the signal is good, bad
// or gone.
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const { eq, ok, ROOT } = require('./lib');

const SITE = 'https://example.test/skyhold/';
const page = (/** @type {string} */ art) => `<head><script>window.SKYHOLD_ART = '${art}';</script>`;
// The website with version `art` of the game on it, whole.
const good = art => async url =>
  url === SITE
    ? new Response(page(art))
    : new Response(url.endsWith('.js') ? 'the art ' + url.slice(SITE.length) : 'a small file');
const down = async () => new Response('down', { status: 503 }),
  offline = () => Promise.reject(new Error('offline')),
  never = () => new Promise(() => {});
// The first part of a file comes, then the connection drops.
const cut = () =>
  new Response(
    new ReadableStream({
      start: c => c.enqueue(new Uint8Array(9)),
      pull: c => c.error(new Error('connection lost')),
    }),
  );

// The helper on the website `net` (an address in, an answer out: change it with h.net), whose waits
// end when the test says.
function helper(net) {
  /** Every store, by name: what is kept under each address. @type {Map<string, Map<string, any>>} */
  const stores = new Map(),
    on = {},
    /** @type {[string, string | undefined][]} */
    asked = [],
    waits = [],
    h = { net, asked, waits, stores };
  const address = r => String(r.url || r);
  const get = async (r, opts = {}) => {
    asked.push([address(r), opts.cache || r.cache]);
    return h.net(address(r));
  };
  // As in a browser: a file that breaks off on the way is not kept, nor one that is an error.
  const store = kept => ({
    addAll: rs =>
      Promise.all(
        rs.map(async r => {
          const a = await get(r);
          if (!a.ok) throw new Error('status ' + a.status);
          kept.set(address(r), await a.text());
        }),
      ),
    match: async u => (kept.has(address(u)) ? new Response(kept.get(address(u))) : undefined),
    put: async (u, r) => void kept.set(address(u), await r.text()),
    keys: async () => [...kept.keys()].map(url => ({ url })),
    delete: async u => kept.delete(address(u)),
  });
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    return store(stores.get(name));
  };
  vm.runInNewContext(
    fs
      .readFileSync(path.join(ROOT, 'scripts/sw.js'), 'utf8')
      .replace('@@VERSION@@', 'v1')
      .replace('@@PACKS@@', '[]'),
    {
      self: {
        registration: { scope: SITE },
        addEventListener: (k, f) => (on[k] = f),
        skipWaiting: () => {},
        clients: { claim: () => {} },
      },
      caches: {
        open,
        match: async (u, { cacheName } = {}) => {
          for (const [name, kept] of stores)
            if (!cacheName || name === cacheName) {
              const r = await store(kept).match(u);
              if (r) return r;
            }
        },
        keys: async () => [...stores.keys()],
      },
      fetch: get,
      setTimeout: (f, ms) => waits.push([f, ms]),
      URL,
      Request,
      Response,
    },
  );
  return Object.assign(h, {
    install: () => new Promise((yes, no) => on.install({ waitUntil: p => p.then(yes, no) })),
    // What opening the app shows: the page's text, or 'nothing'.
    open: () =>
      new Promise((yes, no) =>
        on.fetch({
          request: { method: 'GET', mode: 'navigate', url: SITE },
          respondWith: p => p.then(r => (r.type === 'error' ? 'nothing' : r.text())).then(yes, no),
        }),
      ),
    all: () => Object.assign({}, ...[...stores.values()].map(m => Object.fromEntries(m))),
  });
}
// Installed from version 1 of the game, with the website as `net` from then on.
async function installed(net) {
  const h = helper(good('art.v1.js'));
  await h.install();
  h.net = net;
  return h;
}

module.exports = {
  'the offline copy comes from the website, never from what the browser still holds': async () => {
    const h = helper(good('art.v1.js'));
    await h.install();
    // ('no-cache': the browser asks the website whether what it holds is still the one. The art's
    // name changes with its content, so what is held under that name is always right.)
    for (const [url, how] of h.asked)
      if (!/art\.\w+\.js$/.test(url))
        ok(['no-cache', 'reload'].includes(how || ''), url + ' ' + how);
    ok(h.asked.length >= 5, 'the page, its art and the small files: ' + h.asked.length);
  },
  'the offline copy is a page with the art that very page names, or none at all': async () => {
    // The website already has version 2, though the helper is still version 1's.
    const h = helper(good('art.v2.js'));
    await h.install();
    const kept = h.all();
    eq(kept[SITE + 'index.html'], page('art.v2.js'), 'the page');
    eq(kept[SITE + 'art.v2.js'], 'the art art.v2.js', 'its art');
    // Without its art, or half of it, a page is no game: nothing is installed.
    for (const art of [async () => new Response('', { status: 404 }), offline, async () => cut()]) {
      const bad = helper(async url => (/art/.test(url) ? art() : good('art.v1.js')(url)));
      const done = await bad.install().then(
        () => 'installed',
        () => 'not installed',
      );
      eq(done, 'not installed', String(art));
    }
    // Nor is the page itself, or a small file, when the website answers it with an error.
    for (const part of [SITE, SITE + 'manifest.webmanifest']) {
      const bad = helper(async url => (url === part ? down() : good('art.v1.js')(url)));
      eq(await bad.install().catch(e => e.message), 'status 503', 'an error for ' + part);
      ok(!Object.values(bad.all()).includes('down'), 'the error is not kept');
    }
  },
  'the app opens its kept copy when offline, on a weak signal or when the website is down':
    async () => {
      const opens = async (net, late) => {
        const h = await installed(net);
        const shown = h.open();
        if (late) h.waits.forEach(([f]) => f());
        // A page still waiting after everything has had its turn would be a blank screen.
        return Promise.race([shown, new Promise(r => setTimeout(r, 500, 'blank screen'))]);
      };
      const kept = page('art.v1.js');
      eq(await opens(good('art.v2.js')), page('art.v2.js'), 'a good signal: the newest version');
      eq(await opens(offline), kept, 'offline');
      eq(await opens(down), kept, 'the website is down');
      eq(await opens(never, true), kept, 'a signal too weak to answer');
    },
  'opening the app asks the website itself, and a page that breaks off on the way is not shown':
    async () => {
      const h = await installed(async () => cut());
      h.asked.length = 0;
      eq(await h.open(), page('art.v1.js'), 'the connection dropped partway');
      eq(h.asked[0], [SITE, 'no-cache'], 'never the copy the browser may keep for 10 minutes');
      // The same when the page is here and its art is not.
      h.net = async url => (/art/.test(url) ? cut() : good('art.v2.js')(url));
      eq(await h.open(), page('art.v1.js'), 'the connection dropped in the art');
      h.net = async url => (/art/.test(url) ? down() : good('art.v2.js')(url));
      eq(await h.open(), page('art.v1.js'), 'the website has the page and not its art');
    },
  'three.js, the other file a page names, is kept with it and asked for once': async () => {
    const lib = SITE + 'three.aa11.js',
      both = art =>
        page(art).replace("';</script>", "'; window.SKYHOLD_LIB = 'three.aa11.js';</script>"),
      site = art => async url => (url === SITE ? new Response(both(art)) : good(art)(url));
    const h = helper(site('art.v1.js'));
    await h.install();
    const kept = h.all();
    eq(kept[lib], 'the art three.aa11.js', 'kept');
    eq(kept[SITE + 'art.v1.js'], 'the art art.v1.js', 'beside the art');
    // An update with the same three.js: only what changed is asked for.
    h.asked.length = 0;
    h.net = site('art.v2.js');
    eq(await h.open(), both('art.v2.js'), 'the update opens');
    const asked = h.asked.map(([u]) => u);
    ok(asked.includes(SITE + 'art.v2.js') && !asked.includes(lib), 'asked for: ' + asked);
    // Without it a page is not whole: nothing is installed.
    const bad = helper(async url => (url === lib ? down() : site('art.v1.js')(url)));
    eq(await bad.install().catch(e => e.message), 'status 503', 'not installed');
  },
  'with no copy kept, a slow start waits for the website': async () => {
    let answer;
    const h = helper(() => new Promise(r => (answer = r)));
    const shown = h.open();
    h.waits.forEach(([f]) => f());
    await new Promise(r => setTimeout(r, 10));
    answer(new Response('down', { status: 503 }));
    eq(await shown, 'down', 'what the website said');
  },
};
