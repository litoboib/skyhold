// The installed app's offline helper (scripts/sw.js), run here with a make-believe browser around
// it: what it keeps when it installs, and what it opens when the signal is good, bad or gone.
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const { ok, eq, ROOT } = require('./lib');

const SITE = 'https://example.test/skyhold/',
  ART = 'art.0123abcd.js';
// The website when all is well: the page (its first line names its 3D art), and any other file.
const site = async (/** @type {any} */ url) =>
  new Response(String(url) === SITE ? `<script>SKYHOLD_ART = '${ART}'</script> new` : 'a file');
const DOWN = async () => new Response('sorry', { status: 503 }),
  NONE = () => Promise.reject(new Error('offline')),
  NEVER = () => new Promise(() => {});
// The helper with the website answering as h.net(address, options) says, and waits that end when
// the case says so (h.late).
function helper(net = /** @type {(...how: any[]) => Promise<Response>} */ (site)) {
  /** @type {Map<string, Response>} */
  const kept = new Map(),
    on = {},
    waits = [];
  const h = { net, asked: /** @type {[string, string][]} */ ([]) };
  const get = (/** @type {any} */ r, /** @type {any} */ how) => {
    h.asked.push([String(r.url || r), how?.cache || r.cache || 'default']);
    return h.net(r.url || r, how);
  };
  const find = async u => kept.get(String(u.url || u))?.clone();
  const cache = {
    addAll: rs => Promise.all(rs.map(async r => void kept.set(r.url, await get(r)))),
    match: find,
    put: async (u, r) => void kept.set(String(u.url || u), r),
    keys: async () => [],
  };
  vm.runInNewContext(
    fs
      .readFileSync(path.join(ROOT, 'scripts/sw.js'), 'utf8')
      .replace('@@VERSION@@', 'v1')
      .replace('@@ART@@', ART)
      .replace('@@PACKS@@', '[]'),
    {
      self: {
        registration: { scope: SITE },
        addEventListener: (k, f) => (on[k] = f),
        skipWaiting: () => {},
        clients: { claim: () => {} },
      },
      caches: { open: async () => cache, match: find, keys: async () => [] },
      fetch: get,
      setTimeout: (f, ms) => waits.push([f, ms]),
      URL,
      Request,
      Response,
    },
  );
  return Object.assign(h, {
    kept,
    late: () => waits.forEach(([f]) => f()),
    install: () => new Promise((yes, no) => on.install({ waitUntil: p => p.then(yes, no) })),
    // What opening the app shows, in words.
    open: async () => {
      const r = await new Promise(yes =>
        on.fetch({
          request: { method: 'GET', mode: 'navigate', url: SITE },
          respondWith: p => yes(p),
        }),
      );
      return r.type === 'error' ? 'error page' : r.text();
    },
  });
}
// The helper installed on a good day, with its kept page marked as such.
async function installed(net) {
  const h = helper();
  await h.install();
  h.kept.set(SITE + 'index.html', new Response('kept'));
  h.asked.length = 0;
  h.net = net;
  return h;
}

module.exports = {
  'the offline copy comes from the website, never from what the browser still holds': async () => {
    const h = helper();
    await h.install();
    // ('no-cache': the website is asked each time. The 3D art's name changes with its content.)
    eq(
      h.asked.filter(([u]) => u !== SITE + ART).map(a => a[1]),
      ['no-cache', 'no-cache', 'no-cache', 'no-cache'],
      'how each file is asked for',
    );
    eq(
      [...h.kept.keys()].map(u => u.slice(SITE.length)).sort(),
      [ART, 'icon-192.png', 'icon-512.png', 'index.html', 'manifest.webmanifest'],
      'what is kept',
    );
  },
  'an error of the website is never kept as the offline copy': async () => {
    for (const bad of [SITE, SITE + ART]) {
      const h = helper(async url => (String(url) === bad ? DOWN() : site(url)));
      eq(await h.install().catch(e => e.message), 'status 503', 'installing with no ' + bad);
      const wrong = [...h.kept.values()].filter(r => !r.ok);
      eq(wrong.length, 0, 'errors kept');
    }
  },
  'the app opens its kept copy when offline, on a weak signal or when the website is down':
    async () => {
      const opens = async (net, late) => {
        const h = await installed(net),
          page = h.open();
        if (late) h.late();
        // A page still waiting after everything has had its turn would be a blank screen.
        return Promise.race([page, new Promise(r => setTimeout(r, 2000, 'blank screen'))]);
      };
      ok((await opens(site)).endsWith(' new'), 'a good signal: the newest version');
      eq(await opens(NONE), 'kept', 'offline');
      eq(await opens(DOWN), 'kept', 'the website is down');
      eq(await opens(NEVER, true), 'kept', 'a signal too weak to answer');
    },
  'opening the app asks the website itself, and a page that breaks off on the way is not shown':
    async () => {
      // The first part of the page comes, then the connection drops.
      const cut = async () =>
        new Response(
          new ReadableStream({
            start: c => c.enqueue(new Uint8Array(9)),
            pull: c => c.error(new Error('connection lost')),
          }),
        );
      const h = await installed(cut);
      eq(await h.open(), 'kept', 'the connection dropped partway');
      eq(h.asked[0], [SITE, 'no-cache'], 'never the copy the browser may keep for 10 minutes');
    },
  'a new page whose 3D art does not come is not shown either': async () => {
    const page = async () => new Response("<script>SKYHOLD_ART = 'art.new.js'</script> new");
    for (const [why, art] of Object.entries({ 'breaks off': NONE, 'is missing': DOWN })) {
      const h = await installed(async url => (String(url) === SITE ? page() : art()));
      eq(await h.open(), 'kept', `the art ${why}`);
      ok(
        h.asked.some(([u]) => u === SITE + 'art.new.js'),
        'the art was asked for',
      );
    }
  },
  'with no copy kept, a slow start waits for the website': async () => {
    let answer;
    const h = helper(() => new Promise(r => (answer = r)));
    const page = h.open();
    h.late();
    await new Promise(r => setTimeout(r, 10));
    answer(await DOWN());
    eq(await page, 'sorry', 'what the website said');
  },
};
