// Shared helpers for the rules tests: the game's data and rules (scripts/layers.js) run in plain
// Node, with no browser. A case reads like a browser one, so it can be moved between the two:
//
//   'grief fades by the hour': () =>
//     withGame({ seed: 'rules' }, async game => {
//       await game.found(1);
//       const r = await game.evaluate(() => { griefHour(); return S.champs[0].grief.h; });
//       eq(r, 23, 'hours of grief left');
//     }),
//
// Code given to evaluate() runs inside the game and uses its names (S, R, startDungeon(1), ...),
// but only those of the data and rules files: screens (UI, draw, document) are not there. It is
// sent as text, so it cannot see the test file's own variables: pass them as its one argument.
//
// With TEST_DIST=1 the same cases run in the browser on the built file (dist/skyhold.html), so
// the build that players get is held to them too.
const path = require('path'),
  { Worker } = require('worker_threads'),
  { ok, eq, Fail } = require('../assert'),
  coverage = require('../coverage');
const ROOT = path.resolve(__dirname, '../..');
// The most one evaluate() may take (ms): a rule that never ends fails its case.
const LIMIT = 120000;

// A new game's rules in a thread of their own (world.js): every game has its own dice, save and
// storage, as every browser page does. opts.seed makes its dice repeat; opts.init runs before
// the rules load; opts.storage is what the phone had kept (the app opened again).
async function openGame(opts = {}) {
  const worker = new Worker(path.join(__dirname, 'world.js'), {
    workerData: {
      seed: opts.seed === undefined ? undefined : String(opts.seed),
      init: opts.init && opts.init.toString(),
      storage: opts.storage,
      coverage: coverage.ON,
    },
    execArgv: ['--no-warnings'], // (Node says the js/ files are modules without being told so)
  });
  /** @type {null | { yes: Function, no: Function }} */
  let waiting = null,
    broken = null;
  const settle = (how, v) => {
    const w = waiting;
    waiting = null;
    if (w) w[how](v);
  };
  worker.on('message', m => (m.error ? settle('no', new Error(m.error)) : settle('yes', m.value)));
  worker.on('error', e => {
    broken = e;
    settle('no', e);
  });
  const ask = message =>
    new Promise((yes, no) => {
      if (broken) return no(broken);
      // One question at a time: a second would take the first one's answer.
      if (waiting) return no(new Fail('await the last evaluate() before the next'));
      const late = setTimeout(() => {
        broken = new Fail(`the rules did not finish in ${LIMIT / 1000}s`);
        worker.terminate();
        settle('no', broken);
      }, LIMIT);
      const done = f => v => {
        clearTimeout(late);
        f(v);
      };
      waiting = { yes: done(yes), no: done(no) };
      if (message) worker.postMessage(message);
    });
  await ask(null); // the rules have loaded and the game has started
  return {
    /** Runs fn(arg) inside the game and gives back its result. */
    evaluate: (fn, arg) => ask({ run: fn.toString(), arg }),
    /** Founds a town with a hero named Aria and their party, then summons n more champions. */
    found: (n = 4) => ask({ found: n }),
    /** Ends the game; gives back the errors it logged. */
    async close() {
      if (broken) return [];
      const { errors, ran } = await ask({ close: true });
      await worker.terminate();
      if (ran) coverage.add(ran);
      return errors;
    },
  };
}

// Opens a game, runs fn(game), checks it logged no errors, and ends it.
async function withGame(opts, fn) {
  if (typeof opts === 'function') [opts, fn] = [{}, opts];
  if (process.env.TEST_DIST) {
    const { withPage, newGame } = require('../lib');
    const { storage, init, ...rest } = opts;
    // (Only as the page first opens: a reload keeps what the game has saved since.)
    const plant = `if (!localStorage.length) for (const [k, v] of Object.entries(${JSON.stringify(storage || {})})) localStorage.setItem(k, v);`;
    // (Start-up code given as text is called here, as in Node; a page would only read it.)
    const call = init && `;(${init})();`;
    rest.init = storage ? plant + (call || '') : typeof init === 'string' ? call : init;
    return withPage(rest, page =>
      fn({
        // (Code given as text is a function here too, as in world.js; a page would only read it.)
        evaluate: (f, arg) =>
          typeof f === 'string'
            ? page.evaluate(`(${f})(${JSON.stringify(arg)})`)
            : page.evaluate(f, arg),
        found: n => newGame(page, n),
      }),
    );
  }
  const game = await openGame(opts);
  let errors = [];
  try {
    await fn(game);
  } finally {
    errors = await game.close();
  }
  ok(!errors.length, 'errors: ' + errors.slice(0, 3).join(' | '));
}

module.exports = { withGame, openGame, ok, eq, ROOT };
