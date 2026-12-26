// Balance report: plays dungeon levels headless many times with a standard party and reports
// wins, deaths, time and how much of the level was cleared. Two kinds of player lead it, one after
// the other (scripts/balanceplayer.js): the computer (nobody steers, nobody rests) at 1★, 2★ and
// 3★, and a person at 1★ with each class in turn as the third champion, both one who looks out for
// red circles and casts and one who does not.
// Usage: npm run balance                    level 1 (the goblin town), 60 battles for each row
//        npm run balance -- 20              a quick look: 20 battles a row (see the luck below)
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
//        npm run balance -- part=1/5        one share of five of the rows, for machines side by side
//                                           (GitHub; shared by how long their battles last)
//        npm run balance -- rules=1         by the rules alone, in plain Node with no browser: other
//                                           battles than the browser's, the same on average (what a
//                                           game in another engine is compared with)
//        npm run balance -- seed=other      other dice: what a change that deals the battles anew
//                                           would do to the numbers, and nothing else
// Only level 1 is checked for now (the owner's choice): deeper levels are not tuned yet.
//        npm run balance -- --save          180 battles a row, kept in scripts/balance.json
//        npm run balance -- --check         compares with scripts/balance.json (GitHub runs this)
// The dice are seeded, so the same game plays out the same way. But nearly every change to the
// game makes it throw its dice in another order, and that deals other battles: the numbers then
// move by luck alone. How much luck a row's wins carry (one standard deviation, in points, for a
// row that wins 65% of the time, as a careless player's do; rows near 100% carry far less):
//     20 battles: 11     60 battles: 6     180 battles: 3.6     400 battles: 2.4
// and the gap between two runs carries both: 20 against 20 is 15 points (so the old check, 20
// against 20 with a limit of 15, called out one such row in three for nothing); 60 against the
// 180 saved is 7. --check therefore warns (it does not fail) when a row moves by more than its
// limit AND by more than three times its luck (LUCK): for a 65% row at 60 against 180 that is 21
// points of wins, and about one such row in 400 is then called out for nothing. A true move of
// 15 points in such a row is caught only now and then: to judge a change, play several hundred
// of that row on the game before and after. Each row's line says how far luck alone may take it
// (the +/-: two standard deviations of that sample). After a deliberate balance change, run
// --save and commit scripts/balance.json.
const fs = require('fs'),
  os = require('os'),
  path = require('path');
const opt = k => (process.argv.find(a => a.startsWith(k + '=')) || '').slice(k.length + 1),
  GAME = path.resolve(opt('game') || path.join(__dirname, '..'));
const { open, closeBrowser } = require(path.join(GAME, 'tests/lib')),
  { openGame } = require(path.join(GAME, 'tests/rules/lib')),
  { person, party, battle } = require('./balanceplayer'),
  { KITS, dress } = require('./kits'),
  compare = require('./balancecheck');

const args = process.argv.slice(2),
  // Battles a row: what the check plays, and what is saved to compare with (three times that).
  CHECK = 60,
  SAVE = 180,
  n = +(args.find(a => /^\d+$/.test(a)) || (args.includes('--save') ? SAVE : CHECK)),
  FILE = path.join(__dirname, 'balance.json'),
  THIRD = ['Archer', 'Assassin', 'Brawler', 'Mage', 'Necromancer', 'enhancer', 'sabotager'],
  // How far a row may move before --check calls it out (secs: as a share of itself), if that is
  // also more than LUCK times what luck alone does to the gap between the two samples.
  MOVE = { wins: 0.15, deaths: 0.5, secs: 0.3 },
  LUCK = 3,
  // The dice: each page of battles has its own, named after this.
  SEED = opt('seed') || 'balance',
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
const RULES = !!opt('rules');
if (RULES && (args.includes('--save') || args.includes('--check')))
  throw new Error('rules=1 plays other battles than the saved ones: no --save or --check');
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
// Dealt by how long their battles last (as saved): the longest first, each to the share with the
// least so far that still has room. No share has more rows than an even split needs, as a machine
// plays four pages at once: four rows of three pages take it the same three rounds as three rows.
const saved = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {},
  long = row => saved[row]?.secs ?? 500,
  longest = [...rows].sort((a, b) => long(b) - long(a));
