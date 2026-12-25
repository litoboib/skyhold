// How long each case takes (seconds), so a run can start its longest cases first (none is then left
// running alone at the end) and GitHub's machines get equal shares. Times only choose the order
// and the shares, never whether a case runs: a wrong or missing one costs a little time, no more.
//   tests/times.json   kept with the project: the shares go by it alone, as every machine must
//                      work out the same ones. `npm run times` measures it anew.
//   tests/timesci.json   what each case took on GitHub's machines, from source and on the built file
//                      (`node scripts/citimes.js`): where it has a case, the shares go by that.
//   node_modules/.cache/skyhold-times.json   this computer's own last times, kept by every run.
const fs = require('fs'),
  path = require('path');
const KEPT = path.join(__dirname, 'times.json'),
  CI = path.join(__dirname, 'timesci.json'),
  OWN = path.join(__dirname, '../node_modules/.cache/skyhold-times.json');
// A case never timed: taken for a long one, so it starts early.
const NEW = 10;
// What a rules case takes longer on the built file, where it opens a page (TEST_DIST).
const PAGE = 2;

function read(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {}; // none kept yet
  }
}
function write(file, times) {
  const sorted = Object.fromEntries(Object.entries(times).sort(([a], [b]) => (a < b ? -1 : 1)));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(sorted, null, 2) + '\n');
}
const key = c => c.f + ': ' + c.name;

/** What each case should take. shared: by the project's own record alone. */
function expected(shared) {
  const times = shared ? read(KEPT) : { ...read(KEPT), ...read(OWN) },
    here = c =>
      (times[key(c)] ?? NEW) + (process.env.TEST_DIST && c.f.startsWith('rules/') ? PAGE : 0);
  if (!shared) return here;
  // On GitHub: what the case took there. One not yet timed there goes by this project's record, as
  // many times longer as the others are.
  const there = read(CI)[process.env.TEST_DIST ? 'built' : 'source'] || {},
    both = Object.keys(there).filter(k => times[k] > 0),
    sum = from => both.reduce((s, k) => s + from[k], 0),
    slower = both.length ? sum(there) / sum(times) : 1;
  return c => there[key(c)] ?? here(c) * slower;
}

/** The longest first. */
const longestFirst = (cases, secs) => [...cases].sort((a, b) => secs(b) - secs(a));

/**
 * Shares cases out over `parts` machines so all finish at about the same time: the longest first,
 * each to the machine with the least to do so far. Every case goes to exactly one.
 */
function share(cases, parts, cost) {
  const out = Array.from({ length: parts }, () => ({ sum: 0, cases: [] }));
  for (const c of longestFirst(cases, cost)) {
    const least = out.reduce((a, b) => (b.sum < a.sum ? b : a));
    least.sum += cost(c);
    least.cases.push(c);
  }
  return out.map(o => o.cases);
}

/** Keeps a run's times: for this computer, or (SAVE_TIMES=1, a full run) for the project. */
function keep(took, all) {
  const times = Object.fromEntries(took.map(([c, ms]) => [key(c), Math.round(ms / 100) / 10]));
  // Runs that make every case slower say nothing about the next ordinary one.
  if (process.env.TEST_DIST || process.env.TEST_SLOW || process.env.COVERAGE) return;
  write(OWN, { ...read(OWN), ...times });
  if (all && process.env.SAVE_TIMES) write(KEPT, times);
}

module.exports = { expected, longestFirst, share, keep };
