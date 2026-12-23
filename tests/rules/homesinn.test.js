// A home of their own and the inn: no night to pay, a bed free for someone else, a better mood.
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
        synth([a.name, c.name]);
        return [S.quarter.homes[0].who[0] === b.name, isHome(b), homeCost(1)];
      });
      eq(r, [true, true, 0], 'the houses');
    }),
};
