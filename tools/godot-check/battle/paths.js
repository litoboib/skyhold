// A champion's path, a Guardian's or a Mage's (godot/rules/core/guardpath.gd) against today's game (js/guardpath.js): which skills may stand
// where, at which level, which mastery works, and changing any of it. The same questions to both:
//   GODOT=/path/to/godot node tools/godot-check/battle/paths.js
// (What the paths do in a fight is compared battle by battle: battles.js.)
const path = require('path');
const { pathToFileURL } = require('url');
const { openGame } = require('../../../tests/rules/lib');
const { ROOT, project, godot, put, get, parted } = require('./lib');

/** Every choice worth asking about: each path at each level that matters, its first bar, every skill of it (and one
 * of another path) in every place, damaged bars, and each mastery. */
function questions({ PATHS, PATH_SKILLS, PATH_CLASSES }) {
  const all = [],
    ids = Object.keys(PATH_SKILLS),
    of = p => ids.filter(id => id.startsWith(p + '_')),
    // (Who walks it: a Guardian, or a Mage.)
    who = p => {
      const { role, cls } = PATH_CLASSES[PATHS[p].of];
      return cls ? { role, cls, el: 'fire' } : { role };
    },
    start = p => [1, 2, 3, 4, 5].map(n => of(p).find(id => PATH_SKILLS[id].slot === n));
  for (const p of Object.keys(PATHS)) {
    const other = Object.keys(PATHS).find(o => o !== p && PATHS[o].of === PATHS[p].of),
      alien = Object.keys(PATHS).find(o => PATHS[o].of !== PATHS[p].of),
      masteries = ['', ...Object.keys(PATHS[p].masteries), Object.keys(PATHS[other].masteries)[0]];
    for (const lv of [1, 14, 15, 17, 18, 19, 20, 21, 22, 25, 26, 29, 30, 39, 40, 60]) {
      const bars = [start(p)];
      for (const id of [...of(p), of(other)[2], 'wind'])
        for (let n = 0; n < 5; n++) bars.push(start(p).map((x, i) => (i === n ? id : x)));
      bars.push(start(p).slice(1), [...start(p), start(p)[0]], 'no list', null);
      bars.forEach((slots, i) => {
        for (const mastery of i % 7 === 0 || lv >= 39 ? masteries : [''])
          all.push({ ...who(p), star: 1 + (i % 3), lv, path: { id: p, slots, mastery } });
      });
      // (Putting one in a place, with waits that must not get shorter.)
      for (const id of of(p))
        for (const n of [0, 1, 2, 3, 4, 5, 6, 2.5])
          all.push({
            ...{ ...who(p), star: 1, lv, path: { id: p, slots: start(p) } },
            put: [id, n],
            waits: { [start(p)[2]]: 3, [id]: n, [start(p)[4]]: 7 },
          });
    }
    all.push({ role: 'healer', star: 1, lv: 40, path: { id: p, slots: start(p) } });
    all.push({ ...who(p), star: 5, path: { id: p, slots: start(p) } });
    // (Another class's path is none of theirs, nor another damage dealer's a Mage's.)
    for (const lv of [15, 40]) {
      all.push({ ...who(alien), star: 1, lv, path: { id: p, slots: start(p) } });
      all.push({ ...who(p), star: 1, lv, path: { id: p, slots: start(alien) } });
      all.push({ role: 'damage', cls: 'Archer', star: 1, lv, path: { id: p, slots: start(p) } });
    }
  }
  all.push({ role: 'tank', star: 1, lv: 40, path: { id: 'nosuch', slots: start('vanguard') } });
  all.push({ role: 'tank', star: 1, lv: 40 }, { role: 'tank', star: 1, lv: 40, path: 'broken' });
  return all;
}
/** Inside the game; paths.gd does the same, line for line. */
const ask = all => {
  const judged = all.map(q => {
    const c = { name: 'Aria', ...q },
      j = judgePath(c, c.path),
      placed = q.put && placeSkill(c, q.put[0], q.put[1], q.waits);
    return [
      ...[j.error, j.warnings, j.active, pathRank(c), ultimateOf(c), pathSlots(c)],
      ...[
        masteryOf(c)?.id ?? null,
        pathOpen(c),
        pathLevel(c),
        !!pathOf(c),
        pathClass(c),
        pathsFor(c),
      ],
      placed
        ? [placed.error, placed.pick ?? null, placed.waits ?? null, placed.warnings ?? null]
        : null,
    ];
  });
  // The player's choices at home, one after another; the champion's path after each.
  setS(fresh());
  const c = { name: 'Aria', role: 'tank', star: 1, tier: 1, v: 1, lv: 40 };
  S.champs.push(c);
  const steps = [],
    did = v => steps.push([v, JSON.parse(JSON.stringify(c.path ?? null))]);
  did(equipSkill(c, 'vanguard_shield_rush', 3));
  did(chooseMastery(c, 'vanguard_bulwark'));
  did(choosePath(c, 'nosuch'));
  did(choosePath(c, 'vanguard'));
  did(choosePath(c, 'vanguard'));
  did(equipSkill(c, 'vanguard_shield_rush', 3));
  did(equipSkill(c, 'vanguard_shield_rush', 2));
  did(equipSkill(c, 'vanguard_shield_rush', 5));
  did(equipSkill(c, 'vanguard_sentry_cut', 1));
  did(chooseMastery(c, 'revenant_long_fuse'));
  did(chooseMastery(c, 'vanguard_bulwark'));
  did(chooseMastery(c, 'vanguard_reprisal'));
  did(choosePath(c, 'revenant'));
  RUN.busy = true;
  did(choosePath(c, 'gravewarden'));
  did(equipSkill(c, 'revenant_grave_step', 3));
  did(chooseMastery(c, 'revenant_long_fuse'));
  RUN.busy = false;
  c.lv = 14;
  did(choosePath(c, 'gravewarden'));
  c.lv = 15;
  did(choosePath(c, 'gravewarden'));
  did(equipSkill(c, 'gravewarden_knell', 1));
  did(chooseMastery(c, 'gravewarden_shelter'));
  c.role = 'healer';
  did(choosePath(c, 'vanguard'));
  // A Mage's.
  Object.assign(c, { role: 'damage', cls: 'Mage', el: 'fire', lv: 40 });
  did(choosePath(c, 'vanguard'));
  did(choosePath(c, 'storm_thief'));
  did(equipSkill(c, 'storm_thief_storm_cage', 4));
  did(equipSkill(c, 'storm_thief_forked_quill', 1));
  did(equipSkill(c, 'hellbinder_iron_gate', 3));
  did(chooseMastery(c, 'storm_thief_open_circuit'));
  did(choosePath(c, 'hellbinder'));
  did(chooseMastery(c, 'hellbinder_broken_seals'));
  did(choosePath(c, 'veilweaver'));
  did(equipSkill(c, 'veilweaver_shroud', 5));
  c.cls = 'Archer';
  did(choosePath(c, 'hellbinder'));
  return { judged, steps, v: SAVE_V };
};
(async () => {
  project();
  const all = questions(await import(pathToFileURL(path.join(ROOT, 'js/pathtables.js')).href)),
    game = await openGame({ seed: 'paths' }),
    js = await game.evaluate(ask, all),
    errors = await game.close();
  if (errors.length) throw new Error(errors[0]);
  put('paths.json', all);
  await godot('paths');
  const gd = get('paths-gd.json'),
    bad = js.judged
      .map((a, i) => parted(a, gd.judged[i], 1e-9, `choice ${i} ${JSON.stringify(all[i])}`))
      .filter(Boolean),
    steps = parted([js.steps, js.v], [gd.steps, gd.v], 0, 'at home'),
    said = {};
  for (const a of js.judged) said[a[0] || 'allowed'] = (said[a[0] || 'allowed'] || 0) + 1;
  console.log(
    `A champion's path: ${all.length - bad.length}/${all.length} choices judged the same (${Object.entries(
      said,
    )
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')})`,
  );
  console.log(
    `The player's ${js.steps.length} choices at home, and the save's version: ${steps || 'the same'}`,
  );
  if (bad.length) console.log(bad.slice(0, 8).join('\n'));
  if (bad.length || steps) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
