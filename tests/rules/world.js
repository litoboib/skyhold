// One game's rules in a thread of its own, with no page (opened by tests/rules/lib.js). It gives
// js/platform.js what it asks a device for (storage, the tests' switches), loads the data and
// rules files, starts a new game as js/main.js does, then runs what the test sends.
const { parentPort, workerData } = require('worker_threads'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  steadySort = require('./sort'),
  layers = require('../../scripts/layers.js');
const JS = path.resolve(__dirname, '../../js');
const answer = value => parentPort.postMessage({ value }),
  asFunction = src => (0, eval)('(' + src + ')');

// Errors the game logs fail the case, as they do in a browser test.
const errors = [];
console.error = (...a) => errors.push(a.join(' '));

// ---------- the device (js/platform.js) ----------
const kept = new Map(Object.entries(workerData.storage || {}));
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: k => (kept.has(k) ? kept.get(k) : null),
    setItem: (k, v) => void kept.set(k, String(v)),
    removeItem: k => void kept.delete(k),
  },
});
globalThis.window = globalThis;
// The second place for death notes (the page has a database for it).
const lines = new Map();
const secondPlace = {
  lines: async () => [...lines.values()],
  set: async (k, line) => !!lines.set(k, line),
  remove: async k => lines.delete(k),
};
if (workerData.seed !== undefined) window.SKYHOLD_SEED = workerData.seed;
steadySort();

// ---------- the game ----------
// Every name the data and rules files export, reachable as on the page (js/game.js).
async function loadRules() {
  for (const f of [...layers.platform, ...layers.data, ...layers.rules]) {
    const m = await import(pathToFileURL(path.join(JS, f)).href);
    for (const k of Object.keys(m))
      if (!(k in globalThis))
        Object.defineProperty(globalThis, k, { get: () => m[k], configurable: true });
  }
}
// What the page sets right in the save each time it draws (draw() in js/ui.js).
function tidy() {
  relFix();
  lodgeFix();
  hpFix();
  defFix();
  jobFix();
  calcB();
}
// A new game, started as js/main.js starts one: the same rules in the same order, without the
// screens and the repairs of old saves. (tests/node.test.js checks that the page and this arrive
// at the same save, so a change to the startup there shows if it is missing here.)
async function start() {
  setS(load() || fresh());
  buryLeft();
  S.started = S.started || S.champs.length > 0;
  S.seen = S.seen || {};
  S.firstDone = S.firstDone || [];
  checkBreak();
  lodgeFix();
  hpFix();
  defFix();
  jobFix();
  hapTick();
  expTick();
  climbFix();
  tidy();
  recoverMist();
  finishLoad();
  await buryLater();
  maybeDefend();
}
// The app closed and opened again, on what it had saved.
globalThis.reopen = () => {
  raidForget();
  RUN.busy = false;
  return start();
};
// Founds a town the way js/hero.js does with everything left as offered but the name (as
// newGame() in tests/lib.js), then summons n more champions.
function found(n) {
  pick(SYL1) + pick(SYL2); // the name it offers
  const crest = pick(HERO.crests),
    col = pick(HERO.colors);
  const hero = { name: 'Aria', role: 'tank', star: HERO.star, tier: HERO.tier, v: 1, fl: 0, lv: 1 };
  Object.assign(hero, { hero: true, crest, col, pers: 'Brave' });
  addCls(hero);
  S.used.push(hero.name);
  S.walker = S.heroName = hero.name;
  S.heroAsked = true;
  summon(hero);
  S.res.gold = 9999;
  for (let i = 0; i < n; i++) summonOne();
}

// ---------- coverage (npm run coverage) ----------
let inspector = null;
const inspect = (method, params) =>
  new Promise((yes, no) => inspector.post(method, params, (e, r) => (e ? no(e) : yes(r))));
async function startCoverage() {
  inspector = new (require('inspector').Session)();
  inspector.connect();
  await inspect('Profiler.enable');
  await inspect('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
}

(async () => {
  if (workerData.coverage) await startCoverage();
  if (workerData.init) asFunction(workerData.init)();
  await loadRules();
  Object.assign(second, secondPlace);
  on('redraw', tidy);
  await start();
  parentPort.on('message', async m => {
    try {
      if (m.close) {
        const ran = inspector && (await inspect('Profiler.takePreciseCoverage')).result;
        answer({ errors, ran: ran && ran.filter(s => s.url.includes('/js/')) });
      } else if ('found' in m) answer(found(m.found));
      else answer(await asFunction(m.run)(m.arg));
    } catch (e) {
      parentPort.postMessage({ error: e instanceof Error ? `${e.name}: ${e.message}` : String(e) });
    }
  });
  answer(null);
})();
