// Balance sweep: plays dungeon levels headless many times with a standard party and reports
// wins, deaths, time and how much of the level was cleared.
// Usage: npm run balance                    level 1 (the goblin town) at 1★, 2★ and 3★, 20 runs each
//        npm run balance -- 40 1:1 1:3       40 runs each of level:star cases
// Only level 1 is checked for now (the owner's choice): deeper levels are not tuned yet.
//        npm run balance -- --save           also keeps the results in scripts/balance.json
//        npm run balance -- --check          compares with scripts/balance.json (GitHub runs this)
// The dice are seeded, so the same game plays out the same way and a change in the numbers comes
// from a change in the game. --check warns (it does not fail) when wins or deaths move a lot;
// after a deliberate balance change, run --save and commit scripts/balance.json.
const fs = require('fs'),
  path = require('path');
const { open, closeBrowser } = require('../tests/lib');

const args = process.argv.slice(2),
  n = +(args.find(a => /^\d+$/.test(a)) || 20),
  cases = args.filter(a => a.includes(':')).map(a => a.split(':').map(Number)),
  FILE = path.join(__dirname, 'balance.json'),
  // How far a case may move before --check calls it out.
  MOVE = { wins: 0.15, deaths: 0.5, secs: 0.3 };
if (!cases.length) cases.push([1, 1], [1, 2], [1, 3]);

(async () => {
  const page = await open({ seed: 'balance' }),
    out = {};
  for (const [L, star] of cases) {
    let wins = 0,
      deaths = 0,
      secs = 0,
      cleared = 0;
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(
        ([L, star]) => {
          const mk = (role, cls, el) => {
            const c = { name: newName(), role, star, tier: 1, v: 1 };
            if (cls) c.cls = cls;
            if (el) c.el = el;
            addCls(c);
            ensureInv(c);
            setFloor(c, L - 1);
            c.rs = 60;
            c.hap = 60;
            return c;
          };
          S.champs = [
            mk('tank'),
            mk('healer'),
            mk('damage', 'Assassin'),
            mk('damage', 'Archer'),
            mk('damage', 'Mage', 'fire'),
          ].slice(0, PARTY_MAX);
          S.bench = [];
          S.unlocked = L;
          S.started = true;
          UI.busy = false;
          window.skyAuto = true;
          startDungeon(L);
          if (R.raf) cancelAnimationFrame(R.raf);
          let steps = 0;
          while (!R.over && steps < 36000) {
            raidStep(0.05);
            steps++;
          }
          const res = [
            !!R.won,
            R.units.filter(u => u.dead).length,
            steps * 0.05,
            R.killed / R.gobs.length,
          ];
          document.getElementById('raid').hidden = true;
          raidForget();
          UI.busy = false;
          return res;
        },
        [L, star],
      );
      if (r[0]) wins++;
      deaths += r[1];
      secs += r[2];
      cleared += r[3];
    }
    out[`${L}:${star}`] = {
      wins: wins / n,
      deaths: +(deaths / n).toFixed(2),
      secs: Math.round(secs / n),
      cleared: +(cleared / n).toFixed(2),
    };
    console.log(
      `Level ${L}, ${star}★: wins ${wins}/${n}, deaths ${(deaths / n).toFixed(1)} per run, ${Math.round(secs / n)}s, cleared ${Math.round((100 * cleared) / n)}%`,
    );
  }
  if (page.errors.length) console.log('errors:', page.errors.slice(0, 3));
  await closeBrowser();
  if (args.includes('--save')) {
    fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n');
    console.log('Saved to scripts/balance.json');
  }
  if (args.includes('--check')) check(out);
})();

// Compares with the saved results: a table for GitHub's run summary, and a warning per big move.
function check(now) {
  const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {},
    pct = x => Math.round(x * 100) + '%',
    rows = [],
    moved = [];
  for (const k in now) {
    const a = was[k],
      b = now[k],
      [L, star] = k.split(':');
    const big =
      a &&
      (Math.abs(b.wins - a.wins) > MOVE.wins ||
        Math.abs(b.deaths - a.deaths) > MOVE.deaths ||
        Math.abs(b.secs - a.secs) > MOVE.secs * a.secs);
    if (big) moved.push(`Level ${L} ${star}★`);
    const cell = (f, fmt) => (a ? `${fmt(a[f])} → ${fmt(b[f])}` : fmt(b[f]));
    rows.push(
      `| ${big ? '⚠️ ' : ''}Level ${L}, ${star}★ | ${cell('wins', pct)} | ${cell('deaths', x => x)} | ${cell('secs', x => x + 's')} | ${cell('cleared', pct)} |`,
    );
  }
  const md = [
    '### Balance',
    moved.length
      ? `Wins, deaths or battle length moved a lot on: ${moved.join(', ')}. If that was meant, run \`npm run balance -- --save\` and commit scripts/balance.json.`
      : 'No big moves since scripts/balance.json was saved.',
    '',
    '| Case | Wins | Deaths per run | Battle length | Cleared |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
  console.log('\n' + md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (moved.length) console.log(`::warning title=Balance moved::${moved.join(', ')}`);
}
