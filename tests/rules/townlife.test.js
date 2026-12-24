// Life in town (js/hold.js): the promises champions ask for, courting and marriage, quarrels and
// suppers, feasts, illness, and what the Town Journal's buttons cost and give.
const { withGame, eq } = require('./lib');

/* global A, B, C, onDay, alone, kept */
// A town of four at noon, everyone calm and in equal spirits: A, B and C, and one more.
function calm() {
  // (Time stands still but for what a case adds: a wait is then exactly as long as it says.)
  const now = Date.now();
  Date.now = () => now;
  Object.assign(globalThis, {
    onDay: (day, hour) => new Date(2026, 2, day, hour).getTime(),
    // Nobody but these in town.
    alone(...who) {
      S.champs = who;
      S.bench = [];
      lodgeFix();
      S.def.guards = [];
      S.plots = [];
      S.lodge.chefs = [];
      S.rel = {};
    },
    kept: c => !!c.life.quest?.done,
  });
  setWorld(onDay(3, 12));
  S.hapT = worldNow();
  S.manaCrystals = 0;
  portal().held = 0;
  Object.assign(S.res, { food: 20, wood: 20, stone: 20, herbs: 20 });
  S.rel = {};
  const all = allC();
  for (const c of all) {
    Object.assign(c, { hap: 50, rs: 50, soc: 50, pers: 'Calm', wish: [], memories: [] });
    c.life = { coin: 0, trust: 0, training: 0 };
  }
  [globalThis.A, globalThis.B, globalThis.C] = all;
}
const inTown = fn => () =>
  withGame({ seed: 'town life' }, async game => {
    await game.found(2);
    await game.evaluate(calm);
    await fn(game);
  });

