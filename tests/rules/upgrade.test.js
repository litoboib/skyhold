// Upgrading an older save to crystals as the only money (SAVE_STEPS 5 → 6 in js/core.js): it must
// never come out better off. Real older saves come back to the page in tests/saves.test.js.
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');

const SAVES = path.join(__dirname, '../saves'),
  read = f => JSON.parse(fs.readFileSync(path.join(SAVES, f), 'utf8')),
  // A save from just before the change, with these fields on top.
  before = patch => {
    const s = read('2026-12-22-a8d28f7.json');
    return Object.assign(s, { v: 5 }, patch(s));
  };
// Loads a save as text, twice over, and says what became of its money.
const load2 = (game, raw) =>
  game.evaluate(raw => {
    const once = text => {
      localStorage.removeItem('skyhold-good');
      localStorage.setItem('skyhold', text);
      const s = load();
      if (!s) return null;
      setS(s);
      buryLeft(); // (as js/main.js does)
      finishLoad();
      save();
      return {
        town: S.manaCrystals,
        portal: S.portal?.held,
        fell: !!S.fell,
        purses: allC().map(c => c.life?.coin || 0),
        gold: /gold(?!en)/i.test(JSON.stringify([S.res, S.def, S.wlog])),
        v: S.v,
      };
    };
    const first = once(raw);
    return [first, first && once(localStorage.getItem('skyhold'))];
  }, raw);

