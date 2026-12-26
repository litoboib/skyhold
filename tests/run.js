// Runs the tests and reports. There are two kinds:
//   tests/rules/*.test.js  the game's rules alone, in plain Node (tests/rules/lib.js): seconds
//   tests/*.test.js        the game on its page, in a browser (tests/lib.js): minutes
// Usage: npm test                       all tests, the rules first
//        npm test -- gear 3d            only files with "gear" or "3d" in their name, of both kinds
//        npm run test:rules             only the rules (npm run test:rules -- gear: some of them)
//        npm run test:pages             only the browser's (the rules have run by themselves)
//        npm run test:dist              all of them on the built file, the rules in the browser too
//        npm run test:dist -- --rules   (or --pages) one kind alone on the built file
// Each test file exports { name: async () => {...} } cases; a case fails by throwing.
// Several cases run at once, each in its own browser or its own Node thread (every case opens
// a game of its own, so no case may rely on another having run). TEST_JOBS=1 runs one at a time.
// Some files run alone at the end (see ALONE).
// TEST_PART=2/8 runs the second of eight parts, for GitHub's machines side by side (check.yml):
// the cases are shared out by how long each takes (tests/times.js), and the parts together are
// always every case, each once. There the two kinds have machines of their own (--rules, --pages):
// a rules case beside cases that draw in 3D took ten times as long on the built file.
const fs = require('fs');
const os = require('os');
const path = require('path');
const times = require('./times'),
  quality = require('./quality');

// app.test.js rebuilds dist/, which other tests may be loading; budget.test.js times things;
// pictures.test.js draws several full 3D scenes (Stonebridge, a dungeon, a room), and side by
// side on a machine drawing 3D without a graphics chip (GitHub's) they starved each other and
// the tests beside them for over 30 seconds (when all cases still shared one browser).
const ALONE = ['app.test.js', 'budget.test.js', 'pictures.test.js'];
// Of those, the cases that time nothing: they count what is drawn or kept, or wait for an answer
// however long it takes, so they run last, two at once, each in a browser of its own. (A case not
// listed, or renamed, runs alone. dist/ is built before them: buildOnce in tests/lib.js.)
const COUNTS = [
    'a battle sends the graphics chip little, and the next one keeps its shaders',
    'a battle builds its shaders as it opens, and the fallen cost no more work',
    'the town does not pack its pictures while a battle is on, and goes on after it',
    'a 3D view of any size is sized once, not for every picture',
    'the town keeps its pictures small in the graphics memory',
    'a packed picture looks as it did, and a chip that cannot read one keeps the original',
  ],
  ART = [
    '3D art that did not come on the start screen is asked for again as the town opens',
    '3D art a returning player could not get is asked for again, quietly',
  ];
const PAIRS = {
    'pictures.test.js': () => true,
    'budget.test.js': n => n.endsWith(' draws in few calls') || COUNTS.includes(n),
    'app.test.js': n => ART.includes(n),
  },
  paired = c => !!PAIRS[c.f]?.(c.name);
// Four at once on a machine with four or more cores (GitHub's have four since the repository is
// public), each in a browser of its own (tests/lib.js). With fewer, the software 3D drawing leaves
// no room, timing checks fail at random, and little time is saved: one at a time there.
const JOBS = Math.max(1, +process.env.TEST_JOBS || (os.availableParallelism() >= 4 ? 4 : 1)),
  // The rules draw nothing: as many at once as there are cores.
  RULES_JOBS = Math.max(1, +process.env.TEST_JOBS || os.availableParallelism());
// Whether a file's cases need no browser (its name here starts with its folder: 'rules/gear.test.js').
const inNode = f => f.startsWith('rules/') && !process.env.TEST_DIST;

