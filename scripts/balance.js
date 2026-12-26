// Balance report: plays dungeon levels headless many times with a standard party and reports
// wins, deaths, time and how much of the level was cleared. Two kinds of player lead it, one after
// the other (scripts/balanceplayer.js): the computer (nobody steers, nobody rests) at 1★, 2★ and
// 3★, and a person at 1★ with each class in turn as the third champion, both one who looks out for
// red circles and casts and one who does not.
// Usage: npm run balance                    level 1 (the goblin town), 20 battles for each row
//        npm run balance -- 40 1:1 1:3      40 battles each of level:star rows
//        npm run balance -- 200 1:1:Mage:person    level:star:third champion:player
//        npm run balance -- 100 off=wind    one new piece of the fights turned back, for this run
//                                           only (OFF; several: off=wind,heals)
//        npm run balance -- 100 potions=1   every party carries five Regular healing potions
//        npm run balance -- 100 kit=full 1:1:Mage+Archer:person    a second fighter in the healer's
//                                           place, and all other healing together (scripts/kits.js)
//        npm run balance -- 100 lead=ranged the player leads the Archer, Mage or Necromancer
//        npm run balance -- 100 set='TANK_SKILLS.wind.pow = 0.015'   numbers changed for this run
//        npm run balance -- 100 game=<dir>  the game in another folder, led by today's players
//        npm run balance -- part=1/2        every second row, for two machines side by side (GitHub)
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
const opt = k => (process.argv.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1),
  GAME = path.resolve(opt('game') || path.join(__dirname, '..'));
const { open, closeBrowser } = require(path.join(GAME, 'tests/lib')),
  { person, party, battle } = require('./balanceplayer'),
  { KITS, dress } = require('./kits'),
  compare = require('./balancecheck');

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
// (docs/proposals/BALANCE_AFTER.md: which new piece moved the goblin town.)
const OFF = {
  // Nobody learns Second Wind.
  wind: `TANK_SKILLS.wind.star = 99`,
  // The class skills' newest amounts.
  amounts: `DPS_SKILLS.longshot.pow = 1.4; DPS_SKILLS.charge.pow = 1.3`,
  // The enhancers' and sabotagers' mana, as first planned.
  costs: `for (const k in SUPPORT_USE) SUPPORT_USE[k].mp += 10`,
  // The person's own answers to snares, shields and a chased healer. (Companions keep theirs.)
  tricks: `balanceOff = 'tricks'`,
  // The healers' spells as strong and as slow as before the class skills.
  heals: `HEAL_SKILLS.bloom.now = 0; HEAL_SKILLS.grace.cast = 2.5; HEAL_SKILLS.radiance.cast = 4;
    HEAL_SKILLS.chorus.pow = 0.8; HEAL_SKILLS.tide.pow = 0.45`,
};
const kit = opt('kit');
if (kit && !KITS.includes(kit)) throw new Error('kit= knows ' + KITS);
const set = [
  ...opt('off')
    .split(',')
    .filter(Boolean)
    .map(k => {
      if (!OFF[k]) throw new Error('off= knows ' + Object.keys(OFF));
      return OFF[k];
    }),
  opt('potions') ? 'balancePotions = 1' : '',
  opt('lead') ? 'balanceLead = 1' : '',
  opt('set'),
].join(';');
let rows = args.filter(a => /^\d+:\d/.test(a));
if (!rows.length)
  rows = [
    ...['1:1', '1:2', '1:3'],
    ...THIRD.flatMap(c => [`1:1:${c}:person`, `1:1:${c}:careless`]),
  ];
// part=2/3: the second of three shares of the rows. (A row's battles do not depend on the others.)
const [PART, PARTS] = (opt('part') || '1/1').split('/').map(Number);
if (!(PARTS >= 1 && PART >= 1 && PART <= PARTS && PART % 1 === 0 && PARTS % 1 === 0))
  throw new Error('Expected part=1/2, not ' + opt('part'));
if (PARTS > 1 && args.includes('--save')) throw new Error('--save needs every row: no part=');
// Dealt out and back (1 2 2 1 1 2 ...): a person's row and the careless one after it are a pair, and
// by turns alone one machine had every person's row, which play far longer.
rows = rows.filter((_, i) => {
  const at = i % PARTS;
  return (Math.floor(i / PARTS) % 2 ? PARTS - 1 - at : at) === PART - 1;
});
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
    await page.evaluate(person);
    if (set) await page.evaluate(set => void (0, eval)(set), set);
    for (let i = 0; i < count; i++) {
      await page.evaluate(party, [L, star, ...third.split('+')]);
      if (kit) await page.evaluate(dress, kit);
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
  const pct = x => Math.round(x * 100) + '%';
  compare({
    title: PARTS > 1 ? `Balance (${PART} of ${PARTS})` : 'Balance',
    file: FILE,
    save: 'npm run balance -- --save',
    now,
    named,
    move: MOVE,
    columns: [
      ['wins', 'Wins', pct],
      ['deaths', 'Deaths per run', x => x],
      ['secs', 'Battle length', x => x + 's'],
      ['cleared', 'Cleared', pct],
    ],
  });
}
