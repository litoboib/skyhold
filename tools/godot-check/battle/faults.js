// Do the checks notice a mistake? One small mistake at a time is put into a copy of Godot's rules, and the battles
// must part. GODOT=/path/to/godot node tools/godot-check/battle/faults.js
// (After a file:mistake or more, as it is put in there: only those.)
const fs = require('fs'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '../../..');
// [which battles, which of them (as in battles.js), file, what stands there, what is put in its place]
const FAULTS = [
  // A tank's three swings and the step of each (tankswings.gd).
  ['stick', 24, 'tankswings', 'F.R.t - b.at < T.pause', 'F.R.t - b.at < 0.5'],
  ['stick', 24, 'tankswings', '% T.swings.size()) if on', '% 2) if on'],
  ['stick', 24, 'tankswings', 'left = minf(table().step.far, F.rdist(u, to))', 'left = 5.0'],
  [
    'stick',
    24,
    'tankswings',
    'if d < TOUCH + RaidFight.wider(g) and d < F.rdist(u, g):',
    'if false:',
  ],
  ['stick', 24, 'tankswings', ' or not Dash.dash_free(u, to)', ''],
  ['stick', 24, 'freeshot', '\tTankSwings.step_on(u, dt)\n', ''],
  [
    'stick',
    24,
    'raidhits',
    'TankSwings.swing_of(u) if swung else TankSwings.next_swing(u)',
    'TankSwings.next_swing(u)',
  ],
  ['stick', 8, 'fightstand', 'F.rdist(g, p) < aggro + K.clear)', 'F.rdist(g, p) < aggro * 0.5)'],
  ['stick', 8, 'delve', '\t\t\tu.led = fighting\n', ''],
  ['stick', 8, 'delve', 'F.rdist(u, L) < Tables.RAID.stand.left', 'F.rdist(u, L) < 60'],
  ['stick', 24, 'delve', '\tif u.hunt:\n\t\treturn false\n', ''],
  ['stick', 24, 'delve', 'if (R.dest and not _besides(R.dest)) or u == R.lead', 'if u == R.lead'],
  ['town', 24, 'delve', '<= g.rng + HUNT and not _wakes(g)', '<= g.rng + HUNT'],
  ['stick', 24, 'raidmove', 'if o.stand > R.t and not o.dash:', 'if o.stand > R.t:'],
  ['town', 8, 'freeshot', 'const STAND := 0.35', 'const STAND := 0.36'],
  ['stick', 24, 'freeshot', '\t\tif asked:\n\t\t\tu.stand', '\t\tif true:\n\t\t\tu.stand'],
  ['town', 40, 'raidhits', 'Dice.rand() < kind.hoard.p', 'Dice.rand() < kind.hoard.p * 0.8'],
  ['stick', '60 first=60', 'stick', 'ambush or R.lead.dead or', 'ambush or'],
  ['town', 24, 'raid', 'mist != null or first else', 'mist != null else'],
  ['town', 40, 'raidhits', 'if g.called or (', 'if ('],
  ['town', 24, 'raidhits', 'got.size() < kind.get("pieces", 0.0)', 'got.size() < 1'],
  ['town', 40, 'raidhits', 'return Dice.rand() < l.p)', 'return Dice.rand() < l.p * 0.8)'],
  ['town', 40, 'raidresults', 'loot = R.gear.duplicate()', 'loot = []'],
  ['town', 16, 'raid', 'stars >= 2 else', 'stars >= 1 else'],
  ['town', 40, 'townwalls', '["drum", 75', '["drum", 45'],
  ['town', 16, 'warchief', 'r = 70.0', 'r = 72.0'],
  ['town', 16, 'warchief', 'n = 2, call', 'n = 3, call'],
  ['town', 16, 'warchief', 'haste = 1.3', 'haste = 1.25'],
  ['town', 16, 'fightkit', 'ahead_of(p, z) > -room', 'ahead_of(p, z) > 4 - room'],
  ['town', 16, 'troll', 'hurt = 1.5', 'hurt = 1.6'],
  ['town', 16, 'troll', 'wide = 24.0, room', 'wide = 26.0, room'],
  ['town', 16, 'troll', 'crystals = 0.5', 'crystals = 0.6'],
  ['town', 16, 'raidfight', 'const MINI_APART := 32.0', 'const MINI_APART := 31.0'],
  ['town', 8, 'raidfight', 'const PUSH := 0.05', 'const PUSH := 0.051'],
  ['trip', 8, 'trip', 'late.more -= 1', 'late.more = 0'],
  ['stick', 4, 'stick', 'const EVERY := 0.2', 'const EVERY := 0.3'],
  ['town', 8, 'dash', 'const WAIT := 4.0', 'const WAIT := 4.2'],
  ['town', 8, 'raidhits', 'g.hitT = 0.15', 'g.hitT = 0.16'],
  [
    'town',
    48,
    'raidhits',
    'if R.debuff.get("Wither", 0.0) > 0',
    'if R.debuff.get("Wither", 0.0) > 0.2',
  ],
  ['town', 16, 'raidskills', 'shove(g, u, W.push)', 'shove(g, u, W.push * 1.1)'],
  ['town', 24, 'freeshot', 'const SHOT_WIDE := 14.0', 'const SHOT_WIDE := 15.0'],
  ['defense', 40, 'defenses', '(0.5 if g.get("pat") else 1.0)', '(0.6 if g.get("pat") else 1.0)'],
  ['defense', 40, 'burial', 'if bond.v >= 30:', 'if bond.v > 40:'],
  ['street', 20, 'openingstreet', 'cap.warned = false', 'pass'],
  // (The two modes: whoever falls in a Normal town lives, hurt, for so many days, and shares in a win.)
  ['mist', 16, 'burial', 'else Mode.is_normal()', 'else false'],
  ['town', 120, 'burial', 'var soft := Mode.is_normal()', 'var soft := false'],
  ['town', 120, 'hurt', 'Mode.NORMAL.hurt * DAY)', 'Mode.NORMAL.hurt * DAY * 1.1)'],
  ['town', '40 first=33', 'afterbattle', '(w and Mode.NORMAL.credit) or not hurt', 'not hurt'],
  ['town', 120, 'mode', 'State.S.get("mode") == "normal"', 'State.S.get("mode") != "hardcore"'],
  ['mist', '3 most=5000', 'mistfoes', 'const EDGE := 20.0', 'const EDGE := 21.0'],
  ['mist', '1 first=5', 'mist', 'Tables.TRIP.hunger * dt', 'Tables.TRIP.hunger * 1.01 * dt'],
  ['mist', '1 first=53', 'findwait', 'if fight and m.get("ask"):', 'if false:'],
  // (No mana: what a champion does puts them in combat by itself, and rests go by health alone.)
  ['town', 24, 'fightkit', '\tu.calm = 0.0\n\tu.hcd[id] = row.cd', '\tu.hcd[id] = row.cd'],
  ['town', 24, 'raidheals', '\tu.calm = 0.0\n\tu.hcd[k.id] = k.cd', '\tu.hcd[k.id] = k.cd'],
  ['town', 120, 'raidskills', '\tu.calm = 0.0\n\tu.scd = K.cd', '\tu.scd = K.cd'],
  ['town', 24, 'raidrest', '(u.max * RAID.hpRest)\n', '(u.max * RAID.hpRest) * 1.1\n'],
  // A healer's paths (pathheals.gd, buds.gd, reddoctor.gd).
  ['town', 40, 'pathheals', 'return [] if GuardPath.ultimate_of(u.c) else ["chorus"]', 'return []'],
  ['town', 40, 'pathheals', 'm = minf(m, c.takes)', 'm = minf(m, c.takes * 0.9)'],
  ['town', 40, 'pathheals', 'u.hgcd = 0.5\n', 'u.hgcd = 0.6\n'],
  ['town', 40, 'buds', 'if u.growth < P.hits:', 'if u.growth < P.hits + 1:'],
  ['town', 40, 'buds', 'next = F.R.t + 1}', 'next = F.R.t + 1.1}'],
  ['town', 40, 'reddoctor', 'minf(lost / u.atk * part, most)', 'lost / u.atk * part'],
  ['town', 40, 'reddoctor', 'V.paid[u] = F.R.t + 1\n', 'V.paid[u] = F.R.t + 0.5\n'],
  ['town', 40, 'raidhits', 'RedDoctor.drew(u, minf(d, g.hp))', 'RedDoctor.drew(u, d)'],
  ['town', 40, 'pathspells', '<= K.arc / 2)', '<= K.arc)'],
  ['mist', 16, 'tripmind', 'if hp < M.rest:', 'if hp < M.rest * 0.9:'],
  ['mist', '3 most=5000', 'camping', '1.4 if m.region == "frost"', '1.41 if m.region == "frost"'],
];
const DIR = path.join(ROOT, 'dist/godot-check/faulty');
async function one([kind, n, file, was, is], i) {
  const rules = path.join(DIR, String(i)),
    at = path.join(rules, 'battle', file + '.gd');
  fs.cpSync(path.join(ROOT, 'godot/rules'), rules, { recursive: true });
  const text = fs.readFileSync(at, 'utf8');
  if (!text.includes(was)) throw new Error(`${file}.gd has no "${was}" any more`);
  fs.writeFileSync(at, text.replace(was, is));
  const from = Date.now();
  const said = await new Promise(yes => {
    const run = spawn('node', [path.join(__dirname, 'battles.js'), kind, ...String(n).split(' ')], {
      env: { ...process.env, FAULT: rules, ONE: '1' },
    });
    let out = '';
    for (const from of [run.stdout, run.stderr]) from.on('data', d => (out += d));
    run.on('close', () => yes(out));
  });
  const [, same, all] = said.match(/: (\d+)\/(\d+) battles the same/) || [];
  const caught = same !== undefined && +same < +all;
  console.log(
    `${caught ? 'noticed' : 'MISSED'}  ${file}.gd: ${is}  (${same ?? said.slice(-300)} of ${all} ${kind} battles still the same, ${Math.round((Date.now() - from) / 1000)} s)`,
  );
  return caught;
}
(async () => {
  fs.rmSync(DIR, { recursive: true, force: true });
  execFileSync('node', [path.join(ROOT, 'scripts/exportdata.mjs')], { cwd: ROOT });
  // (Only those that name one of these files, when any are given.)
  const only = process.argv.slice(2),
    left = FAULTS.map((f, i) => ({ f, i }))
      .filter(({ f }) => !only.length || only.includes(`${f[2]}:${f[4]}`))
      .reverse(),
    good = /** @type {boolean[]} */ ([]);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = left.shift(); next; next = left.shift()) good.push(await one(next.f, next.i));
    }),
  );
  if (!good.every(Boolean)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
