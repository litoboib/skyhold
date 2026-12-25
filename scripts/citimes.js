// How long each case took on GitHub's machines, read from the logs of finished Check runs and kept in
// tests/timesci.json: tests/times.js shares the cases out over GitHub's machines by these, as a case
// that draws in 3D takes far longer there than on a computer with a graphics chip.
//   node scripts/citimes.js <owner/repo> <run id> [<run id> ...]     (needs the gh command)
// Several runs: the average of each case. A case in none of them keeps its place by tests/times.json.
const fs = require('fs'),
  path = require('path'),
  { execFileSync } = require('child_process');
const TESTS = path.join(__dirname, '../tests'),
  [repo, ...runs] = process.argv.slice(2);
if (!repo || !runs.length)
  throw new Error('Expected: node scripts/citimes.js owner/repo runId ...');
const gh = (...args) =>
  execFileSync('gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });

// Every case as a log names it ("battle: its name"), with the key tests/times.js knows it by.
const known = new Map();
for (const dir of ['rules/', ''])
  for (const f of fs.readdirSync(path.join(TESTS, dir)).filter(f => f.endsWith('.test.js')))
    for (const name of Object.keys(require(path.join(TESTS, dir, f))))
      known.set(`${dir}${f.replace('.test.js', '')}: ${name}`, `${dir}${f}: ${name}`);

const sums = { source: {}, built: {} };
for (const run of runs) {
  const jobs = JSON.parse(gh(`repos/${repo}/actions/runs/${run}/jobs?per_page=100`)).jobs;
  for (const job of jobs) {
    const kind = job.name.split(' ')[0];
    if (!sums[kind] || job.conclusion !== 'success') continue;
    for (const line of gh(`repos/${repo}/actions/jobs/${job.id}/logs`).split('\n')) {
      const m = line.match(/✓ (.+) \(([\d.]+)s\)\s*$/),
        key = m && known.get(m[1]);
      if (!key) continue;
      const sum = (sums[kind][key] ||= [0, 0]);
      sum[0] += +m[2];
      sum[1]++;
    }
  }
}
const out = {};
for (const kind of Object.keys(sums)) {
  out[kind] = {};
  for (const key of Object.keys(sums[kind]).sort()) {
    const [s, n] = sums[kind][key];
    out[kind][key] = Math.round((s / n) * 10) / 10;
  }
  console.log(`${kind}: ${Object.keys(out[kind]).length} of ${known.size} cases`);
}
fs.writeFileSync(path.join(TESTS, 'timesci.json'), JSON.stringify(out, null, 2) + '\n');
