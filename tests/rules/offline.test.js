// The installed app's offline helper (scripts/sw.js), run here with a make-believe browser around
// it: what it keeps when it installs, and what it opens when the signal is good, bad or gone.
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const { eq, ROOT } = require('./lib');

const SITE = 'https://example.test/skyhold/';
// The helper with fetch answering as `net(request)` says, and waits that end at once.
function helper(net) {
  const kept = new Map(),
    on = {},
    asked = [],
    waits = [];
  const cache = {
    addAll: async rs => {
      for (const r of rs) {
        asked.push(r.cache || 'default');
        kept.set(String(r.url || r), 'kept');
      }
    },
    match: async u => kept.get(String(u)),
    put: async (u, r) => void kept.set(String(u), /art\./.test(u) ? r : 'kept'),
    keys: async () => [],
  };
  vm.runInNewContext(
    fs
      .readFileSync(path.join(ROOT, 'scripts/sw.js'), 'utf8')
      .replace('@@VERSION@@', 'v1')
      .replace('@@ART@@', 'art.v1.js')
      .replace('@@PACKS@@', '[]'),
    {
      self: {
        registration: { scope: SITE },
        addEventListener: (k, f) => (on[k] = f),
        skipWaiting: () => {},
        clients: { claim: () => {} },
      },
      caches: {
        open: async () => cache,
        match: async u => kept.get(String(u)),
        keys: async () => [],
      },
      fetch: net,
      setTimeout: (f, ms) => waits.push([f, ms]),
      URL,
      Request,
      Response: { error: () => 'error page' },
    },
  );
  const wait = e => new Promise(yes => on[e]({ waitUntil: p => yes(p) }));
  return {
    asked,
    waits,
    install: () => wait('install'),
    open: () =>
      new Promise(yes =>
        on.fetch({
          request: { method: 'GET', mode: 'navigate', url: SITE },
          respondWith: p => yes(p),
        }),
      ),
  };
}
// The page as the website sends it, naming its 3D art in its first line; and the website down.
const PAGE = "<head><script>window.SKYHOLD_ART = 'art.v1.js';</script>",
  GOOD = new Response(PAGE),
  DOWN = new Response('', { status: 503 }),
  never = new Promise(() => {});

module.exports = {
  'the offline copy comes from the website, never from what the browser still holds': async () => {
    /** @type {any[][]} */
    const got = [];
    const h = helper(async (...how) => (got.push(how), GOOD.clone()));
    await h.install();
    // ('no-cache': what the browser holds counts only if the website says it is still the one)
    eq([...new Set(h.asked)], ['no-cache'], 'how each file is asked for');
    eq(got.find(([u]) => u === SITE)?.[1]?.cache, 'no-cache', 'how the page is asked for');
  },
  'the app opens its kept copy when offline, on a weak signal or when the website is down':
    async () => {
      const opens = async (net, late) => {
        // (It was installed on a good day.)
        let site = async () => GOOD.clone();
        const h = helper(() => site());
        await h.install();
        site = net;
        const page = h.open();
        if (late) h.waits.forEach(([f]) => f());
        // A page still waiting after everything has had its turn would be a blank screen.
        return Promise.race([page, new Promise(r => setTimeout(r, 50, 'blank screen'))]);
      };
      const newest = GOOD.clone();
      eq((await opens(async () => newest)) === newest, true, 'a good signal: the newest version');
      eq(await opens(() => Promise.reject(new Error('offline'))), 'kept', 'offline');
      eq(await opens(async () => DOWN), 'kept', 'the website is down');
      eq(await opens(() => never, true), 'kept', 'a signal too weak to answer');
    },
  'opening the app asks the website itself, and a page that breaks off on the way is not shown':
    async () => {
      /** @type {any[]} */
      const asked = [];
      // The first part of the page comes, then the connection drops.
      const cut = () =>
        new Response(
          new ReadableStream({
            start: c => c.enqueue(new Uint8Array(9)),
            pull: c => c.error(new Error('connection lost')),
          }),
        );
      const h = helper(async (...how) => (asked.push(how), cut()));
      await h.install();
      eq(await h.open(), 'kept', 'the connection dropped partway');
      eq(asked[0][1]?.cache, 'no-cache', 'never the copy the browser may keep for 10 minutes');
    },
  'with no copy kept, a slow start waits for the website': async () => {
    let answer;
    const h = helper(() => new Promise(r => (answer = r)));
    const page = h.open();
    h.waits.forEach(([f]) => f());
    await new Promise(r => setTimeout(r, 10));
    answer(DOWN);
    eq(await page, DOWN, 'what the website said');
  },
};