module.exports = {
  'a promise kept pays 75 crystals once, and brings trust, reputation and resolve': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const look = () => [A.life.coin, A.life.trust, ledger().rep, A.rs, S.manaCrystals],
          out = {};
        A.pers = 'Stubborn';
        townAction('accept', A);
        townAction('claim', A);
        out.asked = [A.life.quest.kind, kept(A), ...look()];
        townAction('train', A);
        out.done = [kept(A), ...look()];
        townAction('claim', A);
        out.claimed = look();
        townAction('claim', A);
        townAction('accept', A);
        out.again = look();
        // Trust and reputation have their limits.
        A.life.trust = 19;
        ledger().rep = 99;
        delete A.life.quest.claimed;
        A.rs = 98;
        townAction('claim', A);
        out.most = look().slice(1, 4);
        return out;
      });
      eq(r, {
        asked: ['train', false, 0, 0, 0, 50, 0],
        done: [true, 0, 0, 0, 50, 0],
        claimed: [75, 3, 3, 55, 0],
        again: [75, 3, 3, 55, 0],
        most: [20, 100, 100],
      });
    },
  ),
  'turning a champion away costs a point of trust and reputation, once a day': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const look = () => [A.life.trust, ledger().rep],
          out = [];
        for (const day of [3, 3, 4]) {
          setWorld(onDay(day, 12));
          townAction('decline', A);
          out.push(look());
        }
        // Whoever has a promise already is not turned away.
        townAction('accept', B);
        townAction('decline', B);
        out.push([B.life.trust, ledger().rep]);
        A.life.trust = -20;
        ledger().rep = -100;
        setWorld(onDay(5, 12));
        townAction('decline', A);
        out.push(look());
        return out;
      });
      eq(r, [
        [-1, -1],
        [-1, -1],
        [-2, -2],
        [0, -2],
        [-20, -100],
      ]);
    },
  ),
  'every personality’s promise is kept by doing what it says, and by nothing else': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const deeds = {
          victory: () => legendAfter(A, true),
          train: () => townAction('train', A),
          visit: () => townAction('visit', A),
          room: () => townAction('room', A),
          garden: () => townAction('build', null, null, 'garden'),
          banner: () => townAction('build', null, null, 'banner'),
          festival: () => townAction('festival', B),
          meal: () => townMeal(A, B),
        };
        const wrong = [],
          asked = {};
        for (const pers of Object.keys(origins)) {
          const want = origins[pers][2];
          asked[pers] = want;
          for (const deed of Object.keys(deeds)) {
            S.journal = { rep: 0, news: [], decor: [], honors: [] };
            Object.assign(S.res, { food: 20, wood: 20, stone: 20 });
            A.pers = pers;
            A.life = { coin: 0, trust: 0, training: 0 };
            townAction('accept', A);
            legendAfter(A, false); // (a lost battle is no victory)
            deeds[deed]();
            if (kept(A) !== (deed === want)) wrong.push(pers + ': ' + deed);
          }
          // What the town or the champion has already is a promise kept as it is made.
          if (!['room', 'garden', 'banner'].includes(want)) continue;
          A.life = { coin: 0, trust: 0, training: 0, room: 'Fern' };
          S.journal.decor = ['garden', 'banner'];
          townAction('accept', A);
          if (!kept(A)) wrong.push(pers + ': has it already');
        }
        return [asked, wrong];
      });
      eq(r, [
        {
          Cheerful: 'festival',
          Brave: 'victory',
          Shy: 'meal',
          'Hot-headed': 'train',
          Calm: 'garden',
          Proud: 'banner',
          Kind: 'meal',
          Loner: 'room',
          Curious: 'visit',
          Stubborn: 'train',
        },
        [],
      ]);
    },
  ),
  'the dead come first in what a champion asks for, then three runs missed, then a rescuer': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const out = {},
          ask = () => {
            const { kind, who = '' } = ambition(A);
            return kind + (who === C.name ? ' of the rescuer' : who && ' of ' + who);
          };
        out.usual = ask();
        A.memories = [{ kind: 'rescue', who: C.name }];
        out.rescued = ask();
        A.memories = [{ kind: 'rescue', who: 'Someone gone' }];
        out.gone = ask();
        A.memories = [{ kind: 'rescue', who: C.name }];
        A.missedRuns = 2;
        out.twice = ask();
        A.missedRuns = 3;
        out.thrice = ask();
        A.grief = { n: 'Doran', h: 20 };
        out.unknown = ask(); // (nobody of that name is in the graveyard)
        S.fallen = [{ n: 'Doran', r: 'Tank', L: 1 }];
        out.grief = ask();
        // The service was held before the promise: it is kept as it is made.
        townAction('honor', null, null, 'Doran');
        townAction('accept', A);
        out.held = kept(A);
        return out;
      });
      eq(r, {
        usual: 'garden',
        rescued: 'meal of the rescuer',
        gone: 'garden',
        twice: 'meal of the rescuer',
        thrice: 'victory',
        unknown: 'victory',
        grief: 'honor of Doran',
        held: true,
      });
    },
  ),
  'a promised meal becomes a remembrance when the companion falls, and ends if they are dissolved':
    inTown(async game => {
      const r = await game.evaluate(() => {
        const meal = who => ({
          kind: 'meal',
          goal: 'Share a meal with ' + who.name,
          who: who.name,
        });
        const [, , , D] = allC();
        A.life.quest = meal(B);
        B.life.quest = meal(A);
        C.life.quest = meal(D);
        townMeal(A, C); // (not the companion either of them promised)
        const early = [kept(A), kept(C)];
        D.star = 3;
        synth([D.name]);
        const dissolved = [ambition(C).kind, C.life.quest || null];
        die(B, { L: 1, by: 'x' });
        const q = { ...A.life.quest },
          then = [q.kind, q.who === B.name, q.goal.includes('memorial'), kept(A)];
        const stories = ledger().honors.map(h => h.name === B.name && !h.held);
        townAction('honor', null, null, B.name);
        return { early, dissolved, then, stories, after: kept(A) };
      });
      eq(r, {
        early: [false, false],
        dissolved: ['garden', null],
        then: ['honor', true, true, false],
        stories: [true],
        after: true,
      });
    }),
  'best friends who are both free may court, and marry two days later at a bond of 75': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const out = {},
          bond = v => (S.rel = { [rk(A.name, B.name)]: v }),
          court = (x = A, y = B) => (townAction('court', x, y), x.life.partner === y.name),
          vow = () => (townAction('vows', A, B), [!!A.life.married, !!B.life.married]);
        bond(59);
        out.friends = court();
        bond(60);
        out.best = [court(), B.life.partner === A.name];
        relAdd(A.name, C.name, 90);
        relAdd(B.name, C.name, 90);
        out.third = [court(A, C), court(C, B)];
        bond(100);
        setWorld(onDay(4, 12));
        out.next = vow();
        setWorld(onDay(5, 12));
        bond(74);
        out.cooler = vow();
        bond(75);
        out.vows = vow();
        // After a death the other is free again.
        die(B, { L: 1, by: 'x' });
        out.widowed = [A.life.partner || '', !!A.life.married];
        relAdd(A.name, C.name, 90);
        out.anew = court(A, C);
        return out;
      });
      eq(r, {
        friends: false,
        best: [true, true],
        third: [false, false],
        next: [false, false],
        cooler: [false, false],
        vows: [true, true],
        widowed: ['', false],
        anew: true,
      });
    },
  ),
  'by themselves too, two people court at 7 in the evening and marry at 8, two days on': inTown(
    async game => {
      const r = await game.evaluate(() => {
        alone(A, B);
        const out = {},
          bond = v => (S.rel = { [rk(A.name, B.name)]: v }),
          pair = () => [A.life.partner === B.name && B.life.partner === A.name, !!A.life.married],
          hour = (day, h) => (socialHour(onDay(day, h)), pair());
        bond(59);
        out.friends = hour(3, 19);
        bond(60);
        out.early = hour(3, 18);
        out.best = hour(3, 19);
        bond(100);
        out.same = hour(3, 20);
        out.next = hour(4, 20);
        bond(74);
        out.cooler = hour(5, 20);
        bond(75);
        out.vows = hour(6, 20);
        // Those whose personalities clash do not start courting.
        A.life = { coin: 0, trust: 0, training: 0 };
        B.life = { coin: 0, trust: 0, training: 0 };
        A.pers = 'Hot-headed';
        B.pers = 'Proud';
        out.clash = hour(7, 19);
        return out;
      });
      eq(r, {
        friends: [false, false],
        early: [false, false],
        best: [true, false],
        same: [true, false],
        next: [true, false],
        cooler: [true, false],
        vows: [true, true],
        clash: [false, false],
      });
    },
  ),
  'supper with someone else’s husband or wife costs a little, only between friends': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const set = bond => {
            S.rel = { [rk(A.name, B.name)]: bond };
            townMeal(A, B);
            return relV(A.name, C.name);
          },
          alone = set(90);
        B.life.partner = C.name;
        C.life.partner = B.name;
        return [alone, set(29), set(30), (townMeal(C, B), relV(C.name, B.name))];
      });
      eq(r, [0, 0, -2, 0], 'what the one left out thinks of the guest');
    },
  ),
  'a talk brings two people a point closer, a clash at 5 pm sets them 3 apart': inTown(
    async game => {
      const r = await game.evaluate(() => {
        alone(A, B);
        const after = h => {
          S.rel = {};
          socialHour(onDay(4, h));
          return relV(A.name, B.name);
        };
        const talk = [12, 13, 17, 20, 21].map(after);
        A.pers = 'Hot-headed';
        B.pers = 'Proud';
        return [talk, [13, 17].map(after)];
      });
      eq(r, [
        [0, 1, 0, 1, 0],
        [1, -3],
      ]);
    },
  ),
  'the hours of a day: work from 7 to 6, training at 10 and 4, sleep from 10 to 6': inTown(
    async game => {
      const r = await game.evaluate(() => {
        alone(A, B);
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [A.name] };
        const does = c =>
          Array.from({ length: 24 }, (_, h) => (socialHour(onDay(4, h)), c.life.activity[0])).join(
            '',
          );
        B.life.training = 99.5;
        const days = [does(A), does(B)];
        return [...days, A.life.coin, A.life.training, B.life.training];
      });
      // Sleeping, Visiting friends, Eating, Working, Training.
      eq(r, [
        'SSSSSSVWWWWWWWWWWWEVVVSS',
        'SSSSSSVEVVTVVVVVTVEVVVSS',
        120, // (two days of work, 60 each)
        0,
        100,
      ]);
    },
  ),
  'a chill lasts four hours, every sixth morning; two herbs cure it, or a wound': inTown(
    async game => {
      const r = await game.evaluate(() => {
        alone(A);
        const out = {},
          ill = () => (A.life.illUntil || 0) > worldNow(),
          sixth = [1, 2, 3, 4, 5, 6].find(d => dayId(onDay(d, 8)) % 6 === 0);
        out.days = [0, 1, 2, 3, 4, 5, 6].filter(d => {
          delete A.life.illUntil;
          socialHour(onDay(sixth + d, 8));
          return !!A.life.illUntil;
        });
        out.hours = [7, 9].map(h => {
          delete A.life.illUntil;
          socialHour(onDay(sixth, h));
          return !!A.life.illUntil;
        });
        setWorld(onDay(sixth, 8));
        socialHour(worldNow());
        out.lasts = (A.life.illUntil - worldNow()) / 36e5;
        S.res.herbs = 1;
        townAction('treat', A);
        out.short = [ill(), S.res.herbs];
        S.res.herbs = 5;
        townAction('treat', A);
        out.cured = [ill(), S.res.herbs];
        A.recoveringUntil = worldNow() + 9;
        townAction('treat', A);
        out.wound = [A.recoveringUntil || 0, S.res.herbs];
        townAction('treat', A);
        out.healthy = S.res.herbs;
        return out;
      });
      eq(r, {
        days: [0, 6],
        hours: [false, false],
        lasts: 4,
        short: [true, 1],
        cured: [false, 3],
        wound: [0, 1],
        healthy: 1,
      });
    },
  ),
  'a feast costs 6 food, once a day, and cheers everyone at home by 4': inTown(async game => {
    const r = await game.evaluate(() => {
      const [, , , D] = allC(),
        look = () => [S.res.food, A.hap, B.hap, C.hap, D.hap, ledger().rep, A.life.trust];
      B.hap = 98;
      delete C.hap;
      S.trip = { team: [D.name] };
      S.res.food = 5;
      townAction('festival', A);
      const short = look();
      S.res.food = 14;
      townAction('festival', A);
      const feast = look();
      townAction('festival', B);
      const twice = look();
      setWorld(onDay(4, 12));
      townAction('festival', D); // (away: cannot host one)
      const away = look();
      townAction('festival', A);
      return { short, feast, twice, away, next: look() };
    });
    eq(r, {
      short: [5, 50, 98, null, 50, 0, 0],
      feast: [8, 54, 100, 54, 50, 1, 1],
      twice: [8, 54, 100, 54, 50, 1, 1],
      away: [8, 54, 100, 54, 50, 1, 1],
      next: [2, 58, 100, 58, 50, 2, 2],
    });
  }),
  'rivals make peace over 2 food: 10 points closer, once a day for either of them': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const look = () => [relV(A.name, B.name), S.res.food, ledger().rep];
        townAction('peace', A, B);
        const friends = look();
        S.rel = { [rk(A.name, B.name)]: -50, [rk(B.name, C.name)]: -50 };
        S.res.food = 1;
        townAction('peace', A, B);
        const hungry = look();
        S.res.food = 9;
        townAction('peace', A, B);
        const peace = look();
        townAction('peace', A, B);
        townAction('peace', C, B); // (B has made peace once today)
        const twice = [...look(), relV(B.name, C.name)];
        setWorld(onDay(4, 12));
        townAction('peace', B, A);
        return { friends, hungry, peace, twice, next: look() };
      });
      eq(r, {
        friends: [0, 20, 0],
        hungry: [-50, 1, 0],
        peace: [-40, 7, 1],
        twice: [-40, 7, 1, -50],
        next: [-30, 5, 2],
      });
    },
  ),
  'what the town builds in the square costs wood and stone, once': inTown(async game => {
    const r = await game.evaluate(() => {
      const out = {};
      for (const key of ['garden', 'banner', 'road', 'fountain']) {
        const [, wood, stone] = improvements[key];
        const build = (w, s) => {
          Object.assign(S.res, { wood: w, stone: s });
          townAction('build', null, null, key);
          return ledger().decor.includes(key);
        };
        out[key] = [
          (wood && build(wood - 1, stone)) || (stone && build(wood, stone - 1)) || false,
          build(20, 20),
          20 - S.res.wood,
          20 - S.res.stone,
          (build(20, 20), S.res.wood + S.res.stone),
          ledger().decor.filter(k => k === key).length,
        ];
      }
      return out;
    });
    eq(r, {
      garden: [false, true, 4, 2, 40, 1],
      banner: [false, true, 4, 0, 40, 1],
      road: [false, true, 2, 6, 40, 1],
      fountain: [false, true, 2, 8, 40, 1],
    });
  }),
  'the mapmaker’s hint leads to 25 crystals by the well, once, on that day only': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const out = [],
          all = () => S.manaCrystals + portal().held;
        for (let day = 3; day < 7; day++) {
          setWorld(onDay(day, 12));
          const before = all();
          townAction('cache', A);
          const early = all() - before;
          townAction('visit', A);
          townAction('visit', B);
          townAction('cache', B);
          townAction('cache', A);
          out.push([visitor()[0].split(' ')[0], early, all() - before]);
        }
        // The hint is no use the day after.
        while (visitor()[0].split(' ')[0] !== 'Iri') setWorld(worldNow() + 864e5);
        townAction('visit', A);
        const before = all();
        setWorld(worldNow() + 864e5);
        townAction('cache', A);
        return [out.sort((a, b) => a[2] - b[2]), all() - before];
      });
      eq(r[0].pop(), ['Iri', 0, 25]);
      eq(r[0].map(x => x.slice(1)).join(' '), '0,0 0,0 0,0', 'the other visitors');
      eq(r[1], 0, 'the next day');
    },
  ),
  'a nook for a room costs the town 3 wood, or the champion 20 crystals they can spare': inTown(
    async game => {
      const r = await game.evaluate(() => {
        alone(A, B, C);
        S.res.wood = 2;
        townAction('room', A);
        const short = !!A.life.room;
        S.res.wood = 5;
        townAction('room', A);
        townAction('room', A);
        const given = [!!A.life.room, S.res.wood];
        // From their own purse at 2 pm, once the tax put aside and tonight's bed are covered.
        const own = [39, 40].map(more => {
          B.life.coin = keepForTax(B, onDay(3, 14)) + more;
          socialHour(onDay(3, 13));
          socialHour(onDay(3, 14));
          return [!!B.life.room, keepForTax(B, onDay(3, 14)) + more - B.life.coin];
        });
        return { short, given, own, furniture: Object.values(S.furn).reduce((a, b) => a + b, 0) };
      });
      eq(r, {
        short: false,
        given: [true, 2],
        own: [
          [false, 0],
          [true, 20],
        ],
        furniture: 2,
      });
    },
  ),
  'the journal keeps the last 50 lines of news, the newest first': inTown(async game => {
    const r = await game.evaluate(() => {
      for (let i = 1; i <= 60; i++) reportTown('line ' + i);
      const n = ledger().news;
      return [n.length, n[0].line, n[49].line, n[0].day === dayId()];
    });
    eq(r, [50, 'line 60', 'line 11', true]);
  }),
};
