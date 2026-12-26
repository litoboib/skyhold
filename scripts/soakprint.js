// Proof that a change to the code changed nothing in a long game: the soak (tests/soak.test.js) played
// so that it repeats to the last digit. The soak itself does not: its page's clock also runs on in real
// time, and the ids of things are the device's own dice. Here the clock stands still but for what the
// soak moves it, the ids and Math.random each have dice of their own, and the town is the flat map (it is
// quicker, and the 3D town only shows). Run it before and after, and compare:
//   node --no-warnings scripts/soakprint.js > before.txt        120 days, about three minutes
//   node --no-warnings scripts/soakprint.js 30 > before.txt     fewer days
//   node --no-warnings scripts/soakprint.js 120 save.json       keeps the save at the end too, to see
//                                                               where two games part
// Each day's line ends in a fingerprint of the whole save as that day's page was left. The same lines:
// the same game. If they differ, first run it twice on the old code: it must agree with itself.
// It sees what a day left behind, not each blow: a rule changed so little that no day ends otherwise
// goes unseen (health resting back 3% faster did, over 20 days). For the fight's own steps:
// scripts/balanceprint.js.
// SOAK_SEED=anything plays another game. (Only for changes that should change nothing: a new number in a
// table, or dice thrown in another order, deals another game.)
/* global S */
const fs = require('fs'),
  crypto = require('crypto'),
  lib = require('../tests/lib');
const [days = '120', file] = process.argv.slice(2);
if (!(+days > 0)) throw new Error('node scripts/soakprint.js [days] [file for the save]');
process.env.SOAK_DAYS = days;
process.env.SOAK_2D = '1';

const START = '2026-06-01T09:00:00Z';
// Runs in the page before the game loads. The ids have a row of dice apart from Math.random's: the
// screen's effects throw that one too, more or fewer times on a slower machine.
const dice = () => {
  const row = (/** @type {number} */ q) => () => (q = (q * 16807) % 2147483647) / 2147483647,
    ids = row(54321);
  Math.random = row(12345);
  crypto.getRandomValues = a => {
    for (let i = 0; i < a.length; i++) a[i] = ids() * 4294967296;
    return a;
  };
};
// The soak takes its page from lib.js: it is given one whose clock has stopped, and which started anew
// after that, so that nothing in it remembers how long the first start took.
const { withPage } = lib;
/** @type {any} */
let page;
lib.withPage = (/** @type {any} */ opts, /** @type {(p: any) => Promise<void>} */ play) =>
  withPage({ ...opts, init: dice }, async (/** @type {any} */ p) => {
    page = p;
    await p.clock.pauseAt(new Date(START));
    await p.evaluate(() => localStorage.clear());
    await p.reload();
    await lib.started(p);
    await play(p);
    const save = await p.evaluate(() => JSON.stringify(S, null, 1));
    if (file) fs.writeFileSync(file, save + '\n');
    say('the end ' + mark(save));
  });
const mark = (/** @type {string} */ s) =>
    crypto.createHash('sha256').update(s).digest('hex').slice(0, 16),
  say = console.log;

(async () => {
  const cases = Object.values(require('../tests/soak.test.js'));
  // (The soak says what each day brought; the save's fingerprint goes behind it.)
  /** @type {Promise<void>[]} */
  const lines = [];
  console.log = (/** @type {string} */ line) =>
    void lines.push(
      page
        .evaluate(() => JSON.stringify(S))
        .then((/** @type {string} */ s) => say(line.trim(), mark(s))),
    );
  for (const play of cases) await play();
  await Promise.all(lines);
  process.exit(0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
