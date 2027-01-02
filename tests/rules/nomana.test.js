// There is no mana since 1 January 2027 (the owner's word; CLAUDE.md): a skill costs nothing and waits
// its own time. What is left of it nowhere comes back, and what a kept town had of it goes once.
const { withGame, eq, ok } = require('./lib'),
  { party } = require('../party');

module.exports = {
  'no skill has a price, every skill but a path’s plain blows waits, and nobody in a battle has mana':
    () =>
      withGame({ seed: 'nomana' }, async game => {
        await game.evaluate(`() => { (${party})(1, 1, [0, 1, 4]); startDungeon(1); }`);
        const r = await game.evaluate(() => {
          const rows = {
              ...{ ...HEAL_SKILLS, ...DPS_SKILLS, ...TANK_SKILLS, ...SUPPORT_USE, ...PATH_SKILLS },
              ...Object.fromEntries(Object.values(MAGE_SPELLS).flat().map(k => [k.n, k])), // prettier-ignore
              ...{ bubble: RAID.bubble, bash: RAID.bash, taunt: RAID.skill.tank },
            },
            deep = o =>
              Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? [k, ...deep(v)] : [k])); // prettier-ignore
          for (let i = 0; i < 100; i++) raidStep(0.05);
          return {
            n: Object.keys(rows).length,
            priced: Object.keys(rows).filter(k => 'mp' in rows[k]),
            free: Object.keys(rows).filter(k => rows[k].job !== 'strike' && !(rows[k].cd > 0)),
            raid: deep(RAID).filter(k => /^mp|mana/i.test(k)),
            units: R.units.concat(R.clones).flatMap(u => Object.keys(u).filter(k => /^mp|^mmax/.test(k))), // prettier-ignore
            potions: POTIONS,
          };
        });
        ok(r.n > 60, 'many skills: ' + r.n);
        eq([r.priced, r.raid, r.units], [[], [], []], 'a price, a number of it, or any of it');
        eq(r.free, [], 'skills that do not wait');
        eq(r.potions, ['potionS', 'potion', 'potionL'], 'the potions there are');
      }),

  'no word of the game speaks of mana, but for mana crystals, the money': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const said = [],
          look = (v, at) => {
            if (typeof v === 'string') {
              // (But for the one line that tells a kept town what it was paid for its potions.)
              if (!at.endsWith('.save.manaPaid') && /\bmana\b(?! crystal)|tonic/i.test(v))
                said.push(at + ': ' + v);
            } else if (v && typeof v === 'object') for (const k in v) look(v[k], at + '.' + k);
          };
        look(
          { TEXT, HEAL_SKILLS, DPS_SKILLS, TANK_SKILLS, MAGE_SPELLS, DESC, PATHS, PATH_SKILLS },
          '',
        );
        look({ CONSUMABLE, BASES, BLD, PATH_CLASSES }, '');
        return said;
      });
      eq(r, [], 'said');
    }),

  'a kept town’s mana potions are paid for once at their usual price, wherever they were; all else stays':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          const coat = { k: 'chest', p: 1, n: 'C' },
            s = {
              manaCrystals: 50,
              res: { food: 3, potion: 2, tonicS: 4, tonic: 1, tonicL: 2 },
              stash: [{ k: 'tonic', q: 2 }, coat],
              champs: [{ inv: [{ k: 'tonicL', q: 1 }, { k: 'potion', q: 2 }, null] }],
              bench: [
                { inv: [coat, { k: 'tonicS', q: 5 }] },
                {},
                { name: 'Bram', inv: [{ k: 'tonicL', q: 9 }] },
              ],
              // (Fell as the app was closed: what they carried goes with them.)
              slain: [{ n: 'Bram' }],
              plots: [null, { k: 'farm' }],
            };
          dropMana(s);
          const once = JSON.parse(JSON.stringify(s));
          dropMana(s);
          return [once, JSON.stringify(s) === JSON.stringify(once)];
        });
        const coat = { k: 'chest', p: 1, n: 'C' };
        eq(
          r[0],
          {
            // (Small 4 + 5 at 150, regular 1 + 2 at 400, large 2 + 1 at 1,000.)
            manaCrystals: 50 + 5550,
            res: { food: 3, potion: 2 },
            stash: [coat],
            champs: [{ inv: [null, { k: 'potion', q: 2 }, null] }],
            bench: [{ inv: [coat, null] }, {}, { name: 'Bram', inv: [null] }],
            slain: [{ n: 'Bram' }],
            plots: [null, { k: 'farm' }],
            manaPaid: 5550,
          },
          'what is left',
        );
        ok(r[1], 'a second time changes nothing');
      }),

  'mana potions still in the making are given up, and pay back what the unfinished ones cost': () =>
    withGame(async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        S.v = 15;
        S.manaCrystals = 50;
        S.res.herbs = 1;
        S.plots[0] = { k: 'apoth', l: 2, hp: 50, w: [] };
        S.plots[1] = { k: 'apoth', l: 2, hp: 50, w: [] };
        S.plots[0].brew = { k: 'tonic', n: 2, h: 3, paid: { crystals: 300, herbs: 5 } };
        S.plots[1].brew = { k: 'potionS', n: 2, h: 3, paid: { crystals: 105, herbs: 2 } };
        localStorage.removeItem('skyhold-good');
        localStorage.setItem('skyhold', JSON.stringify(S));
        const s = load();
        return [saveProblem, s.v, s.manaCrystals, s.res.herbs, s.plots.slice(0, 2).map(p => p.brew)]; // prettier-ignore
      });
      const kept = { k: 'potionS', n: 2, h: 3, paid: { crystals: 105, herbs: 2 } };
      eq(r, [null, 17, 650, 11, [null, kept]], 'the town as it opens');
    }),

  'what a party carries of them on a trip is paid for once as the town opens, as what the town holds is':
    () =>
      withGame({ seed: 'old-bags' }, async game => {
        await game.found(2);
        const r = await game.evaluate(() => {
          S.res.food = S.res.wood = 60;
          fight(1, {});
          // (As a version with mana left it: the trip keeps a copy of everybody, bags and all.)
          S.v = 15;
          Object.assign(S, { manaCrystals: 50 });
          Object.assign(S.res, { tonicS: 1, tonicL: 1 });
          S.champs[0].inv[0] = { k: 'tonic', q: 2 };
          S.champs[1].inv[0] = { k: 'tonicS', q: 3 };
          save();
          const raw = JSON.stringify({ ...JSON.parse(localStorage.getItem('skyhold')), v: 15 }),
            open = text => {
              localStorage.removeItem('skyhold-good');
              localStorage.setItem('skyhold', text);
              setS(load());
              recoverMist();
              finishLoad();
              const all = JSON.stringify([S.res, allC(), trip().units.map(u => u.c)]);
              return [saveProblem, S.manaCrystals, S.manaPaid, /tonic/.test(all)];
            },
            first = open(raw);
          delete S.manaPaid; // (told: js/main.js)
          save();
          return [first, open(localStorage.getItem('skyhold'))];
        });
        // 150 + 1,000 in the store, 2 at 400 and 3 at 150 in the bags.
        eq(
          r,
          [
            [null, 2450, 2400, false],
            [null, 2450, null, false],
          ],
          'the town, twice opened',
        );
      }),

  'a party out in the Mist goes on without mana, and without the potions for it': () =>
    withGame({ seed: 'old-trip' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = S.res.wood = 60;
        S.champs[0].inv[1] = { k: 'potion', q: 1 };
        fight(1, {});
        // (As a version with mana left it.)
        const run = trip();
        for (const u of run.units) Object.assign(u, { mp: 60, mmax: 100, mpWas: 60 });
        run.units[0].c.inv[0] = { k: 'tonic', q: 2 };
        run.used = { tonicS: 1, potion: 1 };
        const hp = run.units.map(u => u.hp);
        manaGone(run);
        return {
          mana: run.units.flatMap(u => Object.keys(u).filter(k => /^mp|^mmax/.test(k))),
          bag: run.units[0].c.inv.slice(0, 2),
          used: run.used,
          same: run.units.every((u, i) => u.hp === hp[i]),
        };
      });
      eq(r, {
        mana: [],
        bag: [null, { k: 'potion', q: 1 }],
        used: { potion: 1 },
        same: true,
      });
    }),
};
