// What the game must keep: a town that is damaged in one of its smaller parts, a traveller the
// town has lost, food and who gets it, the nights packed for the Mist, and the worth of gear,
// buildings and money.
const { withGame, ok, eq } = require('./lib');

// One hour of the town at noon, with six guests at the inn, so many cooks and so much food: who is
// happier for it (1) and who is not (-1), and the food that is gone.
const noon = ({ cooks, food, hp = 300 }) => {
  WANDER.find = 0; // (someone strolling could find some food in the same hour)
  const names = allC().map(c => c.name),
    guests = names.slice(2, 8);
  S.plots = S.plots.map(() => null);
  S.lodge.lv = 2; // (ten beds, two cooks)
  lodgeFix();
  S.lodge.hp = hp;
  setWorld(new Date(2026, 0, 2, 12).getTime()); // (their beds are paid for till evening)
  S.hapT = worldNow() - 36e5;
  S.lodge.rooms = [...guests, null, null, null, null];
  S.lodge.chefs = [0, 1].map(i => (i < cooks ? names[i] : null));
  S.res.food = food;
  for (const c of allC()) Object.assign(c, { hap: 50, soc: 50, sk: {} });
  hapTick();
  return [guests.map(n => Math.sign(allC().find(c => c.name === n).hap - 50)), food - S.res.food];
};