module.exports = {
  'every older save’s gold becomes crystals at ten to one, once, and nothing else is money': () =>
    withGame(async game => {
      for (const f of fs.readdirSync(SAVES).filter(f => f.endsWith('.json'))) {
        const old = read(f);
        if (old.v >= 6) continue;
        const purses = [...old.champs, ...(old.bench || [])].map(c => c.life?.coin || 0);
        const [a, b] = await load2(game, JSON.stringify(old));
        const want = { town: Math.floor(old.res.gold / 10), portal: 0, fell: false };
        eq(a, { ...want, purses, gold: false, v: await game.evaluate(() => SAVE_V) }, f);
        eq(b, a, f + ' loaded a second time');
      }
    }),
  'gold and crystals kept anywhere else in the save do not carry over': () =>
    withGame(async game => {
      const s = before(s => ({
        res: { ...s.res, gold: 1239, crystals: 5000 },
        manaCrystals: 5000,
        portal: { held: 5000, odd: true },
        fell: true,
        def: { wall: 0, guards: [], found: { wood: 3, gold: 900 } },
        wlog: [
          { n: 'A', e: '🪙', s: 'found 6 gold behind the well', t: 1, f: 1 },
          { n: 'A', e: '🪵', s: 'found 2 wood behind the well', t: 2, f: 1 },
        ],
        tripReport: {
          ...{ win: true, days: 7, home: [s.champs[0].name], fallen: [], crystals: 907 },
          ...{ wood: 1, stone: 1, gear: [], kills: 9, rest: 30, notes: [] },
        },
      }));
      s.champs[0].life = { coin: 41, trust: 0, training: 0 };
      const [a, b] = await load2(game, JSON.stringify(s));
      eq([a.town, a.portal, a.fell, a.purses[0], a.gold], [123, 0, false, 41, false], 'the money');
      eq(b, a, 'loaded twice');
      const r = await game.evaluate(() => [
        S.wlog.length,
        S.def.found,
        S.tripReport.crystals,
        afford({ crystals: 124 }),
        afford({ crystals: 123 }),
      ]);
      eq(r, [1, { wood: 3 }, 0, false, true], 'the logs, and what the town can pay');
    }),
  'very large, negative and broken amounts never turn into more': () =>
    withGame(async game => {
      const rows = [
        [9, 0],
        [10, 1],
        [19.99, 1],
        [0, 0],
        [-50, 0],
        [-1e300, 0],
        [1e15, 1e14],
        [Number.MAX_VALUE, Math.floor(Number.MAX_VALUE / 10)],
      ];
      for (const [gold, want] of rows) {
        const [a, b] = await load2(
          game,
          JSON.stringify(before(s => ({ res: { ...s.res, gold } }))),
        );
        eq([a.town, b.town], [want, want], gold + ' gold');
        ok(a.town <= Math.max(0, gold / 10), gold + ' gold: never more');
      }
      // Not a number at all: the save is damaged, as it always was, and gives nothing.
      for (const gold of ['"900"', 'null', '[900]', '1e999', 'true']) {
        const raw = JSON.stringify(before(s => ({ res: { ...s.res, gold: 777 } }))).replace(
          '"gold":777',
          '"gold":' + gold,
        );
        ok(raw.includes('"gold":' + gold), 'the test writes ' + gold);
        eq(await load2(game, raw), [null, null], 'gold ' + gold);
      }
      // Nor may gold be missing from a save that still counted in it, whichever version it was.
      for (const v of [4, 5]) {
        const s = before(() => ({ v }));
        delete s.res.gold;
        eq(await load2(game, JSON.stringify(s)), [null, null], 'version ' + v + ' without gold');
      }
      // Broken money in a save of today's kind is damage too.
      const now = await game.evaluate(() => {
        const s = fresh();
        return [
          validIsland({ ...s, manaCrystals: 12, portal: { held: 0.25 } }),
          ...[-1, null, '9', NaN].map((n, i) =>
            validIsland({ ...s, manaCrystals: i === 1 ? {} : n, portal: { held: 0 } }),
          ),
          ...[{}, { held: -1 }, { held: '9' }, 9].map(portal => validIsland({ ...s, portal })),
        ];
      });
      eq(now, [true, ...Array(8).fill(false)], 'money in a new save');
    }),
  'whatever the gold, no price can be paid more often than before': () =>
    withGame(async game => {
      const worse = await game.evaluate(() => {
        const step = gold => Math.floor(gold / 10),
          out = [];
        // Gold prices from before: a champion was 60, whoever lived in town.
        const prices = [6, 10, 15, 20, 25, 60, 80, 120, 150, 200, 250, 400, 480, 1500, 3000];
        for (let gold = 0; gold < 20000; gold += 7)
          for (const p of prices) {
            const now = p === 60 ? SUMMON.least : Math.ceil(p / 5);
            if (Math.floor(step(gold) / now) > Math.floor(gold / p)) out.push([gold, p]);
          }
        return out;
      });
      eq(worse, [], 'better off');
    }),
  'a town that had fallen stays fallen, and one with gold for a champion does not fall': () =>
    withGame(async game => {
      const rows = [
        [{ gold: 59 }, true],
        [{ gold: 0 }, true],
        [{ gold: 60 }, false],
      ];
      for (const [res, fell] of rows) {
        const s = before(s => ({ champs: [], bench: [], res: { ...s.res, ...res }, breakQ: 0 }));
        const [a] = await load2(game, JSON.stringify(s));
        const r = await game.evaluate(() => {
          for (let i = 0; i < 100; i++) {
            if (!skipDays()) setWorld(worldNow() + 4 * 36e5);
            hapTick();
          }
          return [townLost(), allC().length > 0];
        });
        eq([a.fell, ...r], [fell, fell, !fell], res.gold + ' gold, nobody left');
      }
      // The last champions fell in a battle the app was closed in: they are not living either.
      for (const [gold, fell] of [
        [59, true],
        [60, false],
      ]) {
        const s = before(s => ({
          bench: [],
          res: { ...s.res, gold },
          slain: s.champs.map(c => ({ n: c.name, L: 1 })),
        }));
        const [a, b] = await load2(game, JSON.stringify(s));
        eq([a.fell, a.purses, b.fell], [fell, [], fell], gold + ' gold, all slain');
        const one = { ...s, slain: s.slain.slice(1) };
        eq((await load2(game, JSON.stringify(one)))[0].fell, false, 'one of them lives');
      }
      // Nobody has fallen where nobody ever lived.
      const s = before(s => ({
        champs: [],
        bench: [],
        started: false,
        res: { ...s.res, gold: 0 },
      }));
      eq((await load2(game, JSON.stringify(s)))[0].fell, false, 'a town never founded');
    }),
  'a trip under way brings home only what it finds from now on': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        setS(fresh());
        summon();
        S.res.food = 60;
        fight(1, {});
        tripLeave();
        const run = trip();
        // As it was before the change: every monster carried crystals, and the bags were full.
        run.mist.crystals = 900;
        delete run.mist.carry;
        for (const g of run.gobs) g.crystals = g.boss ? 12 : 4;
        save();
        const twice = [0, 1].map(() => {
          recoverMist();
          const m = trip().mist,
            out = [m.crystals, trip().gobs.reduce((n, g) => n + g.crystals, 0) < 100];
          m.crystals = 5; // (found since)
          save();
          return out;
        });
        return twice;
      });
      eq(
        r,
        [
          [0, true],
          [5, true],
        ],
        'what they carry after the upgrade, and after loading again',
      );
    }),
};