if (PARTS > 1) {
  const room = Math.ceil(rows.length / PARTS),
    shares = Array.from({ length: PARTS }, () => ({ sum: 0, rows: /** @type {string[]} */ ([]) }));
  for (const row of longest) {
    const least = shares
      .filter(s => s.rows.length < room)
      .reduce((a, b) => (b.sum < a.sum ? b : a));
    least.sum += long(row);
    least.rows.push(row);
  }
  rows = rows.filter(row => shares[PART - 1].rows.includes(row));
}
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
    page = await (RULES ? openGame : open)({ seed: SEED + (chunk || '') }),
    out = [];
  try {
    await page.evaluate(person);
    if (set) await page.evaluate(set => void (0, eval)(set), set);
    for (let i = 0; i < count; i++) {
      await page.evaluate(party, [L, star, ...third.split('+')]);
      if (kit) await page.evaluate(dress, kit);
      out.push(await page.evaluate(battle, [L, who]));
    }
    if (page.errors?.length) throw new Error(page.errors.slice(0, 3).join(' | '));
  } finally {
    const errors = await (RULES ? page.close() : page.done());
    if (RULES && errors.length) throw new Error(errors.slice(0, 3).join(' | '));
  }
  return out;
}

(async () => {
  /** @type {Record<string, any[][]>} */
  const got = Object.fromEntries(rows.map(r => [r, []])),
    // (The longest first, so that none is left playing by itself at the end.)
    queue = longest
      .filter(row => rows.includes(row))
      .flatMap(row =>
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
      mean = k => all.reduce((a, r) => a + r[k], 0) / all.length,
      // How much one battle differs from the next (the standard deviation).
      spread = k => {
        const m = mean(k);
        return Math.sqrt(
          all.reduce((a, r) => a + (r[k] - m) ** 2, 0) / Math.max(1, all.length - 1),
        );
      };
    out[row] = {
      n: all.length,
      wins: +mean('won').toFixed(3),
      deaths: +mean('deaths').toFixed(2),
      secs: Math.round(mean('secs')),
      cleared: +mean('cleared').toFixed(2),
      hurt: +mean('hurt').toFixed(1),
      deathsSpread: +spread('deaths').toFixed(2),
      secsSpread: Math.round(spread('secs')),
    };
    const w = out[row].wins,
      pm = Math.round(200 * Math.sqrt((w * (1 - w)) / n));
    console.log(
      `${named(row)}: wins ${all.filter(r => r.won).length}/${n} (+/-${pm} points by luck), deaths ${out[row].deaths} per run, ${out[row].secs}s, cleared ${Math.round(100 * out[row].cleared)}%, lost ${out[row].hurt} full health bars`,
    );
  }
  if (args.includes('--save')) {
    if (n < SAVE) console.log(`Saved from ${n} battles a row: ${SAVE} leave less to luck.`);
    fs.writeFileSync(FILE, JSON.stringify(out, null, 2) + '\n');
    console.log('Saved to scripts/balance.json');
  }
  if (args.includes('--check')) check(out);
})().catch(e => {
  console.error(e);
  process.exit(1);
});

// Compares with the saved results: a table for GitHub's run summary, and a warning per big move.
// What luck alone does to the gap between the saved number and the new one (one standard
// deviation): each sample's own, added as squares. (A row saved before the battles were counted
// was 20 battles; where the spread was not kept, the other sample's stands in.)
function luck(f, a, b) {
  const na = a.n || 20,
    nb = b.n || 20;
  if (f === 'wins') {
    const p = (a.wins * na + b.wins * nb) / (na + nb);
    return Math.sqrt(p * (1 - p) * (1 / na + 1 / nb));
  }
  const sa = a[f + 'Spread'] ?? b[f + 'Spread'] ?? 0,
    sb = b[f + 'Spread'] ?? sa;
  return Math.sqrt(sa ** 2 / na + sb ** 2 / nb);
}
function check(now) {
  const pct = x => Math.round(x * 100) + '%',
    limit = f => (a, b) =>
      Math.max(f === 'secs' ? MOVE.secs * a.secs : MOVE[f], LUCK * luck(f, a, b));
  compare({
    title: PARTS > 1 ? `Balance (${PART} of ${PARTS})` : 'Balance',
    file: FILE,
    save: 'npm run balance -- --save',
    now,
    named,
    move: { wins: limit('wins'), deaths: limit('deaths'), secs: limit('secs') },
    columns: [
      ['n', 'Battles', x => x || 20],
      ['wins', 'Wins', pct],
      ['deaths', 'Deaths per run', x => x],
      ['secs', 'Battle length', x => x + 's'],
      ['cleared', 'Cleared', pct],
    ],
  });
}
