// A Guardian's path and bar (js/guardpath.js): what opens when, what may stand where, and changing
// it. The cases are those of the owner's package (docs/proposals/skills-package/checks), told in this
// game's words. Two of its rules are ours instead (docs/proposals/SKILLS_FIT.md): every Guardian has
// today's six from the first day, and the sixth place is never chosen: it follows from the level.
const { withGame, ok, eq } = require('./lib');

const V = [
    'vanguard_shielded_strike',
    'vanguard_commanding_roar',
    'vanguard_crushing_bash',
    'vanguard_whirlwind_slash',
    'vanguard_iron_fortress',
  ],
  R = [
    'revenant_runeblade_strike',
    'revenant_death_grip',
    'revenant_blood_strike',
    'revenant_soul_cleave',
    'revenant_bone_armor',
  ],
  G = [
    'gravewarden_executioners_hammer',
    'gravewarden_funeral_bell',
    'gravewarden_coffin_slam',
    'gravewarden_soul_harvest',
    'gravewarden_burial_shroud',
  ],
  // (bar, with place n taken by another)
  put = (bar, n, id) => bar.map((x, i) => (i === n - 1 ? id : x));
const fine = (rank, warnings = [], active = false, last = false) => ({
    ...{ error: '', rank, warnings, active, last },
  }),
  no = error => ({ error });
// [what, level, path, places 1 to 5, mastery, what is to come out (last: the ultimate is there)]
const CASES = [
  ['the path begins with Second Wind kept', 15, 'vanguard', V, '', fine(1)],
  ['another basic attack', 18, 'vanguard', put(V, 1, 'vanguard_sentry_cut'), '', fine(1)],
  ['the passive grows', 20, 'revenant', R, '', fine(2)],
  ['two that break casts', 22, 'vanguard', put(V, 4, 'vanguard_shield_rush'), '', fine(2)],
  [
    ...['two area skills, none that breaks casts', 26, 'revenant'],
    ...[put(R, 3, 'revenant_reaping_wheel'), '', fine(2, ['no_interrupt'])],
  ],
  ['the last level with Second Wind', 29, 'gravewarden', G, '', fine(2)],
  ['the ultimate takes its place', 30, 'gravewarden', G, '', fine(2, [], false, true)],
  ['a mastery', 40, 'vanguard', V, 'vanguard_bulwark', fine(2, [], true, true)],
  [
    ...['a mastery without its skill', 40, 'vanguard', put(V, 5, 'vanguard_shield_rush')],
    ...['vanguard_bulwark', fine(2, ['no_guard', 'inactive_mastery'], false, true)],
  ],
  [
    ...['its skill in another place', 40, 'vanguard', [...V.slice(0, 3), V[4], V[3]]],
    ...['vanguard_bulwark', fine(2, [], true, true)],
  ],
  [
    ...['Reprisal with the other basic attack', 40, 'vanguard', put(V, 1, 'vanguard_sentry_cut')],
    ...['vanguard_reprisal', fine(2, [], true, true)],
  ],
  ['Long Fuse', 40, 'revenant', R, 'revenant_long_fuse', fine(2, [], true, true)],
  [
    ...['Shelter with no Burial Shroud', 40, 'gravewarden', put(G, 5, 'gravewarden_grave_circle')],
    ...['gravewarden_shelter', fine(2, ['no_guard', 'inactive_mastery'], false, true)],
  ],
  [
    ...['Last Toll needs only the ultimate', 40, 'gravewarden', G],
    ...['gravewarden_last_toll', fine(2, [], true, true)],
  ],
  ['a mastery still to choose', 40, 'revenant', R, '', fine(2, ['choose_mastery'], false, true)],
  ['one skill twice', 40, 'vanguard', put(V, 4, V[2]), 'vanguard_bulwark', no('duplicate')],
  ['too early', 21, 'vanguard', put(V, 3, 'vanguard_shield_rush'), '', no('locked')],
  [
    'not where the taunt stands',
    30,
    'vanguard',
    put(V, 2, 'vanguard_shield_rush'),
    '',
    no('place'),
  ],
  ['another path’s', 30, 'gravewarden', put(G, 3, 'revenant_blood_strike'), '', no('foreign')],
  ['a mastery too early', 39, 'vanguard', V, 'vanguard_bulwark', no('masteryLocked')],
  ['another path’s mastery', 40, 'gravewarden', G, 'vanguard_bulwark', no('masteryForeign')],
  ['Second Wind is not chosen', 30, 'vanguard', put(V, 5, 'wind'), '', no('foreign')],
  ['nor is the ultimate', 40, 'vanguard', put(V, 5, 'vanguard_unbreakable'), '', no('place')],
  ['no path before its level', 14, 'vanguard', V, '', no('closed')],
  ['no such path', 40, 'toString', V, '', no('path')],
  ['four places', 40, 'vanguard', V.slice(1), '', no('places')],
];

