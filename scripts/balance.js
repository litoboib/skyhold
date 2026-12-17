// Balance sweep: plays dungeon levels headless many times with a standard party and reports
// wins, deaths, time and how much of the level was cleared.
// Usage: npm run balance                    levels 1, 2, 3 and 5 at 1★ and 2★, 20 runs each
//        npm run balance -- 40 1:1 3:2 5:3   40 runs each of level:star cases
const { open, closeBrowser } = require('../tests/lib');

const args = process.argv.slice(2),
  n = +(args.find(a => /^\d+$/.test(a)) || 20),
  cases = args.filter(a => a.includes(':')).map(a => a.split(':').map(Number));
if (!cases.length) cases.push([1, 1], [1, 2], [2, 2], [3, 2], [5, 2]);

(async () => {
  const page = await open();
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
          ];
          S.bench = [];
          S.unlocked = L;
          S.started = true;
          busy = false;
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
          R = null;
          busy = false;
          return res;
        },
        [L, star],
      );
      if (r[0]) wins++;
      deaths += r[1];
      secs += r[2];
      cleared += r[3];
    }
    console.log(
      `Level ${L}, ${star}★: wins ${wins}/${n}, deaths ${(deaths / n).toFixed(1)} per run, ${Math.round(secs / n)}s, cleared ${Math.round((100 * cleared) / n)}%`,
    );
  }
  if (page.errors.length) console.log('errors:', page.errors.slice(0, 3));
  await closeBrowser();
})();
