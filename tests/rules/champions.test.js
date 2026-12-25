// Champions (js/units.js): who comes through the portal, how strong they are, how brave, and the
// star promotion rite.
const { withGame, eq, ok } = require('./lib');

const inTown = (n, fn) => () =>
  withGame({ seed: 'champions' }, async game => {
    await game.found(n);
    await fn(game);
  });
// Whether counts out of n are near the odds (in 100): no further off than chance alone would
// bring once in thousands of tries.
const near = (/** @type {number[]} */ counts, /** @type {number[]} */ odds) => {
  const n = counts.reduce((a, b) => a + b, 0);
  return counts.every((c, i) => {
    const p = odds[i] / 100;
    return Math.abs(c - n * p) <= 4 * Math.sqrt(n * p * (1 - p)) + 1;
  });
};

module.exports = {
  'whatever your hero is, the first party has a tank and a healer, and one strong recruit': () =>
    withGame({ seed: 'party' }, async game => {
      const r = await game.evaluate(() => {
        const out = {};
        for (const role of ['tank', 'healer', 'damage', 'enhancer', 'sabotager'])
          for (let i = 0; i < 40; i++) {
            S.used = [];
            const hero = { name: 'Aria', role, star: 2, tier: 2, v: 1, hero: true };
            addCls(hero);
            summon(hero);
            const roles = S.champs.map(c => c.role),
              rest = S.champs.slice(1);
            const good =
              S.champs[0] === hero &&
              S.champs.length === 3 &&
              roles.includes('tank') &&
              roles.includes('healer') &&
              rest.filter(c => c.star === 3 && c.tier === 3).length === 1 &&
              rest.filter(c => c.star < 3).length === 1 &&
              S.champs.every(c => c.pers && c.inv.length === 10 && c.eq.main && c.eq.chest);
            out[role] = (out[role] || 0) + good;
          }
        return [out, S.started, Math.abs(worldNow() - S.clearedAt) < 6e4];
      });
      eq(r, [{ tank: 40, healer: 40, damage: 40, enhancer: 40, sabotager: 40 }, true, true]);
    }),
  'the portal calls 60 one-star champions in 100, 30 two-star and 10 three-star': inTown(
    0,
    async game => {
      const r = await game.evaluate(() => {
        const stars = [0, 0, 0, 0],
          tiers = [0, 0, 0, 0, 0],
          roles = {},
          wrong = [];
        let legends = 0;
        for (let i = 0; i < 6000; i++) {
          S.bench = [];
          S.used = [];
          const c = newcomer();
          if (c.legend) {
            legends++;
            S.legendNew = false;
            continue;
          }
          stars[c.star]++;
          tiers[c.tier]++;
          roles[c.role] = (roles[c.role] || 0) + 1;
          // Courage: 35 to 65, and 3 more for each star. Company: from 5 to 95.
          const rs = c.rs - 3 * c.star;
          if (rs < 35 || rs > 65) wrong.push('resolve ' + c.rs);
          const kind = ['Cheerful', 'Kind'].includes(c.pers) ? 15 : 0,
            quiet = ['Loner', 'Shy'].includes(c.pers) ? 20 : 0,
            soc = c.soc - kind + quiet;
          if (soc < 30 || soc > 70) wrong.push(c.pers + ' ' + c.soc);
          if (c.v < 0.9 || c.v > 1.1) wrong.push('strength ' + c.v);
          if (c.lv !== 1 || c.fl !== 0) wrong.push('level ' + c.lv);
          // A healer always has a spell that heals one ally at once, and 2, 3 or 3 in all.
          if (c.role === 'healer') {
            if (c.heals.length !== [0, 2, 3, 3][c.star]) wrong.push('spells ' + c.heals);
            if (new Set(c.heals).size !== c.heals.length) wrong.push('twice ' + c.heals);
            if (!c.heals.some(h => ['instant', 'cast'].includes(HEAL_SKILLS[h].type)))
              wrong.push('no heal ' + c.heals);
          }
          if (c.role === 'damage') {
            const style = ['Brawler', 'Assassin'].includes(c.cls) ? 'melee' : 'ranged';
            if (c.dskills.length !== [0, 1, 2, 2][c.star]) wrong.push('skills ' + c.dskills);
            for (const d of c.dskills)
              if (!DPS_SKILLS[d].for.some(f => f === style || f === c.cls))
                wrong.push(c.cls + ' has ' + d);
          }
          if ((c.cls === 'Mage') !== !!c.el) wrong.push(c.cls + ' of ' + c.el);
        }
        return { stars: stars.slice(1), tiers, roles: Object.values(roles), legends, wrong };
      });
      eq(r.wrong.slice(0, 5), []);
      ok(near(r.stars, [60, 30, 10]), 'stars: ' + r.stars);
      ok(near(r.tiers, [40, 28, 18, 10, 4]), 'potential: ' + r.tiers);
      ok(near(r.roles, [20, 20, 20, 20, 20]), 'roles: ' + r.roles);
      ok(near([r.legends, 6000 - r.legends], [1.5, 98.5]), 'Emberlyn: ' + r.legends);
    },
  ),
  'four, five and six stars join the odds from dungeon levels 45, 70 and 90': inTown(
    0,
    async game => {
      const r = await game.evaluate(() =>
        [1, 44, 45, 69, 70, 89, 90].map(n => {
          S.unlocked = n;
          return starOdds()
            .map(([s, p]) => s + ':' + Math.round(p * 100) / 100)
            .join(' ');
        }),
      );
      const few = '1:60 2:30 3:10',
        four = '1:57 2:28.5 3:9.5 4:5',
        five = '1:56.4 2:28.2 3:9.4 4:5 5:1',
        six = '1:56.28 2:28.14 3:9.38 4:5 5:1 6:0.2';
      eq(r, [few, few, four, four, five, five, six]);
    },
  ),
  'strength follows stars, potential, levels, courage, class and the town’s buildings': inTown(
    0,
    async game => {
      const r = await game.evaluate(() => {
        const plain = { role: 'tank', star: 1, tier: 1, v: 1, lv: 1, hap: 50, rs: 50, eq: {} },
          of = more => {
            const s = stats({ ...plain, ...more });
            return [s.hp, s.atk, s.def];
          };
        const town = (forge, barracks) => {
          Object.assign(S.b, { forge, barracks });
          return of({});
        };
        const out = {
          plain: of({}),
          stars: [2, 3, 4, 5, 6].map(star => of({ star })[0]),
          potential: [0, 2, 3, 4].map(tier => of({ tier })[0]),
          level: [of({ lv: 2 })[0], of({ lv: 11 })[0]],
          // Someone promoted gets half of what a summoned champion of that star has more.
          promoted: of({ star: 3, born: 1 })[0],
          brave: [of({ rs: 69 })[0], of({ rs: 70 })[0]],
          happy: of({ hap: 80 })[0],
          roles: ['healer', 'damage', 'enhancer', 'sabotager'].map(role => of({ role })),
          classes: ['Archer', 'Mage', 'Brawler', 'Assassin', 'Necromancer'].map(cls =>
            of({ role: 'damage', cls }),
          ),
          forge: town(5, 0),
          barracks: town(0, 5),
        };
        return out;
      });
      eq(r, {
        plain: [120, 6, 3],
        stars: [192, 312, 504, 840, 1320],
        potential: [108, 132, 146, 168],
        level: [126, 180],
        promoted: 216,
        brave: [120, 126],
        happy: 132,
        roles: [
          [70, 4, 1],
          [60, 14, 1],
          [65, 7, 1],
          [60, 9, 1],
        ],
        classes: [
          [54, 13, 1],
          [48, 16, 1],
          [84, 13, 3],
          [45, 15, 1],
          [51, 14, 1],
        ],
        forge: [120, 8, 3],
        barracks: [156, 6, 3],
      });
    },
  ),
  'below 20 resolve a champion is fearful, from 70 determined; Emberlyn never is afraid': inTown(
    0,
    async game => {
      const r = await game.evaluate(() => {
        const at = (rs, legend) => [resolve({ rs, legend }).n, fearful({ rs, legend })].join(' ');
        return [
          [0, 19.9, 20, 39, 40, 69, 70, 100, undefined].map(rs => at(rs)),
          at(0, 'emberlyn'),
          at(90, 'emberlyn'),
        ];
      });
      eq(r, [
        [
          'Fearful true',
          'Fearful true',
          'Shaken false',
          'Shaken false',
          'Steady false',
          'Steady false',
          'Determined false',
          'Determined false',
          'Steady false',
        ],
        'Steady false',
        'Determined false',
      ]);
    },
  ),
  'the promotion rite asks for its level, essence and crystals, and always takes its price': inTown(
    1,
    async game => {
      const r = await game.evaluate(() => {
        const c = S.bench[0],
          out = {};
        const at = (star, fl, essence, crystals, more = {}) => {
          Object.assign(c, { star, rs: 50 }, more);
          delete c.born;
          setFloor(c, fl);
          S.res.essence = essence;
          S.manaCrystals = crystals;
          return tryPromote(c);
        };
        // One short of each thing it asks for: nothing happens and nothing is paid.
        out.early = [1, 2, 3, 4, 5].map(s => {
          const { at: fl, cost } = PROMOTE[s];
          return [
            at(s, fl - 1, cost.essence, cost.crystals),
            at(s, fl, cost.essence - 1, cost.crystals),
            at(s, fl, cost.essence, cost.crystals - 1),
            S.res.essence,
            c.star,
          ];
        });
        out.top = [at(6, 100, 99999, 99999), S.res.essence];
        S.trip = { team: [c.name] };
        out.away = at(1, 20, 150, 1000);
        delete S.trip;
        RUN.busy = true;
        out.battle = at(1, 20, 150, 1000);
        RUN.busy = false;
        return out;
      });
      eq(r.early, [
        [null, null, null, 150, 1],
        [null, null, null, 300, 2],
        [null, null, null, 600, 3],
        [null, null, null, 1200, 4],
        [null, null, null, 2500, 5],
      ]);
      eq([r.top, r.away, r.battle], [[null, 99999], null, null], 'six stars; away; in a battle');
    },
  ),
  'the rite kills 3 in 100 of the one-star champions who try it, and fails 15 more': inTown(
    0,
    async game => {
      const r = await game.evaluate(() => {
        const out = {};
        // (At one star, where the owner's odds are 3 dead and 15 failed, and at five: 8 and 40.)
        for (const star of [1, 5]) {
          const { at, cost } = PROMOTE[star],
            n = { died: 0, failed: 0, rose: 0 },
            wrong = [];
          for (let i = 0; i < 2000; i++) {
            S.bench = [];
            S.fallen = [];
            const c = newcomer();
            Object.assign(c, { star, rs: 95 });
            delete c.legend;
            setFloor(c, at);
            Object.assign(S.res, { essence: cost.essence + 1 });
            S.manaCrystals = cost.crystals + 1;
            const { died, msg } = tryPromote(c),
              here = allC().includes(c);
            if (S.res.essence !== 1 || S.manaCrystals !== 1) wrong.push('the price');
            if (died === here || died !== S.fallen.some(f => f.n === c.name)) wrong.push('grave');
            if (!msg.includes(c.name)) wrong.push('no word of ' + c.name);
            if (died) n.died++;
            else if (c.star === star) {
              n.failed++;
              if (c.rs !== 95 || 'born' in c) wrong.push('failed, and changed');
            } else {
              n.rose++;
              if (c.star !== star + 1 || c.born !== star || c.rs !== 100) wrong.push('rose');
            }
          }
          out[star] = [Object.values(n), [...new Set(wrong)]];
        }
        return out;
      });
      eq([r[1][1], r[5][1]], [[], []], 'what each try leaves behind');
      ok(near(r[1][0], [3, 15, 82]), 'one star: ' + r[1][0]);
      ok(near(r[5][0], [8, 40, 52]), 'five stars: ' + r[5][0]);
    },
  ),
  'someone promoted twice keeps the star they were summoned at': inTown(1, async game => {
    const r = await game.evaluate(() => {
      const c = S.bench[0];
      for (const k in PROMOTE) PROMOTE[k].death = 0; // (the rite's danger is another case)
      Object.assign(c, { star: 1 });
      delete c.born;
      delete c.legend; // (whoever the dice summoned: a legend takes no rite)
      setFloor(c, 60);
      const seen = [];
      // (Only what a success leaves is asked for: no rite kills or fails here.)
      for (const s of [1, 2, 3]) PROMOTE[s].fail = PROMOTE[s].death = 0;
      for (let i = 0; i < 200 && c.star < 4 && allC().includes(c); i++) {
        S.res.essence = S.manaCrystals = 99999;
        tryPromote(c);
        if (c.star > 1) seen.push(c.star + ' born ' + c.born);
      }
      return [...new Set(seen)];
    });
    eq(r, ['2 born 1', '3 born 1', '4 born 1']);
  }),
  'champions from before each climbed for themselves keep the levels they had': inTown(
    3,
    async game => {
      const r = await game.evaluate(() => {
        const [a, b] = S.champs,
          [c] = S.bench;
        S.unlocked = 5;
        Object.assign(a, { lv: 2, xp: 9 });
        Object.assign(b, { lv: 9, xp: 9 });
        Object.assign(c, { lv: 2, xp: 9 });
        delete S.climbV;
        climbFix();
        const look = () => [a, b, c].map(x => [x.lv, x.fl, 'xp' in x]);
        const once = look();
        S.unlocked = 50;
        climbFix(); // (once only)
        return [once, look()];
      });
      const want = [
        [5, 4, false],
        [9, 8, false],
        [2, 1, false],
      ];
      eq(r, [want, want], 'the party had cleared four levels');
    },
  ),
};
