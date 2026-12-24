// What the game must keep: a town that is damaged in one of its smaller parts, a traveller the
// town has lost, and in the Mist the food and the nights that were packed.
const { withGame, ok, eq } = require('./lib');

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
};