// Runs one case; returns its report line and whether it passed.
async function runCase(f, name, fn) {
  const t = Date.now(),
    short = f.replace('.test.js', '');
  try {
    await quality.during(f, fn);
    const ms = Date.now() - t;
    return { ok: true, ms, line: `  ✓ ${short}: ${name} (${(ms / 1000).toFixed(1)}s)` };
  } catch (e) {
    // The first line, or all of it for picture checks (their map of what changed).
    // And the line of the test it came from: "Timeout exceeded" alone does not say what never came.
    // For a wait or a tap that ran out of time, also the browser's own account of it (what it
    // waited for, what was in the way), without its repeats.
    const lines = String(e.message)
        .replace(/\x1b\[\d+m/g, '')
        .split('\n'),
      log = /Timeout \d+ms exceeded/.test(lines[0])
        ? [...new Set(lines.slice(1).filter(l => l.trim()))].slice(0, 14)
        : [],
      msg = f === 'pictures.test.js' ? e.message : [lines[0], ...log].join('\n'),
      at = String(e.stack).match(/[\w.]+\.test\.js:\d+/)?.[0];
    return {
      ok: false,
      line: `  ✗ ${short}: ${name}\n      ${msg.replace(/\n/g, '\n      ')}${at ? ` (${at})` : ''}`,
    };
  }
}
const casesOf = f =>
  Object.entries(require(path.join(__dirname, f))).map(([name, fn]) => ({ f, name, fn }));
const testsIn = dir =>
  fs
    .readdirSync(path.join(__dirname, dir))
    .filter(f => f.endsWith('.test.js'))
    .sort()
    .map(f => dir + f);
// Runs cases from the queue, up to `jobs` at a time.
const runAll = (queue, jobs, run) =>
  Promise.all(
    Array.from({ length: Math.min(jobs, queue.length) }, async () => {
      while (queue.length) await run(queue.shift());
    }),
  );
const [PART, PARTS] = (process.env.TEST_PART || '1/1').split('/').map(Number);
if (!(PARTS >= 1 && PART >= 1 && PART <= PARTS && PART % 1 === 0 && PARTS % 1 === 0))
  throw new Error('Expected TEST_PART like 2/7, not ' + process.env.TEST_PART);
const since = t0 => Math.round((Date.now() - t0) / 100) / 10;

(async () => {
  let want = process.argv.slice(2);
  const rulesOnly = want[0] === '--rules',
    pagesOnly = want[0] === '--pages';
  if (rulesOnly || pagesOnly) want = want.slice(1);
  // An exact request must fail closed if the file or case is renamed.
  if (want[0] === '--exact') {
    const [, file, name] = want;
    if (want.length !== 3 || !/^[-\w]+\.test\.js$/.test(file))
      throw new Error('Expected --exact file.test.js "case name"');
    const files = [...(pagesOnly ? [] : ['rules/' + file]), ...(rulesOnly ? [] : [file])].filter(
      f => fs.existsSync(path.join(__dirname, f)),
    );
    const selected = files.flatMap(casesOf).find(c => c.name === name);
    if (!selected) throw new Error('No matching test in ' + file);
    const result = await runCase(selected.f, name, selected.fn);
    console.log(result.line);
    if (!inNode(selected.f)) await require('./lib').closeBrowser();
    process.exitCode = result.ok ? 0 : 1;
    return;
  }
  // An option in the wrong place would be taken for part of a file's name.
  const odd = want.find(w => w.startsWith('--'));
  if (odd) throw new Error('Did not expect ' + odd + ' here');
  const files = [...(pagesOnly ? [] : testsIn('rules/')), ...(rulesOnly ? [] : testsIn(''))].filter(
    f => !want.length || want.some(w => path.basename(f).includes(w)),
  );
  // A name that fits no file is a slip: running nothing must not look like passing.
  if (!files.length) throw new Error('No test file has ' + want.join(' or ') + ' in its name');
  const node = files.filter(inNode),
    paged = files.filter(f => !inNode(f)),
    all = files.flatMap(casesOf),
    secs = times.expected(PARTS > 1),
    // A case that runs alone keeps the whole machine busy, the time of JOBS cases (a pair, half).
    cost = c => secs(c) * (!ALONE.includes(c.f) ? 1 : paired(c) ? JOBS / 2 : JOBS),
    mine = PARTS > 1 ? times.share(all, PARTS, cost)[PART - 1] : all,
    // The longest first, so that none is left running by itself at the end.
    dealt = times.longestFirst(mine, secs),
    alone = dealt.filter(c => ALONE.includes(c.f)),
    shared = dealt.filter(c => !inNode(c.f) && !ALONE.includes(c.f));
  let pass = 0,
    fail = 0;
  const took = [],
    t0 = Date.now(),
    run = async c => {
      const r = await runCase(c.f, c.name, c.fn);
      console.log(r.line);
      if (!r.ok) return void fail++;
      pass++;
      took.push([c, r.ms]);
    };
  if (node.length) {
    await runAll(
      dealt.filter(c => inNode(c.f)),
      RULES_JOBS,
      run,
    );
    if (paged.length) console.log(`  ${pass + fail} rules cases in ${since(t0)}s; now the browser`);
  }
  if (paged.length) {
    await runAll(shared, JOBS, run);
    for (const c of alone.filter(c => !paired(c))) await run(c);
    const pairs = alone.filter(paired);
    if (pairs.some(c => c.f === 'app.test.js')) require('./lib').buildOnce();
    await runAll(pairs, Math.min(2, JOBS), run);
    await require('./lib').closeBrowser();
  }
  require('./coverage').report();
  times.keep(took, !fail && pass === all.length && !want.length && !rulesOnly && !pagesOnly);
  console.log(`\n${pass} passed, ${fail} failed in ${Math.round((Date.now() - t0) / 1000)}s`);
  process.exit(fail ? 1 : 0);
})();
