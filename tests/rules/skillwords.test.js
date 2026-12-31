// What the player reads of a skill, a potion or renewal gear is what the tables do: every number in
// the words is an amount of that very skill, and what matters most about it is told.
const { withGame, eq } = require('./lib');

module.exports = {
  'every number in a skill’s words is one of its own amounts': () =>
    withGame(async game => {
      const bad = await game.evaluate(() => {
        const nums = s => (s.match(/\d+(\.\d+)?/g) || []).map(Number),
          // Any amount can be told as it is, as a share, as more or less than all of it, or as speed.
          told = x => [x, x * 100, (x - 1) * 100, (1 - x) * 100, (1 / x - 1) * 100],
          deep = o =>
            Object.values(o).flatMap(v => (typeof v === 'number' ? [v] : v?.pow ? deep(v) : [])),
          out = [],
          check = (n, words, amounts) => {
            const may = amounts.flatMap(told).map(x => Math.round(x * 100) / 100);
            for (const x of nums(words))
              if (!may.includes(x) && !may.map(Math.round).includes(x)) out.push(`${n}: ${x}`);
          };
        for (const k in SUPPORT_USE)
          check(k, DESC[k], [
            ...[SUPPORT[k], ...deep(SUPPORT_USE[k])],
            ...(k === 'Edge' ? [0.5] : []), // (raidStrike in js/raidfight.js)
          ]);
        for (const k of [...Object.values(HEAL_SKILLS), ...Object.values(TANK_SKILLS)])
          check(k.n, k.d, deep(k));
        for (const k of Object.values(DPS_SKILLS)) check(k.n, k.d, [...deep(k), 3]);
        for (const k of Object.values(MAGE_SPELLS).flat())
          check(k.n, k.d, [...deep(k), ...(k.jumps ? [k.jumps + 1] : [])]);
        for (const k of Object.values(CONSUMABLE))
          check(k.n, k.d, [...[k.heal, k.mana, k.ward, k.bomb].filter(Boolean), 0.5]);
        // (A Guardian's paths, js/pathtables.js: what a row holds in rows of its own counts too.)
        const all = o =>
          Object.values(o).flatMap(v =>
            typeof v === 'number' ? [v] : v && typeof v === 'object' ? all(v) : [],
          );
        for (const k of Object.values(PATH_SKILLS)) check(k.n, k.d, all(k));
        for (const { passive: p, masteries } of Object.values(PATHS)) {
          p.d.forEach(d => check(p.n, d, all(p)));
          for (const m of Object.values(masteries)) check(m.n, m.d, all(m));
        }
        check('Taunt', t('raid.ab.tauntNote'), [RAID.tauntTime]);
        check('Shield Wall', t('raid.ab.wallNote'), [RAID.wallTime]);
        check('Shield Bubble', t('raid.ab.bubbleNote'), [RAID.bubble.time]);
        return out;
      });
      eq(bad, [], 'numbers that are nobody’s');
    }),

  'a support skill tells how much it does and how long, and says party and monsters': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const how = k => {
          const x = SUPPORT[k];
          if (k === 'Silence' || k === 'Snare') return x;
          if (k === 'Haste') return Math.round((1 / x - 1) * 100) + '%';
          return Math.round((x < 1 && k !== 'Vigor' && k !== 'Edge' ? 1 - x : x % 1) * 100) + '%';
        };
        const less = Object.keys(SUPPORT_USE).filter(
          k => !DESC[k].includes(how(k)) || !DESC[k].includes(SUPPORT_USE[k].time || 'until'),
        );
        const all = [
          ...Object.values(DESC),
          ...[HEAL_SKILLS, DPS_SKILLS, TANK_SKILLS, CONSUMABLE].flatMap(T =>
            Object.values(T).map(k => k.d),
          ),
          ...Object.values(MAGE_SPELLS).flatMap(p => p.map(k => k.d)),
          ...Object.values(PATH_SKILLS).map(k => k.d),
          ...Object.values(PATHS).flatMap(P => [
            ...[P.d, P.weak, ...P.passive.d],
            ...Object.values(P.masteries).map(m => m.d),
          ]),
        ];
        return [less, all.filter(d => /\bteam\b|\benem(y|ies)\b|\bfoes?\b|skeleton/i.test(d))];
      });
      eq(r, [[], []], 'too little told; another word for the party or the monsters');
    }),

  'what a chest gives is said to be where it is: potions with the town, the rest in the stash':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          S.stash = [];
          stashAdd({ k: 'potionS', q: 1 });
          stashAdd({ k: 'stoneskin', q: 1 });
          return [S.res.potionS, S.stash.map(x => x.k)].concat(
            ['raid.found', 'raid.chests', 'raid.chestsLost'].map(
              k => /potions to the town/.test(t(k)) && /other items to your stash/.test(t(k)),
            ),
          );
        });
        eq(r, [1, ['stoneskin'], true, true, true], 'where they went, and what is said');
      }),
};
