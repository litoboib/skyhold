// What counts as a damaged town (js/savecheck.js), part by part: the game reads these as it opens,
// and one that is not what it should be would stop it there. A damaged town is never kept as the
// good copy. (Bringing the good copy back is in recovery.test.js and keeping.test.js.)
const { withGame, eq } = require('./lib');

// A town with something in every part that is checked. Runs inside the game.
const rich = () => {
  const s = JSON.parse(JSON.stringify(S)),
    [a, b, c, d] = [...s.champs, ...s.bench],
    who = b.name;
  s.v = SAVE_V;
  Object.assign(a, { missedRuns: 2, restUntil: 5, tax: { at: 9, told: 1, hours: 3 } });
  a.life = { coin: 5, trust: 1, training: 2, quest: { kind: 'meal', goal: 'Eat', who } };
  a.memories = [
    { kind: 'win', floor: 1 },
    { kind: 'grief', who },
  ];
  a.inv[0] = { k: 'potion', q: 1 };
  a.eq.main.saga = { victories: 1, bearers: [who] };
  Object.assign(b, { jail: { at: 5, debt: 40 }, heals: ['x'], dskills: ['x'], wish: ['lamp'] });
  delete b.tax;
  c.owes = 7;
  s.journal = { rep: 1, news: [{ day: 3, line: 'x' }], decor: ['garden'], honors: [{ name: who }] };
  s.dayWins = { day: 3, n: 1 };
  s.market = { food: { level: 0.5, at: 4 } };
  s.portal = { held: 3 };
  s.manaCrystals = 4;
  s.stash = [{ k: 'chest', p: 1, n: 'x' }];
  s.plots[0] = { k: 'farm', l: 2, w: [d.name] };
  s.slain = [{ n: who, L: 1 }];
  s.trip = { team: [a.name] };
  s.tripReport = { home: [who], fallen: [], gear: ['x'], notes: ['x'] };
  s.quarter = { day: 1, homes: [{ who: [who], day: 1 }, null] };
  s.def.guards = [{ n: who }];
  s.posts = [{ n: who, at: 'guard' }];
  s.exp = { team: [who], z: 'x', start: 1, end: 2 };
  s.lodge = { lv: 1, rooms: [who], chefs: [null], hp: 9 };
  return s;
};
// Each part (a path from the town) and what it must not be. 'gone' takes it out of the town.
const TEXT = [3, {}, null],
  NUMBER = ['3', null],
  LIST = ['x', { 0: 'x' }, 3],
  BAD = {
    v: [-1, 0.5, 'x'],
    res: [null, [], 3, 'gone'],
    'res.wood': [...NUMBER, 'gone'],
    'res.herbs': NUMBER,
    manaCrystals: [-1, 'x'],
    portal: [[], 3],
    'portal.held': [-1, ...NUMBER],
    unlocked: [0, 1.5, 101, ...NUMBER],
    'journal.rep': NUMBER,
    'journal.decor.0': TEXT,
    'journal.news': LIST,
    'journal.news.0.line': TEXT,
    'journal.news.0.day': [0.5, 1e8, -1e8, ...NUMBER],
    'journal.honors.0': TEXT,
    'journal.honors.0.name': TEXT,
    'dayWins.day': [0.5, 1e17, ...NUMBER],
    'dayWins.n': [0.5, ...NUMBER],
    market: [[3], 3],
    'market.food': TEXT,
    'market.food.at': NUMBER,
    'market.food.level': [-0.1, 1.1, 'x'],
    champs: [null, ...LIST],
    bench: LIST,
    'champs.0.name': TEXT,
    'champs.0.role': ['king', 'toString', null],
    'champs.0.star': [0, 7, 1.5, '3', null],
    'champs.0.tier': [-1, 5, 1.5, '3', null],
    'champs.0.life': [3, [], 'x'],
    'champs.0.life.coin': NUMBER,
    'champs.0.life.trust': NUMBER,
    'champs.0.life.training': NUMBER,
    'champs.0.life.quest': [3, 'x'],
    'champs.0.life.quest.goal': TEXT,
    'champs.0.life.quest.kind': TEXT,
    'champs.0.missedRuns': [0, 4, '2'],
    'champs.0.restUntil': ['x'],
    'champs.0.tax': [3, 'x', []],
    'champs.0.tax.at': NUMBER,
    'champs.0.tax.told': ['x'],
    'champs.0.tax.hours': ['x'],
    'champs.1.jail': [3, 'x'],
    'champs.1.jail.at': NUMBER,
    'champs.1.jail.debt': [-1, ...NUMBER],
    'champs.2.owes': [-1, 'x'],
    'champs.0.memories': [...LIST, Array(7).fill({ kind: 'wait' })],
    'champs.0.memories.0': [3, null, { kind: 'dream' }, { kind: 'wait', who: 3 }],
    'champs.0.memories.0.floor': [0, 101, 'x', null],
    'champs.0.memories.1.who': TEXT,
    'champs.0.inv': LIST,
    'champs.0.inv.0': [3, { k: 3 }],
    'champs.0.eq': [3, 'x', []],
    'champs.0.eq.main': [3, { p: 1 }],
    'champs.0.eq.main.saga': [3, { bearers: [] }, { victories: 1 }],
    'champs.0.eq.main.saga.bearers.0': TEXT,
    'champs.1.heals': [...LIST, [3]],
    'champs.1.dskills': [...LIST, [3]],
    'champs.1.wish': [...LIST, [3]],
    stash: [...LIST, [null]],
    plots: LIST,
    'plots.0': [3, 'x', {}],
    'plots.0.k': ['castle', 'toString', null],
    'plots.0.l': [0, 11, 1.5, '2', null],
    'plots.0.w': [...LIST, [3]],
    slain: LIST,
    'slain.0.n': TEXT,
    'slain.0.L': [0.5, ...NUMBER],
    trip: [3, 'x', []],
    'trip.team': [null, ...LIST, [3]],
    tripReport: [3, 'x', []],
    'tripReport.home': [null, ...LIST, [3]],
    'tripReport.fallen': [null, ...LIST],
    'tripReport.gear': [null, ...LIST, [3]],
    'tripReport.notes': [null, ...LIST],
    lodge: [3, 'x', {}],
    'lodge.lv': [0, 6, 1.5, '1', null],
    'lodge.rooms': [null, ...LIST],
    'lodge.chefs': [null, ...LIST],
    quarter: [3, 'x'],
    'quarter.homes': [null, ...LIST],
    'quarter.homes.0': [3, 'x', {}],
    'quarter.homes.0.who': [null, ...LIST, [3]],
    'def.guards': [null, ...LIST],
    'def.guards.0': TEXT,
    'def.guards.0.n': TEXT,
    posts: LIST,
    'posts.0.n': TEXT,
    'posts.0.at': TEXT,
    'exp.team': [null, ...LIST, [3]],
    'exp.z': TEXT,
    'exp.start': NUMBER,
    'exp.end': NUMBER,
    ...Object.fromEntries(
      ['used', 'skins', 'firstDone', 'towns', 'fallen', 'evts', 'wlog'].map(k => [k, LIST]),
    ),
    ...Object.fromEntries(
      ['b', 'seen', 'rel', 'relics', 'ing', 'mats', 'decor', 'furn'].map(k => [k, [3, 'x', []]]),
    ),
  };

