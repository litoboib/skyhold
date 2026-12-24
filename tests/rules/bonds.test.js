// What best friends do together, how grief passes, and life at the inn: its kitchen, its upgrades,
// what champions wish for, and the hours the town catches up on (js/relationships.js, js/lodge.js).
const { withGame, eq, ok } = require('./lib');

const inTown = (n, fn) => () =>
  withGame({ seed: 'bonds' }, async game => {
    await game.found(n);
    await game.evaluate(() => {
      for (const c of allC())
        Object.assign(c, { hap: 50, rs: 50, soc: 50, pers: 'Kind', memories: [] });
      S.rel = {};
    });
    await fn(game);
  });

module.exports = {
  'nobody joins a party with a rival in it, nor while too afraid, in jail or away; anyone else may':
    () =>
      withGame({ seed: 'join' }, async game => {
        await game.found(3);
        const r = await game.evaluate(() => {
          const c = S.bench[0],
            a = S.champs[0],
            out = {},
            // What the player is told, with this feeling between c and the first of the party.
            asked = (feeling, more = {}) => {
              S.rel = {};
              relAdd(c.name, a.name, feeling);
              Object.assign(c, { rs: 50, ...more });
              return [noParty(c), noParty(c, a)];
            };
          delete c.legend;
          out.fine = asked(0);
          out.sour = asked(-29);
          out.rivals = asked(-30);
          out.brave = asked(0, { rs: 20 });
          out.afraid = asked(0, { rs: 19 });
          c.rs = 50;
          S.trip = { team: [c.name] };
          out.away = asked(0);
          delete S.trip;
          c.jail = { debt: 7, at: worldNow() + DAY };
          out.jail = asked(0);
          return {
            out,
            c: c.name,
            a: a.name,
            away: t('trip.isOut', { name: c.name }),
            jail: t('jail.isIn', { name: c.name }),
          };
        });
        const { fine, sour, rivals, brave, afraid, away, jail } = r.out;
        eq([fine, sour, brave], Array(3).fill(['', '']), 'they may');
        ok(rivals[0].includes('rival') && rivals[0].includes(r.a), 'a rival: ' + rivals[0]);
        eq(rivals[1], '', 'in the place of that rival, they may');
        ok(afraid[0].includes(r.c) && afraid[0].includes('afraid'), 'too afraid: ' + afraid[0]);
        eq(away[0], r.away, 'away');
        eq(jail[0], r.jail, 'in jail');
      }),

  'best friends now and then share a meal, spar or swear an oath, and both remember it': inTown(
    3,
    async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = allC(),
          key = rk(a.name, b.name),
          seen = {},
          HOURS = 6000;
        let times = 0;
        const reset = v => {
          for (const x of [a, b]) Object.assign(x, { hap: 50, rs: 50, memories: [] });
          S.rel = { [key]: v, [rk(a.name, c.name)]: 59 };
        };
        for (let i = 0; i < HOURS; i++) {
          reset(60);
          S.evts = [];
          bfEvents();
          if (!S.evts.length) continue;
          times++;
          const [e] = S.evts,
            kind = a.memories[0].kind,
            both = b.memories[0].kind === kind && b.memories[0].who === a.name,
            told = e.txt === S.evNew && e.txt.includes(a.name) && e.txt.includes(b.name);
          seen[kind] = [a.hap, b.hap, a.rs, b.rs, S.rel[key], both && told];
        }
        // Moods and resolve stop at 100; someone in jail is not there for it.
        const top = new Set();
        for (let i = 0; i < 1000; i++) {
          reset(95);
          for (const x of [a, b]) Object.assign(x, { hap: 95, rs: 95 });
          bfEvents();
          top.add(Math.max(a.hap, b.hap, a.rs, b.rs, S.rel[key]));
        }
        b.jail = { at: worldNow() + 9e9, debt: 5 };
        S.evts = [];
        reset(100);
        for (let i = 0; i < 1000; i++) bfEvents();
        const jailed = S.evts.length;
        delete b.jail;
        for (let i = 0; i < 6000; i++) bfEvents();
        return [
          [seen.feast, seen.spar, seen.swore],
          times / HOURS,
          Math.max(...top),
          jailed,
          S.evts.length,
        ];
      });
      eq(
        r[0],
        [
          [60, 60, 50, 50, 60, true],
          [50, 50, 50, 50, 70, true],
          [50, 50, 58, 58, 60, true],
        ],
        'after a meal, a spar and an oath: mood, mood, resolve, resolve, bond',
      );
      ok(r[1] > 0.014 && r[1] < 0.026, 'about one hour in fifty: ' + r[1]);
      eq(r.slice(2), [100, 0, 30], 'the most; while one is in jail; how many are remembered');
    },
  ),
  'a memorial makes grief pass twice as fast, half as much more a level, and gives courage': inTown(
    1,
    async game => {
      const r = await game.evaluate(() => {
        const [a, b] = allC(),
          hour = level => {
            S.plots[0] = level ? { k: 'memorial', l: level, hp: 100, w: [] } : null;
            calcB();
            a.grief = { n: 'x', h: 20 };
            a.rs = 50;
            b.rs = 50;
            griefHour();
            return [20 - a.grief.h, a.rs, b.rs];
          };
        const out = [0, 1, 2, 3].map(hour);
        a.grief.h = 1;
        a.rs = 99.5;
        griefHour();
        S.plots[0].hp = 0; // (a wrecked one is of no help)
        calcB();
        b.grief = { n: 'x', h: 20 };
        griefHour();
        return [out, [!!a.grief, a.rs], b.grief.h];
      });
      eq(r, [
        [
          [1, 50, 50],
          [2, 51, 50],
          [2.5, 51, 50],
          [3, 51, 50],
        ],
        [false, 100],
        19,
      ]);
    },
  ),
  'guests grow closer to those in their own wing, and the cooks to each other': inTown(
    8,
    async game => {
      const r = await game.evaluate(() => {
        const all = allC(),
          v = (a, b) => Math.round(relV(a.name, b.name) * 100) / 100;
        S.def.guards = [];
        S.lodge.lv = 2;
        S.lodge.rooms = [];
        S.lodge.chefs = [];
        lodgeFix();
        const [a, b, c, d, e, f] = all;
        S.lodge.rooms[0] = a.name;
        S.lodge.rooms[4] = b.name;
        S.lodge.rooms[5] = c.name;
        S.lodge.rooms[9] = d.name;
        S.lodge.chefs = [e.name, f.name];
        relHour();
        const out = [v(a, b), v(c, d), v(b, c), v(e, f), v(a, e)];
        // Who is gone is forgotten in it; the living are not.
        S.rel['Nobody|' + a.name] = 9;
        S.rel[a.name + '|Nobody'] = 9;
        const had = Object.keys(S.rel).length;
        relFix();
        return [out, had - Object.keys(S.rel).length];
      });
      eq(r, [[0.4, 0.4, 0, 0.4, 0], 2]);
    },
  ),
  'the inn grows for wood, stone and 600 crystals a level, up to level 5, while undamaged': inTown(
    1,
    async game => {
      const r = await game.evaluate(() => {
        const L = S.lodge,
          out = [];
        S.tripsHome = 99;
        const full = () => {
          S.manaCrystals = 9000;
          Object.assign(S.res, { wood: 9000, stone: 9000 });
        };
        full();
        L.hp--;
        out.push(['damaged', lodgeRaise(), L.lv]);
        L.hp++;
        for (let i = 0; i < 5; i++) {
          full();
          const up = lodgeRaise(),
            paid = [9000 - S.res.wood, 9000 - S.res.stone, 9000 - S.manaCrystals];
          out.push([up, L.lv, ...paid, L.hp, L.hp === lodgeMax(L), L.rooms.length, L.chefs.length]);
        }
        // One crystal short, or one trip.
        L.lv = 1;
        L.hp = 200;
        full();
        S.manaCrystals = 599;
        out.push(['short', lodgeRaise()]);
        full();
        S.tripsHome = 2;
        out.push(['trips', lodgeRaise()]);
        delete S.tripsHome;
        out.push(['no trips', lodgeRaise(), L.lv, S.manaCrystals]);
        return out;
      });
      eq(r, [
        ['damaged', false, 1],
        [true, 2, 200, 140, 600, 300, true, 10, 2],
        [true, 3, 400, 280, 1200, 400, true, 15, 3],
        [true, 4, 600, 420, 1800, 500, true, 20, 4],
        [true, 5, 800, 560, 2400, 600, true, 25, 5],
        [false, 5, 0, 0, 0, 600, true, 25, 5],
        ['short', false],
        ['trips', false],
        ['no trips', false, 1, 9000],
      ]);
    },
  ),
  'a cook feeds five, and one more for every two levels of cooking': inTown(2, async game => {
    const r = await game.evaluate(() => {
      const c = S.champs[0];
      S.lodge.chefs = [c.name];
      // (24 hours of work make a level, up to 10.)
      const feeds = [0, 47, 48, 95, 96, 215, 216, 9000].map(h => {
        c.sk = { cook: h };
        return [jLv(c, 'cook'), chefCap()];
      });
      S.lodge.chefs = [null];
      return [feeds, chefCap()];
    });
    eq(r, [
      [
        [1, 5],
        [2, 5],
        [3, 6],
        [4, 6],
        [5, 7],
        [9, 9],
        [10, 9],
        [10, 9],
      ],
      0,
    ]);
  }),
  'a champion wishes for two things they like, in the room they think of as theirs': inTown(
    3,
    async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = allC(),
          wrong = [];
        S.def.guards = [{ n: b.name }];
        S.plots[2] = { k: 'smithy', l: 1, hp: 100, w: [a.name] };
        for (const pers in WISH.likes) {
          delete c.wish;
          c.pers = pers;
          const got = wishes(c).map(w => w.f);
          if (got.length !== 2 || got[0] === got[1]) wrong.push(pers + ': ' + got);
          if (!got.every(f => WISH.likes[pers].includes(f))) wrong.push(pers + ' got ' + got);
          if (wishes(c).map(w => w.f) + '' !== got + '') wrong.push(pers + ' changed their mind');
        }
        a.wish = b.wish = c.wish = ['lamp', 'rug'];
        S.decor = { 2: [{ f: 'lamp' }], guard: [{ f: 'rug' }], lodge: [] };
        return [wrong, [a, b, c].map(x => wishes(x).map(w => [w.k, w.ok]))];
      });
      eq(r, [
        [],
        [
          [
            [2, true],
            [2, false],
          ],
          [
            ['guard', false],
            ['guard', true],
          ],
          [
            ['lodge', false],
            ['lodge', false],
          ],
        ],
      ]);
    },
  ),
  'the town catches up on the hours it missed, one by one, and on three days at most': inTown(
    1,
    async game => {
      const r = await game.evaluate(() => {
        const c = S.champs[0],
          now = Date.now();
        Date.now = () => now; // (the world's clock stands still)
        const start = new Date(2026, 2, 3, 6, 30).getTime();
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [c.name] };
        const lives = hours => {
          setWorld(start + hours * 36e5);
          S.hapT = start;
          c.wx = 0;
          c.life = { coin: 5000, trust: 0, training: 0, room: 'Fern' };
          const more = hapTick();
          return [more, c.wx, (worldNow() - S.hapT) / 6e4, c.life.coin - 5000];
        };
        delete S.hapT;
        const first = [hapTick(), S.hapT === worldNow()];
        S.lodge.chefs = [null];
        return [first, lives(0.9), lives(1), lives(5.5), lives(24), lives(72), lives(200.5)];
      });
      // Whether any hour passed, the hours worked, the minutes left over, and the purse: 60 a day
      // worked, 20 a night.
      eq(r, [
        [false, true],
        [false, 0, 54, 0],
        [true, 1, 0, 0],
        [true, 5, 30, 0],
        [true, 24, 0, 40],
        [true, 72, 0, 120],
        [true, 72, 0, 120],
      ]);
    },
  ),
};