module.exports = {
  'damage in a debt, a tax date, a promise, a post or a report is noticed too': () =>
    withGame({ seed: 'damage' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.wood = 17;
        save();
        const good = localStorage.getItem('skyhold');
        // Whether the good copy comes back when the town reads as this instead.
        const noticed = change => {
          const s = JSON.parse(good);
          change(s, s.champs[1]);
          s.res.wood = 5;
          const bad = JSON.stringify(s);
          localStorage.setItem('skyhold', bad);
          localStorage.setItem('skyhold-good', good);
          setS(load() || fresh());
          return (
            saveProblem === 'restored' &&
            S.res.wood === 17 &&
            localStorage.getItem('skyhold-broken') === bad
          );
        };
        const report = { home: [], fallen: [], gear: [], notes: [] },
          life = { coin: 5, trust: 0, training: 0 },
          quest = { kind: 'coin', goal: 'Save up' };
        const sound = {
          debt: (s, c) => (c.owes = 40),
          jail: (s, c) => (c.jail = { at: 1, debt: 40 }),
          tax: (s, c) => (c.tax = { at: 1, told: 1, hours: 3 }),
          promise: (s, c) => (c.life = { ...life, quest }),
          report: s => (s.tripReport = report),
          post: s => (s.posts = [{ n: 'Aria', at: 'guard' }]),
          slain: s => (s.slain = [{ n: 'Aria', L: 1 }]),
        };
        const damaged = {
          'a debt below nothing': (s, c) => (c.owes = -40),
          'a debt that is no number': (s, c) => (c.owes = 'x'),
          'a jail with no end': (s, c) => (c.jail = { debt: 40 }),
          'a jail with no debt': (s, c) => (c.jail = { at: 1 }),
          'a tax with no date': (s, c) => (c.tax = {}),
          'a last day with no hours': (s, c) => (c.tax = { at: 1, told: 1, hours: 'x' }),
          'a purse that is no number': (s, c) => (c.life = { ...life, coin: 'x' }),
          'a promise of nothing': (s, c) => (c.life = { ...life, quest: { kind: 'meal' } }),
          'a rest with no end': (s, c) => (c.restUntil = 'x'),
          'a report without the fallen': s => (s.tripReport = { ...report, fallen: null }),
          'a post of nobody': s => (s.posts = [{ at: 'guard' }]),
          'a death with no name': s => (s.slain = [{ L: 1 }]),
          'a party of nobody': s => (s.trip = { team: [null] }),
          'crystals below nothing': s => (s.manaCrystals = -5),
          'a portal below nothing': s => (s.portal = { held: -5 }),
        };
        const names = (o, want) => Object.keys(o).filter(k => noticed(o[k]) !== want);
        return { flagged: names(sound, false), missed: names(damaged, true) };
      });
      eq(r.flagged, [], 'a sound town is taken as it is');
      eq(r.missed, [], 'every damage brings the good copy back');
    }),
  'a traveller the town has lost comes back to the reserve when the party is full': async () => {
    let kept, name;
    await withGame({ seed: 'lost' }, async game => {
      await game.found(5);
      [kept, name] = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, true);
        for (const u of R.units) u.hp = u.max = 1e6;
        const s = (save(), JSON.parse(localStorage.getItem('skyhold'))),
          [gone] = s.champs.splice(1, 1);
        s.champs.push(s.bench.shift()); // someone else has their place in the party
        return [{ skyhold: JSON.stringify(s) }, gone.name];
      });
    });
    const town = JSON.parse(kept.skyhold),
      living = [...town.champs, ...town.bench].map(c => c.name);
    eq([town.champs.length, living.includes(name)], [3, false], 'a full party, and one missing');
    await withGame({ storage: kept }, async game => {
      const r = await game.evaluate(() => ({
        party: S.champs.map(c => c.name),
        reserve: S.bench.map(c => c.name),
        out: S.trip?.team || [],
        fallen: S.fallen || [],
      }));
      eq(
        r.party,
        town.champs.map(c => c.name),
        'the party stays as it is',
      );
      eq(
        r.reserve.filter(n => n === name),
        [name],
        'they are in the reserve, once',
      );
      eq(r.party.length + r.reserve.length, living.length + 1, 'with everyone else');
      eq([r.out.includes(name), r.fallen], [true, []], 'still out there, and nobody has died');
    });
  },
  'with too little food in the Mist the hungriest eat first, and none of it is wasted': () =>
    withGame({ seed: 'hungry' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, true);
        const m = R.mist,
          bars = [70, 20, 45];
        for (const g of R.gobs) g.dead = true; // (nobody disturbs the meal)
        m.rollAt = 1e9;
        R.units.forEach((u, i) => (u.hunger = bars[i]));
        const meal = food => {
          m.rations = food;
          m.nextMeal = R.t;
          raidStep(0.01);
          return [R.units.map(u => !u.unfed), Math.round(m.rations * 100) / 100];
        };
        return {
          each: TRIP.ration,
          one: meal(TRIP.ration),
          full: Math.round(R.units[1].hunger),
          // The one who ate is no longer the hungriest.
          next: meal(TRIP.ration),
          none: meal(TRIP.ration / 2),
          all: meal(TRIP.ration * 4),
        };
      });
      eq(r.one, [[false, true, false], 0], 'food for one goes to the hungriest');
      eq(r.full, 100, 'who has eaten is full');
      eq(r.next, [[false, false, true], 0], 'then to the next');
      eq(r.none, [[false, false, false], r.each / 2], 'half a meal feeds nobody, and is kept');
      eq(r.all, [[true, true, true], r.each], 'enough for all: one each');
    }),
  'a camp kit is one night, however often the party is woken; a camp given up is gone': () =>
    withGame({ seed: 'camp' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        fight(1, true);
        const m = R.mist,
          foe = R.gobs[0],
          asleep = () => [m.kits, !!m.sleepUntil];
        for (const g of R.gobs) g.dead = true;
        m.kits = 2;
        const out = [];
        toggleCamp(R);
        out.push(asleep());
        const wake = m.camp.wake;
        // Something comes for them: they are up at once, and nobody lies down in a fight.
        Object.assign(foe, { dead: false, aggro: true });
        tickCamp(R, 0.1);
        out.push(asleep());
        toggleCamp(R);
        out.push(asleep());
        // It is dead: back to bed until the same morning.
        Object.assign(foe, { dead: true, aggro: false });
        toggleCamp(R);
        out.push(asleep());
        const same = m.camp.wake === wake && m.sleepUntil === wake;
        // They break camp themselves: the next one takes the other kit, and then there is none.
        toggleCamp(R);
        out.push(asleep());
        toggleCamp(R);
        out.push(asleep());
        toggleCamp(R);
        toggleCamp(R);
        out.push(asleep());
        return { out, same };
      });
      const [first, woken, fight, again, broken, second, none] = r.out;
      eq(first, [1, true], 'a night costs one kit');
      eq(
        [woken, fight],
        [
          [1, false],
          [1, false],
        ],
        'awake while there is danger',
      );
      eq([again, r.same], [[1, true], true], 'the same night goes on for nothing');
      eq(
        [broken, second],
        [
          [1, false],
          [0, true],
        ],
        'a camp given up is paid for again',
      );
      eq(none, [0, false], 'with no kit left nobody sleeps');
    }),
  'a trip wears the gear of those who went, by 20 in 100 at most, and never below nothing': () =>
    withGame({ seed: 'wear' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const [a, b] = S.champs,
          [home] = S.bench,
          left = () => [a, b, home].map(c => durability(c.eq.main));
        S.res.food = 60;
        b.eq.main.durability = 5; // nearly broken
        const before = left();
        fight(1, true);
        for (const u of R.units) u.hp = u.max = 1e6;
        R.t = R.mist.duration; // the seven days are over
        raidStep(0.05);
        // Home, and out for half a minute only, as a new trip would be.
        const after = left(),
          short = { c: { eq: { main: { k: 'main' } } } };
        wearParty({ t: 30, mist: {}, units: [short] });
        return { before, over: !S.trip, after, short: durability(short.c.eq.main) };
      });
      eq([r.before, r.over], [[100, 5, 100], true], 'a week in the Mist');
      eq(r.after, [80, 0, 100], 'worn for those who went, not for who stayed');
      eq(r.short, 97, 'a short time out wears little');
    }),
  'a repair costs half of the price at most, less for less damage, and nothing for none': () =>
    withGame(async game => {
      const r = await game.evaluate(() =>
        [100, 99, 50, 0].map(hp => repCost({ wood: 100, stone: 70, crystals: 35 }, hp, 100)),
      );
      eq(
        r,
        [
          {},
          { wood: 1, stone: 1, crystals: 1 },
          { wood: 25, stone: 18, crystals: 9 },
          { wood: 50, stone: 35, crystals: 18 },
        ],
        'whole, scratched, half and wrecked',
      );
    }),
  'a rune is paid for whether it takes or not, and never when it cannot be tried': () =>
    withGame({ seed: 'rune' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const tower = { k: 'tower', l: 1, w: [S.bench[0].name], hp: 100 },
          it = newItem(4),
          cost = enchCost(it),
          has = () => [S.manaCrystals, S.res.ore],
          tries = [];
        S.manaCrystals = cost.crystals * 40;
        S.res.ore = cost.ore * 40;
        for (let i = 0; i < 40; i++) {
          delete it.r;
          tries.push([enchant(tower, it, 'fire'), it.r || '']);
        }
        const spent = has();
        it.r = 'fire';
        const poor = [enchant(tower, it, 'earth'), it.r, ...has()];
        S.manaCrystals = S.res.ore = 9999;
        tower.w = [];
        return { tries, spent, poor, alone: [enchant(tower, it, 'earth'), it.r, ...has()] };
      });
      const took = r.tries.filter(([yes]) => yes).length;
      ok(took > 10 && took < 40, 'it is a chance: ' + took + ' of 40');
      ok(
        r.tries.every(([yes, rune]) => rune === (yes ? 'fire' : '')),
        'the rune is there only when it took',
      );
      eq(r.spent, [0, 0], 'each try costs the same');
      eq(r.poor, [null, 'fire', 0, 0], 'without the price nothing happens');
      eq(r.alone, [null, 'fire', 9999, 9999], 'nor without an apprentice, and nothing is paid');
    }),
  'a cook at the inn feeds five guests; with more, the last go hungry until there is a second':
    () =>
      withGame({ seed: 'cooks' }, async game => {
        await game.found(5);
        const one = await game.evaluate(noon, { cooks: 1, food: 100 });
        eq(one, [[1, 1, 1, 1, 1, -1], 5], 'five eat, and the sixth is unhappy');
        const two = await game.evaluate(noon, { cooks: 2, food: 100 });
        eq(two, [[1, 1, 1, 1, 1, 1], 6], 'with a second cook all six eat');
      }),
  'too little in the pantry, no cook or a wrecked inn: nobody is fed there, and no food is gone':
    () =>
      withGame({ seed: 'pantry' }, async game => {
        await game.found(5);
        const hungry = [[-1, -1, -1, -1, -1, -1], 0];
        for (const [what, inn] of Object.entries({
          'food for five of six': { cooks: 2, food: 5 },
          'an empty pantry': { cooks: 2, food: 0 },
          'no cook': { cooks: 0, food: 100 },
          'a wrecked inn': { cooks: 2, food: 100, hp: 0 },
        }))
          eq(await game.evaluate(noon, inn), hungry, what);
        const fed = await game.evaluate(noon, { cooks: 2, food: 6 });
        eq(fed, [[1, 1, 1, 1, 1, 1], 6], 'just enough for all');
      }),
};
