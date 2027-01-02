// The path code serves any class (js/guardpath.js), not the Guardian alone. These cases give a Mage and a healer a made-up one: a name of two words, a bolt of its
// own, a passive that a shot feeds, and a skill that breaks casts from afar.
const { withGame, eq } = require('./lib');
/* global make -- put into the game by invent() */

// Adds the made-up paths to the tables, and makes one champion of each kind at level 40.
const invent = () => {
  const B = PATHS.gravewarden;
  for (const [k, role, cls] of [
    ['mage', 'damage', 'Mage'],
    ['healer', 'healer', undefined],
  ]) {
    const id = k + '_test';
    PATH_CLASSES[k] = { n: k, role, cls, wants: { break: 'no_interrupt' }, turn: ['break'] };
    PATHS[id] = { ...B, of: k, hp: 1.5, takes: 0.5, masteries: {} };
    const far = { cd: 8, r: 220, breaks: true, pow: 1, lv: 15 };
    Object.assign(PATH_SKILLS, {
      [id + '_bolt']: { n: 'B', job: 'strike', bank: 'primary', lv: 15, slot: 1, pow: 2, every: 3 },
      [id + '_own']: { ...far, n: 'O', job: 'break', bank: 'signature', slot: 2 },
      [id + '_x']: { ...far, n: 'X', job: 'break', bank: 'flex', slot: 3 },
      [id + '_y']: { ...far, n: 'Y', job: 'break', bank: 'flex', slot: 4 },
      [id + '_z']: { ...far, n: 'Z', job: 'break', bank: 'flex', slot: 5 },
    });
  }
  window.make = (name, role, cls) => {
    const c = { name, role, cls, star: 2, tier: 1, v: 1, lv: 40, pers: 'Kind' };
    addCls(c);
    ensureInv(c);
    return c;
  };
  S.champs = [
    make('Aria', 'damage', 'Mage'),
    make('Bram', 'healer'),
    make('Cael', 'tank'),
    make('Dune', 'damage', 'Archer'),
  ];
  S.bench = [];
  S.started = true;
  RUN.busy = false;
};
const withPaths = run =>
  withGame({ seed: 'pathclasses' }, async game => {
    await game.evaluate(invent);
    await run(game);
  });

module.exports = {
  'only a Guardian, a Mage, an Archer, an Assassin and a healer have paths: nobody else can take one, and another class’s does nothing':
    () =>
      withGame({ seed: 'pathclasses' }, async game => {
        const r = await game.evaluate(() => {
          const all = [
            ['tank'],
            ['healer'],
            ...['Mage', 'Archer', 'Brawler', 'Assassin', 'Necromancer'].map(k => ['damage', k]),
            ...[['enhancer'], ['sabotager']],
          ].map(([role, cls]) => ({ name: 'A', role, cls, star: 1, lv: 50 }));
          return all.map(c => {
            const can = pathOpen(c) && mayTrain(c);
            c.path = { id: 'vanguard', slots: pathStart('vanguard') };
            return [can, !!pathOf(c), pathSlots(c).length].join();
          });
        });
        const [no, other] = ['false,false,0', 'true,false,0'];
        eq(r, ['true,true,5', other, other, other, no, other, no, no, no]);
      }),

  'each class is offered its own paths and cannot take another’s, and its name may have two words':
    () =>
      withPaths(async game => {
        const r = await game.evaluate(() => {
          const take = (c, id) => choosePath(c, id);
          return {
            offered: S.champs.map(pathsFor),
            of: ['mage_test_bolt', 'revenant_bone_armor', 'nobody_knows'].map(pathOfSkill),
            wrong: [
              take(S.champs[0], 'healer_test'),
              take(S.champs[0], 'vanguard'),
              take(S.champs[2], 'mage_test'),
              take(S.champs[3], 'mage_test'),
            ],
            right: [take(S.champs[0], 'mage_test'), take(S.champs[1], 'healer_test')],
            warned: judgePath(S.champs[0], S.champs[0].path).warnings,
          };
        });
        eq(r.offered, [
          ['hellbinder', 'veilweaver', 'storm_thief', 'mage_test'],
          ['sun_cantor', 'briarsage', 'red_doctor', 'healer_test'],
          ['vanguard', 'revenant', 'gravewarden'],
          ['rainwright', 'gatekite', 'stillstring'],
        ]);
        eq(r.of, ['mage_test', 'revenant', '']);
        eq(
          [r.wrong, r.right],
          [
            [false, false, false, false],
            [true, true],
          ],
        );
        eq(r.warned, ['choose_mastery'], 'no guard skill is asked of a Mage');
      }),

  'on a path a Mage’s and a healer’s skills, bolt, pace, health and toughness are the path’s': () =>
    withPaths(async game => {
      const r = await game.evaluate(() => {
        const out = {};
        for (const [id, role, cls] of [
          ['mage_test', 'damage', 'Mage'],
          ['healer_test', 'healer'],
        ]) {
          RUN.busy = false;
          const c = make('Eve', role, cls),
            hp = [stats(c).hp];
          choosePath(c, id);
          hp.push(stats(c).hp);
          S.champs = [c];
          window.skyAuto = false;
          startDungeon(1);
          const u = R.units[0],
            g = R.gobs.find(x => !x.boss),
            far = { ...g, x: g.x + 2000 };
          R.gobs = [g, Object.assign(far, { threat: new Map() })];
          Object.assign(g, { x: u.x + 150, y: u.y, hp: 1e6, max: 1e6, def: 0, atk: 0, tgt: u });
          Object.assign(g, { aggro: true, k: 'goblin', family: undefined, captain: false, spd: 0 });
          Object.assign(u, { scd: 0, def: 0 });
          RAID.crit.chance = -1;
          R.buff.Focus = 99; // (no shot misses; it also hits harder: raidBuffMul)
          const lost = f => {
            const was = g.hp;
            f();
            return Math.round(
              (100 * (was - g.hp)) / (u.atk * raidBuffMul() * elMul(c.el, g.family || R.mon)),
            );
          };
          const ab = raidAbilities(u).map(a => a.n),
            bolt = lost(() => raidStrike(u, g)),
            bells = u.bells,
            idle = raidSkill(u, [g]) || raidHeal(u, [u], [g]);
          g.cast = { from: R.t - 2, end: R.t + 9 };
          const was = g.threat.get(u),
            hit = lost(() => raidSkill(u, [g])),
            drawn = Math.round((g.threat.get(u) - was) / u.atk);
          u.hp = u.max = 1e5;
          raidHurtUnit(u, 1000, g);
          out[id] = {
            ...{ ab, bolt, bells, idle, hit, broken: !g.cast, pace: paceOf(u) },
            ...{ hp: +(hp[1] / hp[0]).toFixed(1), took: 1e5 - u.hp, tank: drawn > 20 },
          };
          raidForget();
        }
        return out;
      });
      const want = {
        ...{ ab: ['O', 'X', 'Y', 'Z'], bolt: 200, bells: 1, idle: false, hit: 100 },
        ...{ broken: true, pace: 3, hp: 1.5, took: 500, tank: false },
      };
      // (A Mage keeps the strongest spell of their element until the path's ultimate.)
      eq(r.mage_test.ab.splice(4).length, 1, 'their own great spell');
      eq(r.healer_test.ab.splice(4), ['Choir of Dawn'], 'a healer’s great one');
      eq(r.mage_test, want, 'the Mage');
      eq(r.healer_test, want, 'the healer');
    }),
};
