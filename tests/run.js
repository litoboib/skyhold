// Runs every tests/*.test.js (or only those whose names contain an argument) and reports.
// Usage: npm test            all tests
//        npm test -- gear 3d  only files with "gear" or "3d" in their name
// Each test file exports { name: async () => {...} } cases; a case fails by throwing.
const fs = require('fs');
const path = require('path');
const { closeBrowser } = require('./lib');

(async () => {
  const want = process.argv.slice(2);
  const files = fs
    .readdirSync(__dirname)
    .filter(f => f.endsWith('.test.js'))
    .filter(f => !want.length || want.some(w => f.includes(w)))
    .sort();
  let pass = 0,
    fail = 0;
  const t0 = Date.now();
  for (const f of files) {
    const cases = require(path.join(__dirname, f));
    for (const [name, fn] of Object.entries(cases)) {
      const t = Date.now();
      try {
        await fn();
        pass++;
        console.log(
          `  ✓ ${f.replace('.test.js', '')}: ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`,
        );
      } catch (e) {
        fail++;
        // The first line, or all of it for picture checks (their map of what changed).
        const msg = f === 'pictures.test.js' ? e.message : e.message.split('\n')[0];
        console.log(
          `  ✗ ${f.replace('.test.js', '')}: ${name}\n      ${msg.replace(/\n/g, '\n      ')}`,
        );
      }
    }
  }
  await closeBrowser();
  console.log(`\n${pass} passed, ${fail} failed in ${Math.round((Date.now() - t0) / 1000)}s`);
  process.exit(fail ? 1 : 0);
})();
