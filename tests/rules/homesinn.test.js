// A home of their own and the inn: no night to pay, a bed free for someone else, a better mood;
// and what the jail does to it.
const { withGame, eq } = require('./lib');

const town = (n, fn) =>
  withGame({ seed: 'join' }, async game => {
    await game.found(n);
    await game.evaluate(() => {
      for (const c of allC()) resident(c).coin = 100;
      Object.assign(S.res, { food: 5000 });
      S.manaCrystals = 9000;
      quarterTrip(true, 168);
    });
    await fn(game);
  });

module.exports = {
  'a home owner pays no night, frees their bed, also as a cook, and feels better there': () =>
    town(1, async game => {
      const r = await game.evaluate(() => {
        const [a, b, cook] = allC(),
          time = new Date(2027, 0, 5, 20).getTime();
        S.lodge.rooms[0] = a.name;
        S.lodge.chefs[0] = cook.name;
        const beds = freeBeds();
        giveHome(0, a);
        giveHome(1, cook);
        innNight(time);
        const out = [
          [purse(a), purse(b), S.lodge.rooms.includes(a.name), S.lodge.rooms.includes(b.name)],
          [sleeps(a, time), sleeps(cook, time), homeTxt(a) === t('homes.at')],
          freeBeds() - beds, // (the cook had no bed)
        ];
        S.trip = { team: [a.name] }; // (out in the Mist, they still need no bed)
        out.push(freeBeds() - beds);
        delete S.trip;
        S.lodge.hp = 0; // (a wrecked inn does not matter to them)
        for (let i = 0; i < 60; i++) {
          S.hapT = worldNow() - 36e5;
          hapTick();
        }
        return [...out, a.hap >= 85, b.hap < 60];
      });
      eq(r, [[100, 80, false, true], ['home', 'home', true], 1, 1, true, true], 'at home');
    }),
  'whoever is in jail keeps their home but eats nothing there, and is not given one': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const [, a, b, c] = allC();
        giveHome(0, a);
        S.res.food = 100;
        for (const x of [a, b]) x.jail = { at: worldNow() + 30 * 864e5, debt: 900 };
        homesHour(worldNow());
        const out = [S.res.food, isHome(a), sleeps(a), giveHome(1, b), townMoney()];
        // Their husband or wife can be, and it is theirs too once they are free.
        Object.assign(b.life, { partner: c.name, married: true });
        Object.assign(c.life, { partner: b.name, married: true });
        out.push(giveHome(1, c), isHome(b), sleeps(b));
        delete b.jail;
        return [...out, sleeps(b)];
      });
      eq(r, [100, true, 'jail', false, 7500, true, true, 'jail', 'home'], 'the jail');
    }),
  'a jailed hero keeps their shared home and resumes eating there on release with debt': () =>
    town(0, async game => {
      const r = await game.evaluate(() => {
        const [hero, mate] = allC(),
          now = new Date(2027, 0, 5, 20).getTime();
        Object.assign(hero.life, { partner: mate.name, married: true });
        Object.assign(mate.life, { partner: hero.name, married: true });
        giveHome(0, hero);
        sendToJail([hero], now);
        const release = hero.jail.at;
        socialHour(now);
        S.res.food = 3;
        const household = time => {
          homesHour(time);
          return [
            sleeps(hero, time),
            sleeps(mate, time),
            homeOf(hero.name),
            homeOf(mate.name),
            S.res.food,
          ];
        };
        jailHour(release - 1);
        const before = household(release - 1);
        jailHour(release);
        const after = household(release);
        return [before, after, hero.owes, !!hero.tax, mate.life.partner === hero.name];
      });
      eq(
        r,
        [['jail', 'home', 0, 0, 2], ['home', 'home', 0, 0, 0], 900, false, true],
        'shared home, food and outstanding balance',
      );
    }),
  'someone dissolved leaves their home at once to their husband or wife, or empty': () =>
    town(2, async game => {
      const r = await game.evaluate(() => {
        const [b, a, c] = allC();
        S.champs = [b];
        S.bench = [a, c]; // (only the reserve can be dissolved)
        giveHome(0, a);
        giveHome(1, c);
        // (Married a moment ago: b has not moved in yet.)
        Object.assign(a.life, { partner: b.name, married: true });
        Object.assign(b.life, { partner: a.name, married: true });
        // (dissolve, not synth: in a page that name is also the synthesizer's own part of it.)
        dissolve(a);
        dissolve(c);
        save();
        return [S.quarter.homes[0].who[0] === b.name, isHome(b), homeCost(1)];
      });
      eq(r, [true, true, 0], 'the houses');
    }),
};
