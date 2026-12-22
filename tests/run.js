// Runs every tests/*.test.js (or only those whose names contain an argument) and reports.
// Usage: npm test            all tests
//        npm test -- gear 3d  only files with "gear" or "3d" in their name
// Each test file exports { name: async () => {...} } cases; a case fails by throwing.
// Several cases run at once, each in its own browser tab (every case opens its own fresh page,
// so no case may rely on another having run). TEST_JOBS=1 runs one at a time. Some files run
// alone at the end (see ALONE).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { closeBrowser } = require('./lib');

// app.test.js rebuilds dist/, which other tests may be loading; budget.test.js times things;
// pictures.test.js draws several full 3D scenes (Stonebridge, a dungeon, a room), and side by
// side on a machine drawing 3D without a graphics chip (GitHub's) they starved each other and
// the tests beside them for over 30 seconds.
const ALONE = ['app.test.js', 'budget.test.js', 'pictures.test.js'];
// Four at once on a machine with four or more cores. With fewer (GitHub's runners have two), the
// software 3D drawing leaves no room, timing checks fail at random, and little time is saved: one
// at a time there.
const JOBS = Math.max(1, +process.env.TEST_JOBS || (os.cpus().length >= 4 ? 4 : 1));

// Runs one case; returns its report line and whether it passed.
async function runCase(f, name, fn) {
  const t = Date.now(),
    short = f.replace('.test.js', '');
  try {
    await fn();
    return { ok: true, line: `  ✓ ${short}: ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)` };
  } catch (e) {
    // The first line, or all of it for picture checks (their map of what changed).
    const msg = f === 'pictures.test.js' ? e.message : String(e.message).split('\n')[0];
    return { ok: false, line: `  ✗ ${short}: ${name}\n      ${msg.replace(/\n/g, '\n      ')}` };
  }
}
const casesOf = f =>
  Object.entries(require(path.join(__dirname, f))).map(([name, fn]) => ({ f, name, fn }));

(async () => {
  const want = process.argv.slice(2);
  // An exact request must fail closed if the file or case is renamed.
  if (want[0] === '--exact') {
    const [, file, name] = want;
    if (want.length !== 3 || !/^[-\w]+\.test\.js$/.test(file))
      throw new Error('Expected --exact file.test.js "case name"');
    const selected = casesOf(file).find(c => c.name === name);
    if (!selected) throw new Error('No matching test in ' + file);
    const result = await runCase(file, name, selected.fn);
    console.log(result.line);
    await closeBrowser();
    process.exitCode = result.ok ? 0 : 1;
    return;
  }
  const files = fs
    .readdirSync(__dirname)
    .filter(f => f.endsWith('.test.js'))
    .filter(f => !want.length || want.some(w => f.includes(w)))
    .sort();
  const shared = files.filter(f => !ALONE.includes(f)),
    alone = files.filter(f => ALONE.includes(f));
  let pass = 0,
    fail = 0;
  const t0 = Date.now(),
    run = async c => {
      const r = await runCase(c.f, c.name, c.fn);
      console.log(r.line);
      if (r.ok) pass++;
      else fail++;
    };
  const queue = shared.flatMap(casesOf);
  await Promise.all(
    Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
      while (queue.length) await run(queue.shift());
    }),
  );
  for (const c of alone.flatMap(casesOf)) await run(c);
  await closeBrowser();
  require('./coverage').report();
  console.log(`\n${pass} passed, ${fail} failed in ${Math.round((Date.now() - t0) / 1000)}s`);
  process.exit(fail ? 1 : 0);
})();
