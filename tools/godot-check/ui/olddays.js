// The old towns of tests/saves/, as today's game reads them, for real/days.gd (from=<file>):
//   node tools/godot-check/ui/olddays.js <folder>
const fs = require('fs'),
  path = require('path'),
  { withGame } = require('../../../tests/rules/lib'),
  DIR = path.join(__dirname, '../../../tests/saves'),
  to = process.argv[2];
(async () => {
  for (const f of fs.readdirSync(DIR)) {
    const raw = fs.readFileSync(path.join(DIR, f), 'utf8');
    await withGame(async game => {
      const s = await game.evaluate(raw => {
        localStorage.setItem('skyhold', raw);
        return JSON.stringify(load());
      }, raw);
      fs.writeFileSync(path.join(to, f), s);
    });
  }
  console.log(fs.readdirSync(to).length, 'old towns');
})();
