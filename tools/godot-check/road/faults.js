// Do the checks of the road notice a mistake? One at a time is put into a copy of Godot's rules, and the check named with
// it must say so. GODOT=/path/to/godot node tools/godot-check/road/faults.js [check, or part of a file:mistake]
const fs = require('fs'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '../../..');
// [which check, how (as it is run by hand), file, what stands there, what is put in its place]
const FAULTS = [
  // The land.
  ['map', '', 'roadland', 'const W := 2000.0', 'const W := 2001.0'],
  ['map', '', 'roadland', 'grid[r * cols + c] = 0', 'grid[r * cols + c] = int(c == 40)'],
  ['map', '', 'roadland', 'Dice.Seeded.new(310)', 'Dice.Seeded.new(311)'],
  ['map', '', 'roadland', 'guard = int(f[2])', 'guard = 1'],
  // Walking and fighting.
  ['walks', '2 most=1500', 'raid', 'grown.atk * tougher.atk', 'grown.atk'],
  ['walks', '2 most=1500', 'raid', 'grown.hp * tougher.hp', 'grown.hp'],
  [
    'walks',
    '2 most=1500',
    'raid',
    'if not R.road:\n\t\t\tk.n = fewer',
    'if true:\n\t\t\tk.n = fewer',
  ],
  [
    'walks',
    '2 most=1500',
    'raidmonsters',
    'g.aggro or g.dots or g.patrol or',
    'g.aggro or g.dots or',
  ],
  ['files', '', 'raidfight', ' and not g.denSleeper', ''],
  ['walks', '2 most=1500', 'fight', 'm.get("walkCell", 30.0)', '30.0'],
  ['walks', '2 most=1500', 'delve', 'R.cell == DCELL and ', ''],
  ['walks', '2 most=1500', 'road', 'p.x, p.y, false, false, true)', 'p.x, p.y)'],
  [
    'walks',
    '1 first=5 most=1900',
    'road',
    'if detour and j < m.road.size()',
    'if false and j < m.road.size()',
  ],
  ['walks', '2 most=1500', 'road', 'if R.dest and steps:', 'if false:'],
  ['walks', '1 first=6 most=2600', 'road', 'c.guard >= 0 and not', 'c.guard > 90 and not'],
  ['files', '', 'road', 'return on_road() and c.get("find") and', 'return false and'],
  // Going on and going home.
  ['walks', '2 most=1500', 'road', 'const NEAR := 68.0', 'const NEAR := 70.0'],
  ['files', '', 'road', 'u.hp = minf(u.max, old.hp)', 'u.hp = u.max'],
  ['walks', '2 first=8 most=2500', 'road', 'u.hcd = old.hcd', 'pass'],
  ['walks', '1 first=12 most=2500', 'road', 'u.dead or u.calm >= Tables.RAID.calm)', 'true)'],
  ['files', '', 'road', '\tvar lost := _fallen()\n\tif home or', '\tvar lost := ""\n\tif home or'],
  ['walks', '1 first=12 most=2500', 'road', 'if n >= 0 and road_calm()', 'if n >= 0'],
  ['walks', '2 most=1500', 'road', 'const EVERY := 2.0', 'const EVERY := 2.5'],
  ['files', '', 'road', 'Relationships.grief_for(c.name, 1.0)', 'pass'],
  ['files', '', 'road', 'Burial.gear_found_line(now)', '""'],
  // An area on trial (ROAD_TRIALS): Greywatch Rise.
  [
    'walks',
    '6 area=greywatch most=2500',
    'road',
    'tougher = _trials()[of].foes if of else',
    'tougher = trail().foes[1] if of else',
  ],
  [
    'walks',
    '6 area=greywatch most=2500',
    'road',
    '((trial() or int(F.R.road.i) == _last()) and',
    '(int(F.R.road.i) == _last() and',
  ],
  [
    'walks',
    '6 area=greywatch most=2500',
    'road',
    '\tif trial():\n\t\treturn\n',
    '\tif false:\n\t\treturn\n',
  ],
  [
    'walks',
    '6 area=greywatch most=2500',
    'road',
    'return area + ":" + c.find if area else c.find',
    'return c.find',
  ],
  ['walks', '6 area=greywatch most=2500', 'roadside', 'if leaves > 0:', 'if leaves > 99:'],
  [
    'walks',
    '6 area=greywatch most=2500',
    'roadside',
    'R.map.get("words", {}).get("horn", "horn")',
    '"horn"',
  ],
  [
    'walks',
    '6 area=greywatch most=2500',
    'roadside',
    'for j in range(joins + 1, road.size()):',
    'for j in range(joins + 2, road.size()):',
  ],
  // The second area on trial, Emberwick Heath: powder goblins on a road, its rag line.
  [
    'walks',
    '6 area=emberwick most=2500',
    'raidcasts',
    'F.rdist(g, foe) < RAID.fuse.from and DelveWalk.d_clear(g, foe)',
    'F.rdist(g, foe) < RAID.fuse.from * 0.8 and DelveWalk.d_clear(g, foe)',
  ],
  [
    'walks',
    '6 area=emberwick most=2500',
    'raidcasts',
    '(g.max / tough) * K.own',
    '(g.max / tough) * K.own * 1.5',
  ],
  // What it pays.
  ['loot', '', 'road', 'return pow(trail().crystalFactor, s.trips.n - 1)', 'return 1.0'],
  ['loot', '', 'road', 'was and was.day == day else', 'was else'],
  ['loot', '', 'road', 'if Dice.rand() < 0.08 * share', 'if Dice.rand() < 0.08'],
  ['loot', '', 'road', 'Dice.rand() < l.p * share', 'Dice.rand() < l.p'],
  ['loot', '', 'road', 'if home or i == _last():\n\t\tLink', 'if true:\n\t\tLink'],
  ['loot', '', 'road', 'if home or i == _last():\n\t\tLink', 'if home:\n\t\tLink'],
  ['loot', '', 'road', '\t\tF.R.haul = previous.haul\n', ''],
  ['files', '', 'road', 'if found.has(find_key(c)):', 'if false:'],
  // Closed and opened again.
  ['files', '', 'road', 'OS.has_feature("goblin_road")', 'true'],
  ['files', '', 'road', 'if F.R.road or F.R.roadTown:\n\t\tState.save()', 'if false:\n\t\tpass'],
  ['files', '', 'road', 'if R.t - R.savedAt >= EVERY', 'if R.t - R.savedAt >= 9'],
  ['files', '', 'road', 'if R.over:\n\t\ts.erase("run")\n\t\treturn', 'if false:\n\t\tpass'],
  ['files', '', 'road', 'if not own or Link', 'if own and Link'],
  ['files', '', 'road', 'dies of that.)\n\t\tS.road.erase("run")', 'dies of that.)\n\t\tpass'],
  ['files', '', 'road', 'return not s.get("placed")', 'return true'],
  ['files', '', 'road', 'map.camps[j].freed = run.freed[j]', 'pass'],
  ['files', '', 'road', 'Marshalls.base64_to_raw(run.seen)', 'PackedByteArray()'],
  ['files', '', 'road', 'return on and _party_ready()', 'return _party_ready()'],
  ['files', '', 'road', 'if not s or s.get("version"):', 'if true:'],
  ['files', '', 'road', 'R.loot.append(what)', 'pass'],
  [
    'files',
    '',
    'road',
    'if not R or not (R.road or R.roadTown):\n\t\treturn',
    'if not R:\n\t\treturn',
  ],
];
const DIR = path.join(ROOT, 'dist/godot-check/road-faulty');
async function one([check, how, file, was, is], i) {
  const rules = path.join(DIR, String(i)),
    at = path.join(rules, 'battle', file + '.gd');
  fs.cpSync(path.join(ROOT, 'godot/rules'), rules, { recursive: true });
  const text = fs.readFileSync(at, 'utf8');
  // (Said and counted as missed, so that one run names every mistake the rules have outgrown.)
  if (!text.includes(was)) {
    console.log(`STALE   ${file}.gd has no "${was.trim().replace(/\s+/g, ' ')}" any more`);
    return false;
  }
  fs.writeFileSync(
    at,
    text.replace(was, () => is),
  );
  const from = Date.now(),
    words = [path.join(__dirname, check + '.js'), ...String(how).split(' ').filter(Boolean)];
  const [code, said] = await new Promise(yes => {
    const run = spawn('node', words, { env: { ...process.env, FAULT: rules, ONE: '1' } });
    let out = '';
    for (const from of [run.stdout, run.stderr]) from.on('data', d => (out += d));
    run.on('close', code => yes([code, out]));
  });
  // (It must say what is wrong; a mistake that only stops the rules themselves would prove nothing.)
  const word = said.match(/^(BAD.*|walk \d+: .*)$/m)?.[0],
    caught = code === 1 && !!word;
  console.log(
    `${caught ? 'noticed' : 'MISSED '} ${check}, ${Math.round((Date.now() - from) / 1000)} s  ${file}.gd: ${is.trim().replace(/\s+/g, ' ')}\n` +
      `         ${(word || said.slice(-400)).slice(0, 160)}`,
  );
  return caught;
}
(async () => {
  fs.rmSync(DIR, { recursive: true, force: true });
  execFileSync('node', [path.join(ROOT, 'scripts/exportdata.mjs')], { cwd: ROOT });
  const only = process.argv.slice(2),
    left = FAULTS.map((f, i) => ({ f, i })).filter(
      ({ f }) => !only.length || only.some(o => o === f[0] || `${f[2]}:${f[4]}`.includes(o)),
    ),
    all = left.length,
    good = /** @type {boolean[]} */ ([]);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = left.shift(); next; next = left.shift()) good.push(await one(next.f, next.i));
    }),
  );
  console.log(`${good.filter(Boolean).length} of ${all} mistakes noticed`);
  if (!good.every(Boolean)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
