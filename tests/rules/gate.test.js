// The Wildgate is closed (js/gatehome.js): what a save from before keeps, and who comes home.
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');

/* global opened */
// opened(patch) loads a save made just before the gate closed, with these fields on top, as
// js/main.js does, twice over (the second time from what the first one saved). It says what the
// stores hold each time, and what the player was told.
const OLD = path.join(__dirname, '../saves/2026-12-23-d9f7c88.json');
const old = fn =>
  withGame({ seed: 'gate' }, async game => {
    await game.evaluate(
      raw => {
        const now = Date.now();
        Date.now = () => now;
        const start = text => {
          localStorage.removeItem('skyhold-good');
          localStorage.setItem('skyhold', text);
          setS(load());
          const told = gateHome();
          for (const f of [lodgeFix, hpFix, defFix, jobFix]) f();
          finishLoad();
          save();
          return {
            told,
            res: { ...S.res },
            mats: { ...S.mats },
            ing: { ...S.ing },
            news: (S.journal?.news || []).filter(n => /Wildgate/.test(n.line)).length,
            left: ['exp', 'lastExp', 'expNew'].filter(k => k in S),
            out: allC().filter(c => isOut(c.name)).length,
          };
        };
        globalThis.opened = patch => {
          const s = JSON.parse(raw);
          Object.assign(s, patch(s));
          return [start(JSON.stringify(s)), start(localStorage.getItem('skyhold'))];
        };
      },
      fs.readFileSync(OLD, 'utf8'),
    );
    await fn(game);
  });

module.exports = {
  'a team out in an old save whose champions the town no longer has brings nothing home': () =>
    old(async game => {
      const [was, [a, b]] = await game.evaluate(() => {
        /** @type {any} */
        let was;
        const got = opened(s => {
          was = { ...s.res };
          delete s.lastExp;
          return { exp: { team: ['Nobody'], z: 'su1', start: s.wt - 72e5, end: s.wt + 36e5 } };
        });
        return [was, got];
      });
      eq([a.res.wood, a.res.herbs, a.mats.amber], [was.wood, was.herbs, undefined], 'the stores');
      ok(a.told && !/came home|Nobody/.test(a.told), 'only that the gate is closed: ' + a.told);
      eq([a.left, a.out, b.told], [[], 0, ''], 'told once, and nobody is still out');
    }),

  'a team still out in an old save comes home once, with what it found until then': () =>
    old(async game => {
      const [was, [a, b]] = await game.evaluate(() => {
        const h = 36e5;
        /** @type {any} */
        let was;
        const got = opened(s => {
          const [c, d] = s.bench.length > 1 ? s.bench : s.champs;
          Object.assign(c, { role: 'tank', star: 1, gs: { mine: 12 } });
          delete c.cls;
          Object.assign(d, { role: 'healer', star: 3 });
          delete d.cls;
          was = { ...s.res };
          // Two hours into the three they set out for.
          const exp = { team: [c.name, d.name], z: 'sp2', start: s.wt - 2 * h, end: s.wt + h };
          return { exp, lastExp: '', mats: { glowcap: 3, pelt: 1 }, ing: { rye: 4 } };
        });
        return [was, got];
      });
      // An hour of mining is 5 stone and 2.5 ore, a tank 1.4 times that, 10% more for each level
      // of the skill (12 hours: two) and 5% for each star: 2 × (1.4 × 1.2 + 1.1) = 5.56 hours' worth.
      eq([a.res.stone - was.stone, a.res.ore - was.ore], [28, 14], 'stone and ore');
      eq(a.mats, { glowcap: 5, pelt: 1 }, 'the rare material, beside those in the stores');
      eq(a.ing.rye, 4, 'the pantry is kept');
      ok(Object.keys(a.ing).length > 1, 'and has what they gathered');
      for (const k of ['wood', 'food', 'herbs', 'potion']) eq(a.res[k], was[k] ?? 0, k);
      ok(/Mossy Grotto.*28 stone.*Wildgate is closed/.test(a.told), a.told);
      eq([a.news, a.left, a.out], [1, [], 0], 'the news says it, and they are home');
      eq(b, { ...a, told: '' }, 'loaded again, nothing more is given or said');
    }),

  'every area gives what fits its land and season, and never more than an open gate allowed': () =>
    old(async game => {
      const bad = await game.evaluate(() => {
        const b = [];
        for (const z in AREAS) {
          const [name, season, land, rare] = AREAS[z];
          let was = {},
            team = 0;
          // A team that was due home long ago, from a save with an absurd start.
          const [r] = opened(s => {
            was = { ...s.res };
            const names = [...s.champs, ...s.bench].slice(0, 3).map(c => c.name);
            team = names.length;
            return { exp: { team: names, z, start: s.wt - 9e9, end: s.wt - 1 }, mats: {}, ing: {} };
          });
          const more = ['wood', 'stone', 'herbs', 'ore'].filter(k => r.res[k] > (was[k] || 0));
          const want = { forest: 'wood,herbs', cave: 'stone,ore', plains: 'wood,herbs' }[land];
          if (more.join() !== want) b.push(name + ' gave ' + more);
          // (3 hours, at most 6 an hour, twice that for the best of the best)
          if (more.some(k => r.res[k] - (was[k] || 0) > team * 3 * 12)) b.push(name + ' too much');
          if (Object.keys(r.mats).join() !== rare || !RARES[rare].n) b.push(name + ' rare');
          for (const k in r.ing) {
            const I = INGREDIENTS[k];
            if ((I.land && I.land !== land) || (I.season && !I.season.includes(season)))
              b.push(name + ' found ' + k);
          }
        }
        return b;
      });
      eq(bad, [], 'all twelve');
    }),

  'an unread report is still told, and a town that never used the gate hears nothing of it': () =>
    old(async game => {
      const r = await game.evaluate(() => {
        const [read] = opened(() => ({ lastExp: 'Ada returned.', expNew: true })),
          [known] = opened(() => ({ lastExp: 'Ada returned.', expNew: false, exp: null })),
          [never] = opened(() => ({ exp: null }));
        return [read.told, known.told, [never.told, never.news, never.left]].concat([known.left]);
      });
      ok(/^Ada returned\. The Wildgate is closed/.test(r[0]), r[0]);
      ok(/^The Wildgate is closed/.test(r[1]), r[1]);
      eq(r.slice(2), [['', 0, []], []], 'nothing told');
    }),
};
