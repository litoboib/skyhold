// Coverage: which lines of js/*.js the tests ran. `npm run coverage` runs the tests with this
// on, prints each file's share of lines run, and writes coverage/index.html, where every file
// shows its lines in green (run) or red (never run by any test).
// Chromium reports, per page, the byte ranges of each script and how often they ran; a byte
// counts as run when the innermost range around it ran at least once. A line counts as run
// when its first non-space character did. Lines with no code (blank, comments) are not counted.
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ON = !!process.env.COVERAGE;
// file -> Uint8Array of bytes run, across every page of the run
const ran = new Map();

async function start(page) {
  if (!ON) return;
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  // The browser forgets what a page ran once it is left, so it is noted before a test reloads it.
  for (const leave of ['reload', 'goto']) {
    const go = page[leave].bind(page);
    page[leave] = async (...how) => {
      await stop(page);
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      return go(...how);
    };
  }
}
async function stop(page) {
  if (!ON) return;
  let entries;
  try {
    entries = await page.coverage.stopJSCoverage();
  } catch (e) {
    return; // the page was closed early
  }
  add(entries);
}
// Adds what one page, or one game run in Node (tests/rules/world.js), ran.
function add(entries) {
  for (const e of entries) {
    const m = e.url.match(/\/(js\/[\w.-]+\.js)$/);
    if (!m || m[1] === 'js/assets3d.js') continue;
    // (Node reports no source: it ran the file as it is.)
    const len = (e.source ?? fs.readFileSync(path.join(ROOT, m[1]), 'utf8')).length;
    let bytes = ran.get(m[1]);
    if (!bytes) ran.set(m[1], (bytes = new Uint8Array(len)));
    // Ranges come outermost first; inner ranges override the ones around them.
    const mark = new Int8Array(len).fill(-1);
    for (const f of e.functions)
      for (const r of f.ranges) mark.fill(r.count > 0 ? 1 : 0, r.startOffset, r.endOffset);
    for (let i = 0; i < len; i++) if (mark[i] === 1) bytes[i] = 1;
  }
}

// Per file: each line's state, 1 run, 0 not run, -1 no code.
function lines(file, bytes) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8'),
    out = [];
  let at = 0,
    inComment = false;
  for (const text of src.split('\n')) {
    const t = text.trim();
    let state = -1;
    if (inComment) {
      if (t.includes('*/')) inComment = false;
    } else if (t.startsWith('/*')) {
      inComment = !t.includes('*/');
    } else if (t && !t.startsWith('//') && !/^[\]})]+[,;)]*$/.test(t) && !/^import\b/.test(t)) {
      const first = at + text.indexOf(t[0]);
      state = bytes[first] ? 1 : 0;
    }
    out.push({ text, state });
    at += text.length + 1;
  }
  return out;
}

function report() {
  if (!ON || !ran.size) return;
  const rows = [];
  let html = '';
  for (const file of [...ran.keys()].sort()) {
    const ls = lines(file, ran.get(file)),
      code = ls.filter(l => l.state >= 0).length,
      run = ls.filter(l => l.state === 1).length;
    rows.push([file, run, code]);
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    html +=
      `<h2 id="${file}">${file}: ${pct(run, code)}</h2><pre>` +
      ls
        .map(
          (l, i) =>
            `<span class="${['', 'no', 'yes'][l.state + 1]}">${String(i + 1).padStart(5)}  ${esc(l.text)}</span>`,
        )
        .join('\n') +
      '</pre>';
  }
  const tot = rows.reduce((a, r) => [a[0] + r[1], a[1] + r[2]], [0, 0]);
  console.log('\nLines run by the tests:');
  for (const [f, r, c] of rows.sort((a, b) => a[1] / a[2] - b[1] / b[2]))
    console.log(`  ${pct(r, c).padStart(4)}  ${f} (${c - r} of ${c} lines never run)`);
  console.log(`  ${pct(tot[0], tot[1]).padStart(4)}  all files`);
  const dir = path.join(ROOT, 'coverage');
  fs.mkdirSync(dir, { recursive: true });
  const list = rows
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([f, r, c]) => `<li><a href="#${f}">${f}</a> ${pct(r, c)}</li>`)
    .join('');
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Skyhold test coverage</title><style>
body{font:14px system-ui;margin:20px}pre{font:12px ui-monospace,monospace;line-height:1.35}
.yes{background:#e3f6e3}.no{background:#fbe0e0}</style>
<h1>Lines run by the tests: ${pct(tot[0], tot[1])}</h1><ul>${list}</ul>${html}`,
  );
  console.log('Every line, run or not: coverage/index.html');
}
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 100) + '%';

module.exports = { start, stop, add, report, ON };