module.exports = {
  'every part of a town that is not what it should be is damage, and a sound town is not': () =>
    withGame({ seed: 'parts' }, async game => {
      await game.found(3);
      const r = await game.evaluate(
        `([rich, BAD]) => {
          const town = JSON.stringify(eval(rich)()),
            missed = [];
          for (const [path, values] of Object.entries(BAD))
            for (const bad of values) {
              const s = JSON.parse(town),
                keys = path.split('.'),
                last = keys.pop();
              let at = s;
              for (const k of keys) at = at[k];
              if (!(last in at) && !['b', 'skins'].includes(last) && at !== s) missed.push('no ' + path);
              if (bad === 'gone') delete at[last];
              else at[last] = bad;
              if (validIsland(s)) missed.push(path + ' ' + JSON.stringify(bad));
            }
          return [validIsland(JSON.parse(town)), missed];
        }`,
        ['(' + rich.toString() + ')', BAD],
      );
      eq(r, [true, []], 'the whole town is sound; the damage nobody noticed');
    }),
  'towns from before a part of the game was there are sound without it': () =>
    withGame({ seed: 'before' }, async game => {
      await game.found(1);
      const r = await game.evaluate(
        `rich => {
          const bad = [],
            needed = ['res', 'unlocked', 'champs'];
          for (const k of Object.keys(eval(rich)())) {
            const s = eval(rich)();
            delete s[k];
            // (A town with no version is from the first one, whose money was gold.)
            if (k === 'v') s.res.gold = 10;
            if (validIsland(s) === needed.includes(k)) bad.push(k);
          }
          const c = eval(rich)();
          for (const k of Object.keys(c.champs[0]))
            if (!['name', 'role', 'star', 'tier'].includes(k)) delete c.champs[0][k];
          return [bad, validIsland(c)];
        }`,
        '(' + rich.toString() + ')',
      );
      eq(r, [[], true]);
    }),
  'everything a champion can remember is sound in the save, and six memories are kept': () =>
    withGame({ seed: 'recall' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const [a, b] = S.champs,
          bad = [];
        const kinds = ['meal', 'grief', 'rescue', 'spar', 'feast', 'swore'];
        const events = [
          ...kinds.map(kind => ({ kind, who: b.name })),
          { kind: 'wait' },
          { kind: 'loss', floor: 1 },
          { kind: 'win', floor: 100 },
        ];
        for (const e of events) {
          remember(a, e);
          if (!save()) bad.push(e.kind);
          if (recall(e).includes('soc.recall')) bad.push('no words for ' + e.kind);
        }
        const last = a.memories.map(m => m.kind);
        // A second one of the same kind about the same person takes the first one's place.
        remember(a, { kind: 'feast', who: b.name });
        return [bad, last, a.memories.map(m => m.kind)];
      });
      eq(r, [
        [],
        ['win', 'swore', 'feast', 'spar', 'rescue', 'grief'],
        ['feast', 'win', 'swore', 'spar', 'rescue', 'grief'],
      ]);
    }),
};
