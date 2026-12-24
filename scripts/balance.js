// Balance report: plays dungeon levels headless many times with a standard party and reports
// wins, deaths, time and how much of the level was cleared. Two kinds of player lead it, one after
// the other (scripts/balanceplayer.js): the computer (nobody steers, nobody rests) at 1★, 2★ and
// 3★, and a person at 1★ with each class in turn as the third champion, both one who looks out for
// red circles and casts and one who does not.
// Usage: npm run balance                    level 1 (the goblin town), 20 battles for each row
//        npm run balance -- 40 1:1 1:3      40 battles each of level:star rows
//        npm run balance -- 200 1:1:Mage:person    level:star:third champion:player
// Only level 1 is checked for now (the owner's choice): deeper levels are not tuned yet.
//        npm run balance -- --save          also keeps the results in scripts/balance.json
//        npm run balance -- --check         compares with scripts/balance.json (GitHub runs this)
// The dice are seeded, so the same game plays out the same way and a change in the numbers comes
// from a change in the game. 20 battles still leave a lot to luck (10 points either way): to judge
// a change, play several hundred. --check warns (it does not fail) when wins or deaths move a lot;
// after a deliberate balance change, run --save and commit scripts/balance.json.
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const { open, closeBrowser } = require('../tests/lib'),
  { party, battle } = require('./balanceplayer');

const args = process.argv.slice(2),
  n = +(args.find(a => /^\d+$/.test(a)) || 20),
  FILE = path.join(__dirname, 'balance.json'),
  THIRD = ['Archer', 'Assassin', 'Brawler', 'Mage', 'Necromancer', 'enhancer', 'sabotager'],
  // How far a row may move before --check calls it out.
  MOVE = { wins: 0.15, deaths: 0.5, secs: 0.3 },
  // Battles are played this many to a page, each page with its own dice, a few pages at once.
  CHUNK = 20,
  JOBS = Math.max(1, Math.min(4, +process.env.BALANCE_JOBS || os.availableParallelism()));
// A row's name is its case: 'level:star' (the computer, with an Assassin) or all four parts.
let rows = args.filter(a => a.includes(':'));
if (!rows.length)
  rows = [
    ...['1:1', '1:2', '1:3'],
    ...THIRD.flatMap(c => [`1:1:${c}:person`, `1:1:${c}:careless`]),
  ];
const parts = row => {
  const [L, star, third = 'Assassin', who = 'computer'] = row.split(':');
  return { L: +L, star: +star, third, who };
};
const named = row => {
  const { L, star, third, who } = parts(row);
  return `Level ${L}, ${star}★, ${third}, ${who}`;
};

async function play(row, chunk, count) {
  const { L, star, third, who } = parts(row),
    page = await open({ seed: 'balance' + (chunk || '') }),
    out = [];
  try {
    for (let i = 0; i < count; i++) {
      await page.evaluate(party, [L, star, third]);
      out.push(await page.evaluate(battle, [L, who]));
    }
    if (page.errors.length) throw new Error(page.errors.slice(0, 3).join(' | '));
  } finally {
    await page.done();
  }
  return out;
}

(async () => {
  /** @type {Record<string, any[][]>} */
  const got = Object.fromEntries(rows.map(r => [r, []])),
    queue = rows.flatMap(row =>
      Array.from({ length: Math.ceil(n / CHUNK) }, (_, i) => [
        row,
        i,
        Math.min(CHUNK, n - i * CHUNK),
      ]),
    ),
    work = async () => {
      for (let next; (next = queue.shift());) {
        const [row, chunk, count] = /** @type {[string, number, number]} */ (next);
        got[row][chunk] = await play(row, chunk, count);
      }
    };
  await Promise.all(Array.from({ length: JOBS }, work));
  await closeBrowser();
  const out = {};
  for (const row of rows) {
    const all = got[row].flat(),
      mean = k => all.reduce((a, r) => a + r[k], 0) / all.length;
    out[row] = {
      wins: +mean('won').toFixed(3),
      deaths: +mean('deaths').toFixed(2),
      secs: Math.round(mean('secs')),
      cleared: +mean('cleared').toFixed(2),
      hurt: +mean('hurt').toFixed(1),
    };
    console.log(
      `${named(row)}: wins ${all.filter(r => r.won).length}/${n}, deaths ${out[row].deaths} per run, ${out[row].secs}s, cleared ${Math.round(100 * out[row].cleared)}%, lost ${out[row].hurt} full health bars`,
    );
  }
  if (args.includes('--save')) {
    fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n');
    console.log('Saved to scripts/balance.json');
  }
  if (args.includes('--check')) check(out);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

// Compares with the saved results: a table for GitHub's run summary, and a warning per big move.
function check(now) {
  const was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {},
    pct = x => Math.round(x * 100) + '%',
    rows = [],
    moved = [];
  for (const k in now) {
    const a = was[k],
      b = now[k];
    const big =
      a &&
      (Math.abs(b.wins - a.wins) > MOVE.wins ||
        Math.abs(b.deaths - a.deaths) > MOVE.deaths ||
        Math.abs(b.secs - a.secs) > MOVE.secs * a.secs);
    if (big) moved.push(named(k));
    const cell = (f, fmt) => (a ? `${fmt(a[f])} → ${fmt(b[f])}` : fmt(b[f]));
    rows.push(
      `| ${big ? '⚠️ ' : ''}${named(k)} | ${cell('wins', pct)} | ${cell('deaths', x => x)} | ${cell('secs', x => x + 's')} | ${cell('cleared', pct)} |`,
    );
  }
  const md = [
    '### Balance',
    moved.length
      ? `Wins, deaths or battle length moved a lot on: ${moved.join('; ')}. If that was meant, run \`npm run balance -- --save\` and commit scripts/balance.json.`
      : 'No big moves since scripts/balance.json was saved.',
    '',
    '| Case | Wins | Deaths per run | Battle length | Cleared |',
    '| --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n');
  console.log('\n' + md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (moved.length) console.log(`::warning title=Balance moved::${moved.join('; ')}`);
}
