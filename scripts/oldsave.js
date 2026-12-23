// Makes a real save with an older version of the game, for tests/saves/ (saves.test.js checks
// that every save there still loads). Add one whenever you add a step to SAVE_STEPS (js/core.js):
// a save from the commit before your change.
//   node scripts/oldsave.js <commit> [<commit> ...]
// For each commit: checks it out in a temporary folder, opens that version of the game, founds
// a town with a hero named Aria, summons five champions, and writes the save to
// tests/saves/<date>-<commit>.json. Needs Playwright (as the tests do) and python3.
const { execSync, spawn } = require('child_process'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

async function saveFrom(browser, commit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyhold-old-'));
  execSync(`git -C "${root}" worktree add --detach "${dir}" ${commit}`, { stdio: 'ignore' });
  const port = 9900 + Math.floor(Math.random() * 90),
    server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
      cwd: dir,
      stdio: 'ignore',
    });
  const ctx = await browser.newContext({ viewport: { width: 400, height: 820 } });
  try {
    await new Promise(r => setTimeout(r, 700));
    const page = await ctx.newPage(),
      errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${port}/index.html`);
    await page.waitForTimeout(800);
    // Older versions had no hero step: whatever this version asks for, answer it.
    await page.click('text=Town', { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(300);
    if (await page.locator('#hname').count()) {
      await page.fill('#hname', 'Aria');
      await page.click('[data-h="go"]').catch(() => {});
      await page.waitForTimeout(300);
    }
    const raw = await page.evaluate(() => {
      if ('gold' in S.res) S.res.gold = 5000;
      S.res.wood = 300;
      S.res.stone = 300;
      for (let i = 0; i < 5; i++) summonOne();
      save();
      return localStorage.getItem('skyhold');
    });
    if (errors.length) throw new Error('that version logged errors: ' + errors.join(' | '));
    const date = execSync(`git -C "${root}" log -1 --format=%ad --date=short ${commit}`)
        .toString()
        .trim(),
      short = execSync(`git -C "${root}" rev-parse --short ${commit}`).toString().trim(),
      out = path.join(root, 'tests', 'saves', `${date}-${short}.json`);
    fs.writeFileSync(out, JSON.stringify(JSON.parse(raw)));
    console.log('Wrote ' + path.relative(root, out));
  } finally {
    await ctx.close();
    server.kill();
    execSync(`git -C "${root}" worktree remove --force "${dir}"`, { stdio: 'ignore' });
  }
}

(async () => {
  const commits = process.argv.slice(2);
  if (!commits.length) {
    console.error('Usage: node scripts/oldsave.js <commit> [<commit> ...]');
    process.exit(1);
  }
  const browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    for (const c of commits) await saveFrom(browser, c);
  } finally {
    await browser.close();
  }
})();