module.exports = {
  'which skills may stand where, at which level, and which mastery works: the package’s cases':
    () =>
      withGame(async game => {
        const got = await game.evaluate(
          cases =>
            cases.map(([, lv, id, slots, mastery]) => {
              const c = { name: 'Aria', role: 'tank', star: 1, lv, path: { id, slots, mastery } },
                { error, warnings, active } = judgePath(c, c.path);
              if (error) return { error };
              return { error, rank: pathRank(c), warnings, active, last: !!ultimateOf(c) };
            }),
          CASES,
        );
        CASES.forEach((c, i) => eq(got[i], c[5], c[0]));
      }),

  'a Guardian with no path is today’s: the same buttons, health, speed, blows and attention': () =>
    withGame({ seed: 'today' }, async game => {
      const r = await game.evaluate(() => {
        const c = { name: 'Aria', role: 'tank', star: 2, tier: 1, v: 1, lv: 14, tskills: ['wind'] };
        addCls(c);
        ensureInv(c);
        const hp = () => stats(c).hp,
          bare = hp();
        S.champs = [c];
        S.started = true;
        startDungeon(1);
        const u = R.units[0],
          ids = () => raidAbilities(u).map(a => a.id),
          from = { x: u.x + 9, y: u.y },
          now = () => [ids(), paceOf(u), blowPow(u), threatOf(u), pathTakes(u, from), hp() / bare];
        const early = [now(), choosePath(c, 'vanguard'), c.path];
        c.lv = 40; // (a high level alone changes nothing: the player has to choose)
        const late = [now()[0], pathOf(c), pathRank(c), ultimateOf(c), masteryOf(c)];
        return { early, late, atk: RAID.atkCd.tank };
      });
      const six = ['t:taunt', 'c:sweep', 'k:bash', 'r:wind', 'w:wall'];
      eq(r.early, [[six, r.atk, 1, 1, 1, 1], false, undefined]);
      eq(r.late, [six, null, 0, '', null]);
    }),

  'each path has nine skills, two masteries and as many bars at each level as the package counts':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          const out = {},
            who = id => ({ star: 1, ...PATH_CLASSES[PATHS[id].of] });
          for (const id in PATHS) {
            const of = bank => pathSkills(id).filter(k => PATH_SKILLS[k].bank === bank),
              start = pathStart(id),
              bars = lv => {
                const c = { ...who(id), lv },
                  open = list => list.filter(k => PATH_SKILLS[k].lv <= lv),
                  flex = open(of('flex'));
                let n = 0;
                for (const p of open(of('primary')))
                  for (let i = 0; i < flex.length; i++)
                    for (let j = i + 1; j < flex.length; j++)
                      for (let k = j + 1; k < flex.length; k++) {
                        const three = [flex[i], flex[j], flex[k]],
                          slots = [p, ...of('signature'), ...three];
                        // (In any order.)
                        for (const [x, y, z] of ['012', '021', '102', '120', '201', '210'])
                          if (
                            judgePath(c, {
                              id,
                              slots: [...slots.slice(0, 2), three[x], three[y], three[z]],
                            }).error
                          )
                            return 'not allowed at ' + lv;
                        n++;
                      }
                return n;
              };
            out[id] = {
              skills: ['primary', 'signature', 'flex', 'ultimate'].map(b => of(b).length),
              signature: of('signature')[0] === PATHS[id].signature,
              masteries: Object.entries(PATHS[id].masteries).map(
                ([mastery]) =>
                  judgePath({ ...who(id), lv: 40 }, { id, slots: start, mastery }).active,
              ),
              bars: [15, 18, 22, 26, 30, 40].map(bars),
              jobs: start.map(k => PATH_SKILLS[k].job),
            };
          }
          return [out, Object.keys(PATH_SKILLS).length];
        });
        eq(r[1], 9 * Object.keys(r[0]).length, 'no skill that is no path’s');
        const jobs = {
          hellbinder: ['strike', 'bind', 'focus', 'area', 'break'],
          veilweaver: ['strike', 'line', 'focus', 'area', 'break'],
          storm_thief: ['strike', 'name', 'area', 'area', 'break'],
          rainwright: ['strike', 'area', 'area', 'break', 'area'],
          gatekite: ['strike', 'focus', 'focus', 'break', 'area'],
          stillstring: ['strike', 'focus', 'focus', 'focus', 'break'],
          stitchknife: ['strike', 'focus', 'focus', 'focus', 'break'],
          hushsteel: ['strike', 'break', 'guard', 'focus', 'focus'],
          gloamstep: ['strike', 'guard', 'break', 'focus', 'guard'],
          briarsage: ['strike', 'heal', 'row', 'area', 'cleanse'],
          red_doctor: ['strike', 'vein', 'rescue', 'area', 'rescue'],
          sun_cantor: ['strike', 'heal', 'break', 'march', 'circle'],
        };
        // (Those of an Archer that need a skill of level 22 or 26 sleep until it is put in the bar.)
        const masteries = id => [true, !['rainwright', 'gatekite', 'stillstring'].includes(id)];
        for (const [id, p] of Object.entries(r[0]))
          eq(
            p,
            {
              ...{ skills: [2, 1, 5, 1], signature: true, masteries: masteries(id) },
              ...{
                bars: [1, 2, 8, 20, 20, 20],
                jobs: jobs[id] || ['strike', 'taunt', 'break', 'area', 'guard'],
              },
            },
            id,
          );
      }),

  'a skill put in another’s place: two of the bar change places, a new one is never ready sooner':
    () =>
      withGame(async game => {
        const r = await game.evaluate(slots => {
          const c = {
              ...{ name: 'Aria', role: 'tank', star: 1, lv: 40 },
              path: { id: 'vanguard', slots, mastery: 'vanguard_bulwark' },
            },
            waits = { vanguard_crushing_bash: 5, vanguard_shield_rush: 2 },
            put = (id, n, w) => placeSkill(c, 'vanguard_' + id, n, w),
            rush = w => put('shield_rush', 3, w).waits.vanguard_shield_rush,
            off = put('shield_rush', 5),
            moved = put('crushing_bash', 4, waits),
            back = placeSkill({ ...c, path: off.pick }, 'vanguard_iron_fortress', 3);
          return {
            moved: [moved.pick.slots.slice(2, 4), moved.waits],
            same: c.path.slots.join() === slots.join() && waits.vanguard_shield_rush === 2,
            rush: [rush(waits), rush({ ...waits, vanguard_shield_rush: 7 }), rush({})],
            off: [off.warnings, off.pick.mastery],
            back: judgePath(c, back.pick).active,
            no: [
              put('shield_rush', 2),
              put('iron_fortress', 6),
              placeSkill(c, 'revenant_quick_draw', 1),
            ],
            other: put('sentry_cut', 1).pick.slots[0],
          };
        }, V);
        eq(r, {
          moved: [
            ['vanguard_whirlwind_slash', 'vanguard_crushing_bash'],
            { vanguard_crushing_bash: 5, vanguard_shield_rush: 2 },
          ],
          same: true,
          rush: [5, 7, 0],
          off: [['no_guard', 'inactive_mastery'], 'vanguard_bulwark'],
          back: true,
          no: [{ error: 'place' }, { error: 'place' }, { error: 'foreign' }],
          other: 'vanguard_sentry_cut',
        });
      }),

  'a path is chosen at home only, kept in the save, and a damaged choice falls back to its first skills':
    () =>
      withGame({ seed: 'choose' }, async game => {
        await game.found(1);
        const r = await game.evaluate(() => {
          const c = allC().find(c => c.role === 'tank') || S.champs[0];
          c.role = 'tank';
          c.lv = 40;
          RUN.busy = true;
          const away = [choosePath(c, 'revenant'), c.path];
          RUN.busy = false;
          const chose = [
            choosePath(c, 'revenant'),
            choosePath(c, 'revenant'), // (it is theirs already)
            chooseMastery(c, 'vanguard_bulwark'),
            chooseMastery(c, 'revenant_long_fuse'),
            equipSkill(c, 'revenant_grave_step', 3),
          ];
          const kept = load(),
            it = [...kept.champs, ...kept.bench].find(x => x.name === c.name).path;
          finishLoad();
          c.path.slots[3] = 'gone';
          const mended = [pathSlots(c).join() === pathStart('revenant').join(), masteryOf(c)];
          return {
            away,
            chose,
            it,
            mended,
            healer: choosePath({ role: 'healer', lv: 40 }, 'vanguard'),
          };
        });
        eq(r.away, [false, undefined], 'not in the middle of a battle');
        eq(r.chose, [true, false, false, true, '']);
        eq(r.it, {
          id: 'revenant',
          slots: put(R, 3, 'revenant_grave_step'),
          mastery: 'revenant_long_fuse',
        });
        eq([r.mended, r.healer], [[true, null], false]);
        ok(true);
      }),
};
