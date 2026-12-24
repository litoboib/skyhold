// Setting out for the Mist (js/mist.js, js/pack.js, js/camping.js): what a party packs and pays,
// what everything weighs, how tired it gets, and its nights in camp.
const { withGame, eq } = require('./lib');

const inTown = fn => () =>
  withGame({ seed: 'packing' }, async game => {
    await game.found(0);
    await fn(game);
  });

module.exports = {
  'a party packs a day of food each, 2 wood a camp kit, 3 for a frame, 50 crystals for a lantern':
    inTown(async game => {
      const r = await game.evaluate(() => {
        const look = (size, o) => {
          const p = expeditionPlan(size, o);
          return [p.food, p.fed, p.kits, p.timber, p.cost, p.region];
        };
        const usual = expeditionPlan(3);
        return {
          usual: look(3),
          two: look(2, { fed: 5 }),
          all: look(3, { fed: 7, kits: 3, frame: true, lantern: true, region: 'frost' }),
          // Anything else asked for is what is usual.
          odd: look(3, { fed: 8, kits: 4, frame: 1, lantern: 'yes', region: 'sea' }),
          none: look(1, { fed: 0, kits: -1 }),
          // Seven days, in minutes of play; a meal a day; eight hours of sleep.
          times: [usual.duration, usual.meal, usual.nap].map(s => s / 60),
        };
      });
      eq(r, {
        usual: [21, 7, 0, 0, 0, 'woods'],
        two: [10, 5, 0, 0, 0, 'woods'],
        all: [21, 7, 3, 9, 50, 'frost'],
        odd: [21, 7, 0, 0, 0, 'woods'],
        none: [7, 7, 0, 0, 0, 'woods'],
        times: [420, 60, 20],
      });
    }),
  'nobody sets out one food, wood or crystal short, or with more than the party can carry': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const p = expeditionPlan(3, { kits: 2, lantern: true }),
          why = more => {
            Object.assign(S.res, { food: 21, wood: 4 });
            S.manaCrystals = 50;
            for (const k in more) k === 'manaCrystals' ? (S[k] = more[k]) : (S.res[k] = more[k]);
            const w = shortage(S, p);
            return (
              Object.keys({ needFood: 0, needWood: 0, needCrystals: 0 }).find(
                k => w === t('map.mist.' + k),
              ) || w
            );
          };
        const out = [{}, { food: 20 }, { wood: 3 }, { manaCrystals: 49 }].map(why);
        // Seven places in each bag full of two-handed weapons, 4 each.
        for (const c of S.champs) c.inv = Array(10).fill({ k: 'weapon2h', p: 1, n: 'x' });
        out.push(why({}) === t('field.over'));
        return out;
      });
      eq(r, ['', 'needFood', 'needWood', 'needCrystals', true]);
    },
  ),
  'what each thing weighs, and how much a party carries': inTown(async game => {
    const r = await game.evaluate(() => {
      const w = (k, b, more) => itemWeight({ k, b, p: 1, n: 'x', ...more });
      const bare = n => ({ champs: Array.from({ length: n }, () => ({ eq: {}, inv: [] })) }),
        load = (n, m) => previewLoad(bare(n), { food: 0, kits: 0, ...m });
      return {
        gear: {
          plate: w('chest', 'plate_cuirass'),
          chain: w('chest', 'chain_shirt'),
          robe: w('chest', 'robe'),
          old: w('chest'), // (from before armor had types)
          helm: w('head'),
          sword: w('weapon1h', 'sword'),
          great: w('weapon2h', 'greatsword'),
          bow: w('bow'),
          shield: w('shield'),
          ring: w('ring'),
          potions: w('potion', undefined, { q: 4 }),
          nothing: itemWeight(null),
        },
        carries: [1, 2, 3].map(n => load(n).capacity).concat(load(3, { frame: true }).capacity),
        weighs: {
          food: load(3, { food: 21 }).weight,
          kits: load(3, { kits: 3 }).weight,
          lantern: load(3, { lantern: true }).weight,
          goods: load(3, { wood: 5, stone: 4 }).weight,
          // Herbs and ore weigh one for every two.
          light: [1, 2, 3].map(herbs => load(3, { herbs, ore: 0 }).weight),
          both: load(3, { herbs: 1, ore: 1 }).weight,
          found: load(3, { gear: [{ k: 'ring' }, { k: 'bow' }] }).weight,
        },
        worn: previewLoad(
          { champs: [{ eq: { main: { k: 'bow' } }, inv: [null, { k: 'potion', q: 5 }] }] },
          { food: 0, kits: 0 },
        ).weight,
        // Heavy above three quarters of it; and never room below none.
        heavy: [64, 65].map(food => load(3, { food }).heavy),
        free: [80, 86, 90].map(food => load(3, { food }).free),
      };
    });
    eq(r, {
      gear: {
        plate: 3,
        chain: 2,
        robe: 1,
        old: 3,
        helm: 1,
        sword: 3,
        great: 4,
        bow: 4,
        shield: 3,
        ring: 1,
        potions: 4,
        nothing: 0,
      },
      carries: [34, 60, 86, 98],
      weighs: { food: 21, kits: 6, lantern: 1, goods: 9, light: [1, 1, 2], both: 1, found: 5 },
      worn: 9,
      heavy: [false, true],
      free: [6, 0, 0],
    });
  }),
  'made on the way: a kit from 3 wood and 1 stone, a lantern from 2, 2 and 25 crystals': inTown(
    async game => {
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        const m = R.mist,
          gobs = R.gobs;
        R.gobs = [];
        R.speed = 1;
        const make = (id, more = {}) => {
          Object.assign(m, { wood: 9, stone: 9, crystals: 40, kits: 0, lantern: false, ...more });
          const was = [m.wood, m.stone, m.crystals];
          craft(R, id);
          return [was[0] - m.wood, was[1] - m.stone, was[2] - m.crystals, m.kits, m.lantern];
        };
        const out = {
          kit: make('kits'),
          torch: make('torch'),
          again: make('torch', { lantern: true }),
          wood: make('dropWood'),
          stone: make('dropStone'),
          short: [make('kits', { wood: 2 }), make('torch', { crystals: 24 })],
        };
        // Not with a monster after them, in the middle of a spell or asleep; but things can be dropped.
        const busy = {
          hunted: () => ((R.gobs = [gobs[0]]), (gobs[0].aggro = true)),
          casting: () => ((R.gobs = []), (R.units[0].cast = {})),
          asleep: () => ((R.units[0].cast = null), (m.sleepUntil = 9)),
        };
        for (const k in busy) {
          busy[k]();
          out[k] = [make('kits')[0], make('dropWood')[0]];
        }
        return out;
      });
      eq(r, {
        kit: [3, 1, 0, 1, false],
        torch: [2, 2, 25, 0, true],
        again: [0, 0, 0, 0, true],
        wood: [1, 0, 0, 0, false],
        stone: [0, 1, 0, 0, false],
        short: [
          [0, 0, 0, 0, false],
          [0, 0, 0, 0, false],
        ],
        hunted: [0, 1],
        casting: [0, 1],
        asleep: [0, 0],
      });
    },
  ),
  'an hour awake tires a party by 4 of 100, more under a heavy load, in the cold and in bad weather':
    inTown(async game => {
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        const m = R.mist;
        R.gobs = [];
        const hour = (more = {}) => {
          Object.assign(m, { region: 'woods', weather: 'Clear', fatigue: 0, sleepUntil: 0 }, more);
          tickCamp(R, m.hour);
          return Math.round(m.fatigue * 1000) / 1000;
        };
        for (const u of R.units) Object.assign(u.c, { eq: {}, inv: [] });
        Object.assign(m, { rations: 0, kits: 0, wood: 0, stone: 0 });
        const out = {
          woods: hour(),
          rain: hour({ weather: 'Rain' }),
          frost: hour({ region: 'frost' }),
          blizzard: hour({ region: 'frost', weather: 'Blizzard' }),
          most: hour({ fatigue: 99 }),
        };
        m.wood = 64;
        out.light = hour();
        m.wood = 65;
        out.heavy = hour();
        return out;
      });
      const each = 3.75 * 1.15;
      const near = (/** @type {number} */ n) => Math.round(n * 1000) / 1000;
      eq(r, {
        woods: near(each),
        rain: near(each * 1.25),
        frost: near(3.75 * 1.4),
        blizzard: near(3.75 * 1.4 * 1.5),
        most: 100,
        light: near(each),
        heavy: near(each * 1.25),
      });
    }),
  'a night in camp takes a kit, lasts 8 hours and sleeps off 100; from 75 a party is exhausted':
    inTown(async game => {
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, {});
        const m = R.mist,
          foe = R.gobs[0],
          out = {};
        R.gobs = [];
        Object.assign(m, { kits: 0, fatigue: 100 });
        const look = () => [m.kits, !!m.sleepUntil];
        toggleCamp(R);
        out.noKit = look();
        m.kits = 2;
        // Not while a monster is after them, or too late in the last day for a night's sleep.
        R.gobs = [foe];
        foe.aggro = true;
        foe.dead = false;
        toggleCamp(R);
        out.hunted = look();
        R.gobs = [];
        const t = R.t;
        R.t = m.duration - m.nap + 1;
        toggleCamp(R);
        out.late = look();
        R.t = t;
        toggleCamp(R);
        out.asleep = [...look(), (m.sleepUntil - R.t) / m.hour];
        const nights = [];
        for (let h = 1; h <= 8; h++) {
          R.t += m.hour;
          tickCamp(R, m.hour);
          nights.push(m.fatigue);
        }
        out.nights = nights;
        out.up = [...look(), m.camp];
        out.tired = [74.9, 75].map(fatigue => exhausted({ fatigue }));
        return out;
      });
      eq(r, {
        noKit: [0, false],
        hunted: [2, false],
        late: [2, false],
        asleep: [1, true, 8],
        nights: [87.5, 75, 62.5, 50, 37.5, 25, 12.5, 0],
        up: [1, false, null],
        tired: [false, true],
      });
    }),
};
