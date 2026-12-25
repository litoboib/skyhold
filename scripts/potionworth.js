// What potions are worth, and whether a party can do without a healer: fights in the goblin town
// (level 1) and whole trips into the Mist that the game plays by itself, with the same dice for
// every party. Nothing here is a test: it only prints a table.
// Usage: npm run potions                 2 trips of each kind, and 40 fights (some 5 minutes:
//                                      a trip is half a million steps, half a minute's work)
//        npm run potions -- 30           30 trips of each kind
//        npm run potions -- 30 days=2    only the first two days of each trip
//        npm run potions -- 30 cd=10     with 10 seconds between a champion's potions, not BAG.cd
//        npm run potions -- only=town    no trips (about a minute; or only=trips: no fights)
//        npm run potions -- 30 star=2    parties of 2★ (1★ by default)
// The parties are three champions, without a healer and with one. What they carry (STOCKS) is
// shared out one by one, the tank first; they drink by themselves (sipAlone in js/potions.js).
const os = require('os');
const { openGame } = require('../tests/rules/lib');

const args = process.argv.slice(2),
  opt = (k, d) => Number((args.find(a => a.startsWith(k + '=')) || '').split('=')[1] || d),
  N = Number(args.find(a => /^\d+$/.test(a)) || 2),
  FIGHTS = opt('fights', Math.max(40, N)),
  DAYS = opt('days', 7),
  STAR = opt('star', 1),
  CD = opt('cd', 0),
  CORES = opt('cores', Math.max(1, Math.min(4, os.cpus().length) - 1)),
  ONLY = (args.find(a => a.startsWith('only=')) || '=').split('=')[1]; // 'town' or 'trips'
const KINDS = [false, true].filter(mist => !ONLY || mist === (ONLY === 'trips'));
const PARTIES = {
  'no healer': [['tank'], ['damage', 'Assassin'], ['damage', 'Archer']],
  healer: [['tank'], ['healer'], ['damage', 'Assassin']],
};
// What a town can have bought when it wins the goblin town once a day and sends a trip in its
// second week (a day's first win leaves the town 30 crystals, a good trip 1,250: js/money.js), if it spends
// on nothing else.
const STOCKS = {
  none: {},
  '1 week: 2 Minor': { potionS: 2 },
  '2 weeks: 5 Regular': { potion: 5 },
  '4 weeks: 7 Regular': { potion: 7 },
  'many: 15 Large': { potionL: 15 },
};

// Inside the game: one fight or trip sets out...
function setOut({ party, stock, mist, days, star, cd }) {
  Date.now = () => 1.8e12; // (only the steps below make time go by)
  if (cd) BAG.cd = cd;
  Object.assign(TRIP.save, { calm: 1e9, fight: 1e9 }); // (nothing is lost here: this is a fifth faster)
  S.started = true;
  S.manaCrystals = 0;
  Object.assign(S.res, { food: 500, wood: 60, stone: 60 });
  S.champs = party.map(([role, cls]) => {
    const c = { name: newName(), role, star, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    addCls(c);
    ensureInv(c);
    setFloor(c, 0);
    return Object.assign(c, { rs: 60, hap: 60 });
  });
  S.bench = [];
  let at = 0;
  for (const [k, n] of Object.entries(stock))
    for (let i = 0; i < n; i++) bagAdd(S.champs[at++ % 3], k, 1);
  const worth = k =>
    Object.entries(POTION[k].cost).reduce(
      (a, [r, n]) => a + n * (r === 'crystals' ? 1 : MARKET.goods[r].price),
      0,
    );
  // (The goblin town's own march from room to room; a trip's party leads itself: js/tripmind.js.)
  window.skyAuto = !mist;
  const pays = winPays(1);
  fight(1, mist ? {} : false);
  if (mist) tripLeave();
  window.playing = { r: mist ? trip() : R, mist, days, stock, pays, worth };
}
// ...and the next day of it (a fight: all of it). What came of it, or null while it goes on.
function go() {
  const { r, mist, days, stock, pays, worth } = window.playing,
    end = mist ? Math.min(r.mist.duration, days * 24 * r.mist.hour) : 1800,
    till = mist ? Math.min(end, r.t + 24 * r.mist.hour) : end,
    steps = () => {
      while (!r.over && r.t < till) raidStep(0.05);
    };
  if (mist) withBattle(r, steps);
  else steps();
  if (!r.over && r.t < end) return null;
  const dead = r.units.filter(u => u.dead).length,
    used = Object.entries(r.used).filter(([k]) => stock[k]);
  return {
    home: mist ? dead < 3 : !!r.won,
    dead,
    drunk: used.reduce((a, [, n]) => a + n, 0),
    cost: used.reduce((a, [k, n]) => a + n * worth(k), 0),
    brings: mist ? (dead < 3 ? r.mist.crystals : 0) : r.won ? pays : 0,
  };
}

(async () => {
  const jobs = [];
  for (const mist of KINDS)
    for (const [stock, bag] of Object.entries(STOCKS))
      for (const [name, party] of Object.entries(PARTIES))
        for (let i = 0; i < (mist ? N : FIGHTS); i++)
          jobs.push({
            key: [mist, stock, name].join('|'),
            seed: `trips-${i}`,
            arg: { party, stock: bag, mist, days: DAYS, star: STAR, cd: CD },
          });
  /** @type {Record<string, any[]>} */
  const out = {};
  for (const { key } of jobs) out[key] = [];
  let next = jobs.length; // (the trips, which take longest, first)
  const work = async () => {
    while (next > 0) {
      const { key, seed, arg } = jobs[--next],
        game = await openGame({ seed });
      await game.evaluate(setOut, arg);
      let end = null;
      while (!end) end = await game.evaluate(go);
      out[key].push(end);
      if (arg.mist) console.error(`${key} ${seed}: ${JSON.stringify(end)}`); // (they take long)
      const errors = await game.close();
      if (errors.length) console.log(key, seed, errors[0]);
    }
  };
  // (One core stays free for whatever else the machine is doing; cores=2 leaves more.)
  await Promise.all(Array.from({ length: CORES }, work));
  const sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
  for (const mist of KINDS) {
    console.log(
      `\n${mist ? `Trips into the Mist, ${DAYS} days` : 'The goblin town'}, three ${STAR}★:\n| Potions | Party | ${mist ? 'Came home' : 'Won'} | Someone died | Deaths each | Potions drunk | Their worth | Crystals brought |\n| --- | --- | --- | --- | --- | --- | --- | --- |`,
    );
    for (const stock of Object.keys(STOCKS))
      for (const name of Object.keys(PARTIES)) {
        const l = out[[mist, stock, name].join('|')],
          each = f => sum(l, f) / l.length;
        console.log(
          `| ${stock} | ${name} | ${sum(l, x => +x.home)} of ${l.length} | ${sum(l, x => +(x.dead > 0))} of ${l.length} | ${each(x => x.dead).toFixed(1)} | ${each(x => x.drunk).toFixed(1)} | ${Math.round(each(x => x.cost))} | ${Math.round(each(x => x.brings))} |`,
        );
      }
  }
})();
